'use strict';
/** مساعد الاختبارات: خادم مركزي معزول (مخزن مؤقت لكل ملف) + عملاء (تداول/محلل/موظف/إدارة). */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cryptoCore = require('../src/core/crypto');

const SERVER_PATH = path.join(__dirname, '..', 'src', 'server.js');

async function startServer(port, extraEnv = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `ayzr-cb-${port}-`));
  const env = {
    ...extraEnv, ...process.env, PORT: String(port), HOST: '127.0.0.1',
    STORE_PATH: path.join(dir, 'store.json'), AUDIT_LOG_PATH: path.join(dir, 'audit.log'),
    LEDGER_LOG_PATH: path.join(dir, 'ledger.log'), OUTBOX_PATH: path.join(dir, 'outbox.jsonl'),
    SEED_ON_BOOT: 'true',
  };
  const child = spawn(process.execPath, [SERVER_PATH], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', d => { const s = String(d); if (s.includes('Error')) console.error('[server]', s.slice(0, 240)); });
  const base = `http://127.0.0.1:${port}`;
  // انتظار الجاهزية الحقيقية: ملف المخزن (بذر هذا الخادم) + استجابة /health — لا خلط مع خادم زومبي قديم
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(base + '/health');
      if (r.ok && fs.existsSync(env.STORE_PATH)) { ready = true; break; }
    } catch { }
    if (child.exitCode !== null) throw new Error(`فشل تشغيل خادم الاختبار على ${port} (ربما المنفذ مشغول بخادم قديم — أوقف العمليات المعلقة)`);
    await new Promise(r => setTimeout(r, 250));
  }
  if (!ready) throw new Error(`الخادم لم يستجب على ${port}`);
  const store = async (ms = 300) => { await new Promise(r => setTimeout(r, ms)); return JSON.parse(fs.readFileSync(env.STORE_PATH, 'utf8')); };
  return {
    base, dir, env, store,
    kill: () => child.kill(),
    totpFor: (email) => {
      const s = JSON.parse(fs.readFileSync(env.STORE_PATH, 'utf8'));
      const acc = s.accounts.find(a => a.recoveryEmail === email);
      return cryptoCore.totpAt(acc.mfaSecret);
    },
  };
}

class Client {
  constructor(srv) { this.srv = srv; this.token = null; this.refresh = null; this.user = null; }
  h(extra = {}) { return { 'Content-Type': 'application/json', ...(this.token ? { Authorization: 'Bearer ' + this.token } : {}), ...extra }; }
  get(p) { return fetch(this.srv.base + p, { headers: this.h() }); }
  post(p, body) { return fetch(this.srv.base + p, { method: 'POST', headers: this.h(), body: JSON.stringify(body || {}) }); }
  send(method, p, body) { return fetch(this.srv.base + p, { method, headers: this.h(), body: body ? JSON.stringify(body) : undefined }); }
  put(p, body) { return fetch(this.srv.base + p, { method: 'PUT', headers: this.h(), body: JSON.stringify(body || {}) }); }
  patch(p, body) { return fetch(this.srv.base + p, { method: 'PATCH', headers: this.h(), body: JSON.stringify(body || {}) }); }
  del(p) { return fetch(this.srv.base + p, { method: 'DELETE', headers: this.h() }); }
  async json(p) { const r = await this.get(p); return { status: r.status, body: await r.json() }; }

  /** تسجيل حساب AYZR كامل (بلا OTP) */
  async register(overrides = {}) {
    const suffix = Math.random().toString(36).slice(2, 8);
    const body = {
      username: overrides.username || `trader_${suffix}`, name: overrides.name || 'متداول اختبار',
      email: overrides.email || `${overrides.username || 'trader_' + suffix}@test.example.com`,
      password: overrides.password || 'Passw0rdSecure!', confirm_password: overrides.confirm_password ?? (overrides.password || 'Passw0rdSecure!'),
      phone: overrides.phone || '+966501234567', country: 'السعودية',
      security_questions: overrides.security_questions || [
        { question: 'ما مدينتك المفضلة؟', answer: overrides.a1 || 'جدة' },
        { question: 'اسم صديق الطفولة؟', answer: overrides.a2 || 'خالد' },
      ],
      device_id: 'dev-' + suffix, platform: 'android',
      language: overrides.language || 'ar',
    };
    const r = await this.post('/auth/register', body);
    const j = await r.json();
    if (r.ok) { this.token = j.access_token; this.refresh = j.refresh_token; this.user = j.user; }
    return { status: r.status, body: j, sent: body };
  }
  async login(ident, password) {
    const r = await this.post('/auth/login', { username: ident, password });
    const j = await r.json();
    if (r.ok) { this.token = j.access_token; this.refresh = j.refresh_token; this.user = j.user; }
    return { status: r.status, body: j };
  }
  /** تسجيل دخول إداري/موظف بكوكي+CSRF (Command Center contract) */
  async adminLogin(email, password, srvTotps) {
    const l = await fetch(this.srv.base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }).then(r => r.json());
    if (!l.mfaTicket) return { status: 401, body: l };
    const code = srvTotps.totpFor(email);
    const m = await fetch(this.srv.base + '/api/auth/mfa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mfaTicket: l.mfaTicket, code }) });
    const cookie = (m.headers.get('set-cookie') || '').split(';')[0];
    const j = await m.json();
    this.cookie = cookie; this.csrf = j.csrf; this.admin = j.account;
    return { status: m.status, body: j };
  }
  ah(extra = {}) { return { 'Content-Type': 'application/json', Cookie: this.cookie || '', 'X-CSRF-Token': this.csrf || '', ...extra }; }
  adminGet(p) { return fetch(this.srv.base + p, { headers: { Cookie: this.cookie || '' } }); }
  adminSend(method, p, body) { return fetch(this.srv.base + p, { method, headers: this.ah(), body: body ? JSON.stringify(body) : undefined }); }
}

module.exports = { startServer, Client };
