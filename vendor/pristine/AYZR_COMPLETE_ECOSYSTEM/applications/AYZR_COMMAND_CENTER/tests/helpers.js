'use strict';
/** مساعد الاختبارات: خادم معزول بمخزن مؤقت لكل ملف اختبار + عميل مصادقة كامل (كلمة مرور + TOTP). */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const security = require('../server/lib/security');

const SERVER_PATH = path.join(__dirname, '..', 'server', 'server.js');

async function startServer(port) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `ayzrcc-test-${port}-`));
  const env = {
    ...process.env,
    PORT: String(port),
    HOST: '127.0.0.1',
    STORE_PATH: path.join(dir, 'store.json'),
    AUDIT_LOG_PATH: path.join(dir, 'audit.log'),
    LEDGER_LOG_PATH: path.join(dir, 'ledger.log'),
    SEED_ON_BOOT: 'true',
    DEV_TOTP_HELPER: 'true',
    COOKIE_SECURE: 'false',
  };
  const child = spawn(process.execPath, [SERVER_PATH], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', d => { if (String(d).includes('Error')) console.error('[server]', String(d).slice(0, 300)); });
  const base = `http://127.0.0.1:${port}`;
  // انتظار الجاهزية
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base + '/api/auth/me'); if (r.status === 401) break; } catch { await new Promise(r => setTimeout(r, 250)); }
  }
  const store = async () => { // انتظار مسح الكتابة المؤجلة (debounce 120ms) قبل قراءة الملف
    await new Promise(r => setTimeout(r, 260));
    return JSON.parse(fs.readFileSync(env.STORE_PATH, 'utf8'));
  };
  return {
    base, dir, env,
    store,
    storeSync: () => JSON.parse(fs.readFileSync(env.STORE_PATH, 'utf8')),
    kill: () => child.kill(),
    totpFor: (email) => {
      const s = JSON.parse(fs.readFileSync(env.STORE_PATH, 'utf8'));
      const acc = s.owner.email === email ? s.owner : s.staff.find(x => x.email === email);
      return security.totpAt(acc.mfaSecret);
    },
  };
}

/** عميل: دخول بخطوتين ثم طلبات بجلسة + CSRF. */
class Client {
  constructor(server, email, password) { this.srv = server; this.email = email; this.password = password; this.cookie = null; this.csrf = null; }

  async login() {
    const l = await fetch(`${this.srv.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: this.email, password: this.password }) });
    const lj = await l.json();
    if (!lj.mfaTicket) throw new Error('login failed: ' + l.status + ' ' + JSON.stringify(lj));
    const m = await fetch(`${this.srv.base}/api/auth/mfa`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: lj.mfaTicket, code: this.srv.totpFor(this.email) }) });
    if (!m.ok) throw new Error('mfa failed: ' + m.status);
    this.cookie = (m.headers.get('set-cookie') || '').split(';')[0];
    this.csrf = (await m.json()).csrf;
    return this;
  }

  async elevate() {
    const r = await fetch(`${this.srv.base}/api/auth/elevate`, { method: 'POST', headers: this.h(), body: JSON.stringify({ password: this.password, code: this.srv.totpFor(this.email) }) });
    if (!r.ok) throw new Error('elevate failed: ' + r.status + ' ' + JSON.stringify(await r.json()));
    return this;
  }

  h(extra = {}) { return { 'Content-Type': 'application/json', Cookie: this.cookie || '', 'X-CSRF-Token': this.csrf || '', ...extra }; }

  get(path) { return fetch(`${this.srv.base}${path}`, { headers: { Cookie: this.cookie || '' } }); }
  async json(path) { const r = await this.get(path); return { status: r.status, body: await r.json() }; }
  post(path, body = {}) { return fetch(`${this.srv.base}${path}`, { method: 'POST', headers: this.h(), body: JSON.stringify(body) }); }
  patch(path, body = {}) { return fetch(`${this.srv.base}${path}`, { method: 'PATCH', headers: this.h(), body: JSON.stringify(body) }); }
  raw(method, path, body, headers = {}) {
    return fetch(`${this.srv.base}${path}`, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}), ...(this.csrf ? { 'X-CSRF-Token': this.csrf } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  }
}

module.exports = { startServer, Client, OWNER: { email: 'owner@ayzr.com', password: 'Ayzr@Owner#2026' }, STAFF: { email: 'agent@ayzr.com', password: 'Ayzr@2026' }, FINANCE: { email: 'finance@ayzr.com', password: 'Ayzr@2026' }, randomHex: (n) => crypto.randomBytes(n).toString('hex') };
