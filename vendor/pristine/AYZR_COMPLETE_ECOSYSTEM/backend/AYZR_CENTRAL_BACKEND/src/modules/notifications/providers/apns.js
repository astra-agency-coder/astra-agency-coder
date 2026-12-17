'use strict';
/** محول APNs (HTTP/2 + JWT ES256 بتوقيع Node الأصلي). قبول الطلب = Submitted. */
'use strict';
const http2 = require('http2');
const cfg = require('../../config');
const { apnsProviderToken } = require('../../core/crypto');

let cachedJwt = null; // {token, exp} — APNs يقبل التوكن حتى ساعة

function providerJwt() {
  if (cachedJwt && cachedJwt.exp > Date.now()) return cachedJwt.token;
  const token = apnsProviderToken(String(cfg.APNS_KEY_P8).replace(/\\n/g, '\n'), cfg.APNS_KEY_ID, cfg.APNS_TEAM_ID);
  cachedJwt = { token, exp: Date.now() + 45 * 60000 };
  return token;
}

function host() { return cfg.APNS_ENV === 'production' ? 'api.push.apple.com' : 'api.sandbox.push.apple.com'; }

/** إرسال عبر HTTP/2. يعيد {ok:true(submitted)} | {ok:false, reason, permanent}. */
function send(device, { title, body, deepLink, priority, notifId }) {
  return new Promise((resolve) => {
    if (!(cfg.APNS_KEY_ID && cfg.APNS_TEAM_ID && cfg.APNS_KEY_P8 && device.pushToken)) {
      return resolve({ ok: false, reason: 'no_provider_configured', permanent: true });
    }
    const client = http2.connect(`https://${host()}`);
    client.on('error', () => { try { client.close(); } catch { } resolve({ ok: false, reason: 'apns_network', permanent: false }); });
    const payload = JSON.stringify({
      aps: { alert: { title: String(title || '').slice(0, 120), body: String(body || '').slice(0, 300) }, 'mutable-content': 1 },
      notif_id: String(notifId || ''), deep_link: String(deepLink || ''),
    });
    const req = client.request({
      ':method': 'POST', ':path': `/3/device/${device.pushToken}`,
      authorization: `bearer ${providerJwt()}`,
      'apns-topic': cfg.APNS_BUNDLE || 'com.ayzr.user',
      'apns-push-type': 'alert',
      'apns-priority': priority === 'high' ? '10' : '5',
      'content-length': Buffer.byteLength(payload),
    });
    let status = 0, bodyText = '';
    req.on('response', (h) => { status = h[':status'] || 0; });
    req.on('data', c => bodyText += c);
    req.on('end', () => { try { client.close(); } catch { } });
    req.on('close', () => {
      if (status === 200) return resolve({ ok: true, submitted: true });
      const permanent = status === 410 || status === 404 || status === 403 || /BadDeviceToken|Unregistered/.test(bodyText);
      resolve({ ok: false, reason: `apns_${status}`, permanent });
    });
    req.end(payload);
    setTimeout(() => { try { client.close(); } catch { } }, 8000);
  });
}

module.exports = { send };
