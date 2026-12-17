'use strict';
/**
 * طبقة الربط بالـBackend الحالي (AYZR Support Staff API) — اختيارية عبر الإعدادات.
 * عند ضبط AYZR_SUPPORT_API_URL تسحب وحدات Overview/Support/Finance بياناتها الحية من الخادم الحالي
 * بنفس العقد الموثق في DOCUMENTATION/API_INTEGRATION_AR.md (دخول staff + MFA + Bearer token).
 * عند عدم الضبط تعمل الواجهة على المخزن المرجعي المحلي — ولا تُختلق أي بيانات.
 * لا تخزن بيانات اعتماد الربط في الكود: تستخدم SUPPORT_API_EMAIL / SUPPORT_API_PASSWORD / SUPPORT_API_MFA_CODE من الإعدادات.
 */
'use strict';

const cfg = require('../config');
const http = require('http');
const https = require('https');

let upstreamToken = null;
let cache = new Map(); // key → { at, value }
const TTL = 30 * 1000;

function request(url, { method = 'GET', body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request(u, { method, headers: { 'Content-Type': 'application/json', ...headers }, timeout: 6000 }, (res) => {
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, json: data ? JSON.parse(data) : null }); } catch { resolve({ status: res.statusCode, json: null }); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('upstream_timeout')); });
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function ensureToken(force) {
  if (!cfg.AYZR_SUPPORT_API_URL) return null;
  if (upstreamToken && !force) return upstreamToken;
  const base = cfg.AYZR_SUPPORT_API_URL.replace(/\/$/, '');
  const login = await request(`${base}/staff/auth/login`, { method: 'POST', body: { email: cfg.SUPPORT_API_EMAIL, password: cfg.SUPPORT_API_PASSWORD } });
  if (login.status !== 200 || !login.json?.mfaTicket) throw new Error('upstream_login_failed');
  const mfa = await request(`${base}/staff/auth/mfa/verify`, { method: 'POST', body: { mfaTicket: login.json.mfaTicket, code: cfg.SUPPORT_API_MFA_CODE } });
  if (mfa.status !== 200 || !mfa.json?.token) throw new Error('upstream_mfa_failed');
  upstreamToken = mfa.json.token;
  return upstreamToken;
}

/** جلب نتيجة من الـBackend مع ذاكرة مؤقتة 30 ثانية؛ يعيد null عند فشل الربط (الواجهة تعرض المصدر المحلي). */
async function fetchUpstream(path, { ttl = TTL } = {}) {
  if (!cfg.AYZR_SUPPORT_API_URL) return null;
  const key = path;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  try {
    const token = await ensureToken();
    const r = await request(`${cfg.AYZR_SUPPORT_API_URL.replace(/\/$/, '')}${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.status === 401) { // انتهت صلاحية التوكن: إعادة دخول مرة واحدة
      const t2 = await ensureToken(true);
      const r2 = await request(`${cfg.AYZR_SUPPORT_API_URL.replace(/\/$/, '')}${path}`, { headers: { Authorization: `Bearer ${t2}` } });
      if (r2.status === 200 && r2.json) { cache.set(key, { at: Date.now(), value: r2.json }); return r2.json; }
      return null;
    }
    if (r.status === 200 && r.json) { cache.set(key, { at: Date.now(), value: r.json }); return r.json; }
    return null;
  } catch {
    return null;
  }
}

function upstreamConfigured() { return !!cfg.AYZR_SUPPORT_API_URL; }

module.exports = { fetchUpstream, upstreamConfigured, ensureToken };
