'use strict';
/** محول FCM HTTP v1 — OAuth2 (JWT RS256 موقّع بـ Node crypto) ثم POST إلى FCM. صادق الحالة: قبول الطلب = Submitted لا Delivered. */
'use strict';
const https = require('https');
const crypto = require('crypto');
const cfg = require('../../config');

const OAUTH_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
let cachedToken = null; // {token, exp}

function serviceJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    iss: cfg.FCM_SERVICE_EMAIL, scope: OAUTH_SCOPE,
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const sig = signer.sign(String(cfg.FCM_PRIVATE_KEY).replace(/\\n/g, '\n')).toString('base64url');
  return `${header}.${payload}.${sig}`;
}

function oauthToken() {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: serviceJwt(),
    }).toString();
    const req = https.request('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) }, timeout: 8000,
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const j = JSON.parse(data);
          if (res.statusCode === 200 && j.access_token) resolve({ token: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 });
          else reject(new Error('oauth_' + res.statusCode));
        } catch (e) { reject(e); }
      });
    });
    req.on('error', reject); req.on('timeout', () => req.destroy(new Error('oauth_timeout')));
    req.write(body); req.end();
  });
}

async function accessToken() {
  if (cachedToken && cachedToken.exp > Date.now()) return cachedToken.token;
  cachedToken = await oauthToken();
  return cachedToken.token;
}

function post(url, headers, body, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const req = https.request(u, { method: 'POST', headers: { ...headers, 'Content-Length': Buffer.byteLength(body) }, timeout: timeoutMs }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', e => resolve({ status: 0, body: e.message, networkError: true }));
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, body: 'timeout', networkError: true }); });
    req.write(body); req.end();
  });
}

/**
 * إرسال Push عبر FCM HTTP v1.
 * يعيد: {ok:true} ⇒ Submitted (المزود قبل الطلب) | {ok:false, reason, permanent} — permanent للتوكنات غير الصالحة.
 */
async function send(deviceToken, { title, body, deepLink, priority, notifId }) {
  if (!(cfg.FCM_PROJECT_ID && cfg.FCM_SERVICE_EMAIL && cfg.FCM_PRIVATE_KEY)) {
    return { ok: false, reason: 'no_provider_configured', permanent: true };
  }
  const token = await accessToken();
  const payload = JSON.stringify({
    message: {
      token: deviceToken,
      notification: { title: String(title || '').slice(0, 120), body: String(body || '').slice(0, 300) },
      data: { notif_id: String(notifId || ''), deep_link: String(deepLink || '') },
      android: { priority: priority === 'high' ? 'HIGH' : 'NORMAL', notification: { channel_id: 'ayzr_recommendations' } },
    },
  });
  const r = await post(`https://fcm.googleapis.com/v1/projects/${cfg.FCM_PROJECT_ID}/messages:send`,
    { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, payload);
  if (r.status === 200) return { ok: true, submitted: true };
  const permanent = r.status === 404 || r.status === 410 || /UNREGISTERED|INVALID_ARGUMENT/.test(r.body || '');
  return { ok: false, reason: `fcm_${r.status}${r.networkError ? ':network' : ''}`, permanent };
}

module.exports = { send };
