'use strict';
/**
 * طبقة الربط الحي بالـBackend المركزي (AYZR Central Backend) — لمسار التوطين والترجمة.
 * لا بيانات وهمية إطلاقاً: عند عدم ضبط AYZR_CENTRAL_API_URL أو تعذر الوصول تعيد المسارات استجابة صادقة.
 * الجلسة: /api/auth/login (كوكي) + /api/auth/mfa (MFA) — الاعتمادات من الإعدادات/البيئة بلا أسرار في الكود.
 * إعادة التحقق الحساس: /api/auth/elevate عند 428 — بنفس الاعتمادات (حساب خدمي بصلاحيات translations).
 * CSRF: يُلتقط من /api/auth/me ثم يُرسل في X-CSRF-Token مع كل طلب مغيّر.
 */
'use strict';

const cfg = require('../config');
const http = require('http');
const https = require('https');

let jar = { cookie: null, csrf: null, at: 0 };
const TTL = 10 * 60 * 1000; // جلسة الخدمة تُجدد كل 10 دقائق احتياطاً

function request(url, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, { method, headers: { 'Content-Type': 'application/json', ...(jar.cookie ? { Cookie: jar.cookie } : {}), ...headers }, timeout: 8000 }, (res) => {
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => {
        const setc = res.headers['set-cookie'];
        if (setc) jar.cookie = setc.map(c => c.split(';')[0]).join('; ');
        try { resolve({ status: res.statusCode, json: data ? JSON.parse(data) : null, headers: res.headers }); }
        catch { resolve({ status: res.statusCode, json: null, headers: res.headers }); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('central_timeout')));
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function configured() { return !!(cfg.AYZR_CENTRAL_API_URL && cfg.CENTRAL_API_EMAIL && cfg.CENTRAL_API_PASSWORD); }

/** جلسة خدمة حية: دخول + MFA + التقاط CSRF — تجدد عند الفشل 401. */
async function ensureSession(force = false) {
  if (!configured()) throw new Error('central_not_configured');
  if (jar.cookie && jar.csrf && !force && Date.now() - jar.at < TTL) return jar;
  jar = { cookie: null, csrf: null, at: Date.now() };
  const base = cfg.AYZR_CENTRAL_API_URL.replace(/\/$/, '');
  const l = await request(`${base}/api/auth/login`, { method: 'POST', body: { email: cfg.CENTRAL_API_EMAIL, password: cfg.CENTRAL_API_PASSWORD } });
  if (l.status !== 200 || !l.json?.mfaTicket) throw new Error('central_login_failed:' + (l.json?.message || l.status));
  const m = await request(`${base}/api/auth/mfa`, { method: 'POST', body: { mfaTicket: l.json.mfaTicket, code: cfg.CENTRAL_API_MFA_CODE } });
  if (m.status !== 200 || !(m.json?.ok ?? true)) throw new Error('central_mfa_failed:' + (m.json?.message || m.status));
  const me = await request(`${base}/api/auth/me`);
  jar.csrf = me.json?.csrf || null;
  if (!jar.cookie) throw new Error('central_session_failed');
  return jar;
}

/**
 * تمرير حقيقي إلى Backend المركزي: نفس المسار/الجسم + رفع CSRF وإعادة التحقق الحساس تلقائياً (428→elevate).
 * تعيد {status, json} كما هو من الخادم المركزي — الواجهة تعرض البيانات الحية فقط.
 */
async function passThrough(path, { method = 'GET', body } = {}) {
  const base = cfg.AYZR_CENTRAL_API_URL.replace(/\/$/, '');
  const headers = jar.csrf ? { 'X-CSRF-Token': jar.csrf } : {};
  let r = await request(`${base}${path}`, { method, body, headers });
  if (r.status === 401 || (r.status === 428 && method !== 'GET')) {
    await ensureSession(true);
    // إعادة التحقق الحساس عند 428 (elevate) ثم إعادة الطلب مرة واحدة
    if (r.status === 428 && method !== 'GET') {
      const e = await request(`${base}/api/auth/elevate`, { method: 'POST', body: { password: cfg.CENTRAL_API_PASSWORD, code: cfg.CENTRAL_API_MFA_CODE }, headers: { 'X-CSRF-Token': jar.csrf } });
      if (e.status !== 200) return { status: 428, json: { message: 'central_elevate_failed' } };
    }
    r = await request(`${base}${path}`, { method, body, headers: { 'X-CSRF-Token': jar.csrf } });
  }
  return r;
}

function statusFor(e) {
  // رسائل صادقة للواجهة حسب طبيعة الفشل — بلا إخفاء
  const map = {
    central_not_configured: 'لم يُضبط AYZR_CENTRAL_API_URL واعتمادات حساب الخدمة في إعدادات لوحة الإدارة (server/config.local.json أو البيئة)',
    central_login_failed: 'فشل دخول حساب الخدمة إلى Backend المركزي — راجع الاعتمادات والصلاحيات',
    central_mfa_failed: 'فشل رمز MFA لحساب الخدمة — راجع CENTRAL_API_MFA_CODE',
    central_timeout: 'Backend المركزي لا يستجيب (مهلة) — تحقق من التشغيل والشبكة',
  };
  return map[e.message] || `تعذر الوصول إلى Backend المركزي: ${e.message}`;
}

module.exports = { ensureSession, passThrough, configured, statusFor, request };
