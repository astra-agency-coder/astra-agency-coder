'use strict';
/**
 * AYZR Central Backend — نقطة الدخول.
 * بوابة واحدة تخدم التطبيقات الأربعة بسطوح API مستقلة:
 *   /staff/*   → AYZR Support   (عقد التطبيق الحرفي، MFA خطوتين)
 *   /auth/* + /recovery/* + /banners + /api/v1/* → AYZR User (AYZR Account، جلسات مستمرة)
 *   /analyst/* → AYZR Analyst
 *   /api/*     → AYZR Command Center (جلسة كوكي + CSRF + MFA + elevate)
 * + WebSocket حي (RFC-6455) على نفس المنفذ + عامل الإشعارات الدوري.
 * الترتيب مهم: البوابات Bearer أولاً ثم بوابة الكوكيز الإدارية ثم 404.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto'); // Node crypto (randomBytes) — لا يُخلط مع global webcrypto

const cfg = require('./config');
const { Store } = require('./core/store');
const { AuditLog } = require('./core/audit');
const { Ledger } = require('./core/ledger');
const { SECURITY_HEADERS, json, fail, readBody, parseCookies, clientIp, cors } = require('./core/http');
const rl = require('./core/ratelimit');
const ws = require('./core/ws');
const sessions = require('./core/sessions');
const notify = require('./modules/notifications/engine');
const loc = require('./modules/localization/service');

// ---------- التهيئة ----------
const store = new Store(cfg.STORE_PATH);
if (!store.load() || !store.data.meta.seededAt) {
  if (cfg.SEED_ON_BOOT) {
    console.log('[boot] المخزن فارغ — بذر مرجعي...');
    require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'seed.js')], { stdio: 'inherit' });
    store.load();
  } else { console.error('[boot] مخزن فارغ وSEED_ON_BOOT=false — نفّذ npm run seed'); process.exit(1); }
}
sessions.bindStore(store);
const audit = new AuditLog(cfg.AUDIT_LOG_PATH);
const auditFn = Object.assign((e) => audit.append(e), { verify: () => audit.verify(), read: (o) => audit.read(o) });
const ledger = new Ledger(cfg.LEDGER_LOG_PATH);
notify.bind(store, auditFn);
loc.bind(store, auditFn);
// خدمات أمر التنفيذ الشامل: بيانات الذهب الحقيقية + AI Analysis
require('./modules/golddata/service').bind(store, auditFn);
require('./modules/aianalysis/service').bind(store, auditFn, loc);
ws.setLanguageResolver((accountId) => (store.data.users.find(u => u.id === accountId) || {}).language || null);

const gateways = [
  require('./gateway/staff'),   // /staff/*
  require('./gateway/extensions'), // /public/cms + /market/real + /banners tracking + /ai/analyses + /analyst/ai (قبل user لتفادي ابتلاع requireAuth)
  require('./gateway/user'),    // /auth/* /recovery/* /banners /recommendations /support/tickets /api/v1/*
  require('./gateway/analyst'), // /analyst/*
  require('./gateway/admin'),   // /api/* (المصادقة + overview + users)
  require('./gateway/admin2'),  // /api/* (خطط/اشتراكات/مالية/دعم)
  require('./gateway/admin3'),  // /api/* (بقية الإدارة)
  require('./gateway/admin4'),  // /api/ads + /api/disclaimer + /api/support/channels (إدارة)
  require('./gateway/admin5'),  // /api/cms + /api/ai-admin + /api/guests (CMS/AI/ضيوف)
];

const server = http.createServer(async (req, res) => {
  SECURITY_HEADERS(res);
  if (cors(req, res)) return;
  const url = new URL(req.url, `http://${cfg.HOST}:${cfg.PORT}`);
  const p = url.pathname, q = url.searchParams;
  const ip = clientIp(req);
  const correlationId = crypto.randomBytes(6).toString('hex');

  SECURITY_HEADERS(res);
  if (cors(req, res)) return;
  try {
    if (!rl.rateLimit(`api:${ip}`, cfg.RATE_GLOBAL_MAX, cfg.RATE_GLOBAL_WINDOW_SEC * 1000)) return fail(res, 429, 'rate_limited');

    if (p === '/health') return json(res, 200, { ok: true, service: 'ayzr-central-backend', ws: ws.stats(), auditChain: audit.verify().valid, ledgerChain: ledger.verify().valid, notifications: store.data.notificationStats, time: new Date().toISOString() });

    const body = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) ? await readBody(req) : {};
    const sid = parseCookies(req).ayzrcc_sid || null;
    const ctx = { req, res, p, q, store, audit: auditFn, ledger, body, notify, ws, ip, ua: req.headers['user-agent'] || '', sid, correlationId };

    for (const gw of gateways) {
      const handled = await Promise.resolve(gw(ctx));
      if (handled === true || res.writableEnded || res.headersSent) return;
    }
    return fail(res, 404, 'no_route', { path: p, hint: 'راجع DOCUMENTATION/API_DOCUMENTATION_AR.md' });
  } catch (e) {
    console.error('[error]', p, e);
    auditFn({ action: 'server.error', result: 'failed', targetType: 'request', targetId: p, reason: e.message, correlationId, ip });
    if (!res.headersSent) return fail(res, 500, 'internal_error', { correlationId });
    return res.end();
  }
});

// WebSocket upgrade على نفس المنفذ
server.on('upgrade', (req, socket) => {
  if (ws.handshake(req, socket)) {
    // توثيق اختياري عبر ?token= (Access Token) لتفتح الغرف الشخصية/VIP
    try {
      const u = new URL(req.url, 'http://x');
      const token = u.searchParams.get('token');
      if (token) {
        const payload = require('./core/crypto').verifyAccessToken(token);
        if (payload) {
          const client = [...ws.clients].find(c => c.socket === socket);
          if (client) {
            const acc = store.data.accounts.find(a => a.id === payload.sub);
            const u2 = store.data.users.find(x => x.id === payload.sub);
            ws.attachIdentity(client, payload.sub, payload.role, u2?.tier === 'vip');
            void acc;
          }
        }
      }
    } catch { }
  } else socket.destroy();
});

server.listen(cfg.PORT, cfg.HOST, () => {
  notify.startWorkers(350);
  loc.startWorkers(600);
  setInterval(() => { try { store.flushIfDirty(); notify.pruneInbox(); } catch { } }, 60000);
  console.log('════════════════════════════════════════════════════');
  console.log('  AYZR Central Backend — المنظومة الخلفية المركزية');
  console.log(`  http://${cfg.HOST}:${cfg.PORT}  (WebSocket: ws://${cfg.HOST}:${cfg.PORT}/ws)`);
  console.log('  البوابات: /api/v1 (User) • /analyst (Analyst) • /staff (Support) • /api (Command Center)');
  console.log(`  سلسلة التدقيق: ${audit.verify().valid ? 'سليمة' : 'تالفة!'} (${audit.verify().entries}) | سلسلة القيود: ${ledger.verify().valid ? 'سليمة' : 'تالفة!'} (${ledger.verify().entries})`);
    console.log(`  التوطين: ${loc.settings().enabled ? `مفعّل (المزود: ${loc.settings().provider} • اللغات: ${loc.settings().languages.join('/')})` : 'معطّل'} — المحلل يكتب بالعربية وكل مستخدم يقرأ بلغته`);
  console.log(`  محرك الإشعارات: ${notify.isProviderConfigured() ? 'مزود Push مهيأ' : 'بلا مزود مهيأ — الحالات موثقة بأمانة (no_provider_configured)'}`);
  console.log('════════════════════════════════════════════════════');
});
