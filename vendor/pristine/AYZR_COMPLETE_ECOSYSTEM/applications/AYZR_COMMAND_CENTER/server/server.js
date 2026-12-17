'use strict';
/**
 * AYZR Command Center — خادم لوحة القيادة العليا (Owner / Super Admin).
 * Node.js خالص بدون اعتماديات خارجية.
 *
 * البنية: العرض (web/) ← طبقة HTTP (server.js) ← وحدات المسارات (routes/) ← منطق النطاق والمكتبات (lib/).
 * الحماية: جلسات مالك/موظفين مستقلة + MFA إلزامي + CSRF + RBAC على الخادم + إعادة تحقق للعمليات الحساسة + تدقيق بسلسلة hash.
 * التشغيل: node server/server.js (بعد npm run seed عند أول مرة) — المنفذ الافتراضي 8911.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const cfg = require('./config');
const { Store } = require('./lib/store');
const { AuditLog } = require('./lib/audit');
const { Ledger } = require('./lib/ledger');
const security = require('./lib/security');
const { hasPermission, isOwnerAccount } = require('./lib/rbac');
const { json, fail, readBody, parseCookies, sessionCookie, clientIp, ok } = require('./lib/http');
const upstream = require('./lib/upstream');

// ---------- التهيئة ----------
const store = new Store(cfg.STORE_PATH);
if (!store.load() || !store.data.meta.seededAt) {
  if (cfg.SEED_ON_BOOT) {
    console.log('[boot] المخزن فارغ — تنفيذ البذر المرجعي...');
    require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'seed.js')], { stdio: 'inherit' });
    store.load();
  } else {
    console.error('[boot] المخزن فارغ وSEED_ON_BOOT=false — نفّذ npm run seed أولاً');
    process.exit(1);
  }
}
const audit = new AuditLog(cfg.AUDIT_LOG_PATH);
const ledger = new Ledger(cfg.LEDGER_LOG_PATH);
// دالة تدقيق قابلة للاستدعاء المباشر من وحدات المسارات + وصول للتحقق والقراءة
const auditFn = Object.assign((entry) => audit.append(entry), {
  verify: () => audit.verify(),
  read: (o) => audit.read(o),
});

// نقاط النهاية قبل الجلسة (لا CSRF لها لأن الجلسة لم تُنشأ بعد)
const PRE_AUTH_PATHS = ['/api/auth/login', '/api/auth/mfa', '/api/auth/dev-totp'];

const WEB_DIR = path.join(__dirname, '..', 'web');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

// ---------- وحدات المسارات ----------
const routeModules = [
  require('./routes/auth'),
  require('./routes/overview'),
  require('./routes/users'),
  require('./routes/staff'),
  require('./routes/analysts'),
  require('./routes/commerce'),
  require('./routes/support'),
  require('./routes/mcp'),
  require('./routes/market'),
  require('./routes/notifications'),
  require('./routes/operations'),
  require('./routes/platform'),
  require('./routes/translation'),
];

function staticFile(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(WEB_DIR, rel));
  if (!filePath.startsWith(WEB_DIR)) return json(res, 403, { message: 'forbidden' }); // منع path traversal
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    // SPA fallback: أي مسار غير ملف يعيد index.html (التوجيه يتم في الواجهة)
    const index = path.join(WEB_DIR, 'index.html');
    if (fs.existsSync(index)) return sendFile(res, index);
    return json(res, 404, { message: 'not_found' });
  }
  sendFile(res, filePath);
}
function sendFile(res, filePath) {
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(filePath).pipe(res);
}

function securityHeaders(res) {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'");
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  const url = new URL(req.url, `http://${cfg.HOST}:${cfg.PORT}`);
  const p = url.pathname, q = url.searchParams;
  const correlationId = crypto.randomBytes(8).toString('hex');
  const ip = clientIp(req);

  try {
    // تحديد المعدل العام على الـAPI
    if (p.startsWith('/api/') && !security.rateLimit(`api:${ip}`, 240, 60000)) return fail(res, 429, 'rate_limited');

    // الجلسة
    const cookies = parseCookies(req);
    const sid = cookies.ayzrcc_sid || null;
    const session = security.getSession(sid);
    let account = null;
    if (session) {
      account = session.isOwner ? store.data.owner : store.data.staff.find(x => x.id === session.accountId);
      if (account && account.status !== 'active') { security.revokeSession(sid); account = null; }
    }

    // قراءة الجسم للطلبات المغيّرة
    let body = {};
    const mutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
    if (mutating) {
      try { body = await readBody(req); } catch (e) { return fail(res, 413, e.message || 'body_error'); }
    }

    // حماية CSRF عالمية على كل طلب API مغيّر بعد الجلسة: فحص Origin + توكن CSRF المرتبط بالجلسة
    if (p.startsWith('/api/') && mutating && !PRE_AUTH_PATHS.includes(p)) {
      const origin = req.headers.origin || '';
      if (origin && !origin.startsWith(`http://${cfg.HOST}:${cfg.PORT}`) && !origin.startsWith(`https://${cfg.ADMIN_DOMAIN}`)) return fail(res, 403, 'origin_rejected');
      const token = req.headers['x-csrf-token'];
      if (!session || !token || token !== security.csrfFor(sid)) return fail(res, 403, 'csrf_required');
    }

    // سياق مشترك للوحدات — requirePerms: يكفي امتلاك أي من الصلاحيات (any-of)
    // audit: دالة تدقيق ترفق IP/الجهاز/معرف الارتباط تلقائياً مع كل قيد (ما لم يجدِ الوحدة قيماً صريحة)
    const ctx = {
      req, res, p, q, url, store,
      audit: Object.assign((e) => auditFn({ ip, ua: req.headers['user-agent'], correlationId, ...e }), { verify: () => audit.verify(), read: (o) => audit.read(o) }),
      auditLog: audit, ledger, body, sid, session, account, correlationId, ip,
      requirePerms(perms) {
        if (!account) return fail(res, 401, 'unauthorized');
        if (!perms.some(perm => hasPermission(account, perm, store))) {
          auditFn({ action: 'permission.denied', result: 'denied', targetType: 'permission', targetId: perms.join('|'), reason: 'طلب دون صلاحية كافية', actorId: account.id, actorName: account.name, actorIsOwner: !!account.isOwner, ip, ua: req.headers['user-agent'] });
          return fail(res, 403, 'forbidden', { required: perms });
        }
        return null;
      },
      requireSensitive() {
        if (!account) return fail(res, 401, 'unauthorized');
        if (!security.isElevated(sid)) return fail(res, 428, 'reauth_required', { elevationMinutes: cfg.ELEVATION_MINUTES, hint: 'أعد التحقق (كلمة المرور + MFA) عبر /api/auth/elevate ثم أعد الطلب' });
        if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
          if (!body.reason || String(body.reason).trim().length < 10) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
        }
        return null;
      },
    };

    // الـAPI — نمرّ على الوحدات بالترتيب حتى تُرسل إحداها استجابة (فحص headersSent أكثر موثوقية من قيم العائد)
    if (p.startsWith('/api/')) {
      for (const mod of routeModules) {
        await Promise.resolve(mod(ctx));
        if (res.writableEnded || res.headersSent) return;
      }
      return fail(res, 404, 'no_route', { path: p });
    }

    // الملفات الثابتة (الواجهة)
    if (req.method === 'GET' || req.method === 'HEAD') return staticFile(req, res, p);
    return fail(res, 405, 'method_not_allowed');
  } catch (e) {
    console.error('[error]', p, e);
    auditFn({ action: 'server.error', result: 'failed', targetType: 'request', targetId: p, reason: e.message, correlationId });
    if (!res.headersSent) return fail(res, 500, 'internal_error', { correlationId });
    return res.end();
  }
});

server.listen(cfg.PORT, cfg.HOST, () => {
  console.log('════════════════════════════════════════════════════');
  console.log(`  AYZR Command Center — لوحة قيادة المالك`);
  console.log(`  http://${cfg.HOST}:${cfg.PORT}  (النطاق الإداري المعتمد: ${cfg.ADMIN_DOMAIN})`);
  console.log(`  مصدر البيانات: ${upstream.upstreamConfigured() ? 'الـBackend الحي (' + cfg.AYZR_SUPPORT_API_URL + ')' : 'المخزن المرجعي المحلي'}`);
  console.log(`  سلسلة التدقيق: ${audit.verify().valid ? 'سليمة' : 'تالفة!'} (${audit.verify().entries} قيداً) | سلسلة القيود المالية: ${ledger.verify().valid ? 'سليمة' : 'تالفة!'} (${ledger.verify().entries} قيداً)`);
  console.log(`  المالك: owner@ayzr.com — MFA إلزامي${cfg.DEV_TOTP_HELPER ? '  [DEV_TOTP_HELPER مفعّل — للعرض فقط]' : ''}`);
  console.log('════════════════════════════════════════════════════');
});
