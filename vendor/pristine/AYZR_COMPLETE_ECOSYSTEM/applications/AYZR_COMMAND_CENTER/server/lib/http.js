'use strict';
/**
 * أدوات HTTP: استجابات JSON موحدة، قراءة الجسم، الكوكيز، الترقيم الصفحي من الخادم،
 * وبوابة الحماية guard() التي تفرض: المصادقة ← CSRF للعمليات المغيّرة ← الصلاحية ← إعادة التحقق للعمليات الحساسة.
 */
'use strict';

const cfg = require('../config');
const security = require('./security');
const { hasPermission } = require('./rbac');

function json(res, status, body) {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': buf.length });
  res.end(buf);
  return true; // إشارة صريحة: تم إرسال استجابة — يمنع تنفيذ العملية بعد فشل أي حارس (صلاحية/CSRF/إعادة تحقق)
}
const ok = (res, body) => json(res, 200, body);
const fail = (res, status, message, extra) => json(res, status, { message, ...(extra || {}) });

function readBody(req, maxLen = 512 * 1024) {
  return new Promise((resolve, reject) => {
    let data = ''; let size = 0;
    req.on('data', c => { size += c.length; if (size > maxLen) { reject(new Error('body_too_large')); req.destroy(); } else data += c; });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); } });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {}; const h = req.headers.cookie || '';
  for (const part of h.split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(res, sid, maxAgeMs) {
  const parts = [`ayzrcc_sid=${sid}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${Math.floor(maxAgeMs / 1000)}`];
  if (cfg.COOKIE_SECURE) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}
function clearCookie(res) { res.setHeader('Set-Cookie', 'ayzrcc_sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'); }

function paginate(list, q, defaultSize) {
  const page = Math.max(1, parseInt(q.get('page') || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(q.get('pageSize') || String(defaultSize || 20), 10)));
  return { items: list.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: list.length, totalPages: Math.max(1, Math.ceil(list.length / pageSize)) };
}

function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
}

/**
 * بوابة الحماية الموحدة. opts: { permission, sensitive, mutating }
 * mutating (POST/PUT/PATCH/DELETE) ⇒ CSRF إلزامي + فحص Origin.
 * sensitive ⇒ جلسة مرتفعة (إعادة تحقق خلال cfg.ELEVATION_MINUTES) + سبب في الجسم.
 */
async function guard(req, res, ctx, opts = {}) {
  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  // فحص Origin للطلبات المغيّرة (حماية CSRF إضافية فوق التوكن)
  if (mutating) {
    const origin = req.headers.origin || '';
    if (origin && !origin.startsWith(`http://${cfg.HOST}:${cfg.PORT}`) && !origin.startsWith(`https://${cfg.ADMIN_DOMAIN}`)) {
      return fail(res, 403, 'origin_rejected');
    }
    const token = req.headers['x-csrf-token'];
    if (!token || token !== security.csrfFor(ctx.sid)) return fail(res, 403, 'csrf_required');
  }
  if (opts.permission && !hasPermission(ctx.account, opts.permission, ctx.store)) {
    ctx.audit({ action: opts.auditAction || 'permission.denied', result: 'denied', targetType: 'permission', targetId: opts.permission, reason: 'طلب دون صلاحية كافية' });
    return fail(res, 403, 'forbidden');
  }
  if (opts.sensitive) {
    if (!security.isElevated(ctx.sid)) return fail(res, 428, 'reauth_required', { elevationMinutes: cfg.ELEVATION_MINUTES });
    if (mutating) {
      const b = ctx.body || {};
      if (!b.reason || String(b.reason).trim().length < 10) return fail(res, 400, 'reason_required', { minReasonLength: 10 });
    }
  }
  return null; // مصرّح
}

function csvEscape(v) { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
function csvResponse(res, filename, headers, rows) {
  const body = '\uFEFF' + [headers.join(','), ...rows.map(r => r.map(csvEscape).join(','))].join('\n');
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"` });
  res.end(body);
}

module.exports = { json, ok, fail, readBody, parseCookies, sessionCookie, clearCookie, paginate, clientIp, guard, csvResponse };
