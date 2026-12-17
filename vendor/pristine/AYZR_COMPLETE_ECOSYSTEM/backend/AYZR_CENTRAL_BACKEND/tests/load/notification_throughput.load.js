'use strict';
/**
 * اختبار الحمل وثروبت الإشعارات — قياس فعلي على مسارات الإنتاج (المرحلة التاسعة).
 *   A) مخزن اختبار معزول بـN مستخدماً + حساب محلل (بيانات حمل — لا إنتاج)
 *   B) نشر توصيات عبر بوابة المحلل → قياس created→queued→processed→done من outbox.jsonl
 *      + عدد سجلات الصندوق المولدة + throughput (إشعار/ثانية)
 *   C) زمن استجابة API تحت تزامن 50 عاملاً × 30 طلباً (p50/p95) للتغذية والصندوق والدخول
 * النتائج: load-results.json + طباعة JSON للتقرير.
 */
'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cryptoCore = require('../../src/core/crypto');

const PORT = 9761;
const N_USERS = parseInt(process.env.LOAD_USERS || '10000', 10);
const EVENTS = parseInt(process.env.LOAD_EVENTS || '3', 10);
const CONCURRENCY = 50, REQ_PER_WORKER = 30;

function buildStore(n) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `ayzr-load-${n}-`));
  const users = [];
  for (let i = 0; i < n; i++) {
    users.push({
      id: `u-L${String(i).padStart(5, '0')}`, name: `مستخدم حمل ${i}`,
      email: `load${i}@load.example.com`, username: `load_${i}`,
      publicId: `AYZ-${80000 + i}`, state: 'active', tier: i % 5 === 0 ? 'vip' : i % 3 === 0 ? 'pro' : 'free',
      expiry: null, registeredAt: new Date().toISOString(), lastActivity: new Date().toISOString(),
      openTickets: 0, language: 'ar', notificationsEnabled: true, method: null, activatedBy: null,
    });
  }
  const { salt, hash } = cryptoCore.hashPassword('Load@Analyst2026');
  const analyst = { id: 'an-load1', username: 'load_analyst', displayName: 'محلل الحمل', recoveryEmail: 'analyst@load.local', role: 'analyst', status: 'active', passwordSalt: salt, passwordHash: hash, createdAt: new Date().toISOString() };
  const empty = { meta: { schema: 1, seededAt: new Date().toISOString(), version: '1.0.0' } };
  const store = {
    ...empty, accounts: [analyst], users, subscriptions: [], transactions: [], plans: [],
    recommendations: [], channelMessages: [], vipConversations: {}, vipMessages: {}, tickets: [], ticketMessages: {}, templates: [],
    banners: [], adEvents: [], disclaimerVersions: [], supportChannels: { telegram: { enabled: false, username: '' }, whatsapp: { enabled: false, phoneE164: '' }, order: [], helperTextAr: '' },
    notificationTemplates: [], notificationOutbox: [], notifications: [], pushTokens: [],
    notificationStats: { sent: 0, failed: 0, queued: 0 }, settings: {}, staff: [], owner: null, roles: [], providers: [],
    loginHistory: [], backups: [], incidents: [], activity: [],
    market: { feeds: [], timeframes: [], indicators: [], news: [], calendar: [], syncHistory: [], errors: [] },
    mcp: { clients: [], tokens: [], logs: [], limits: {} },
    apps: { products: [], versions: [], flags: [], configs: [] },
    content: { pages: [], articles: [], news: [], faq: [], changelog: [], downloads: [], seo: {}, legal: [] },
    recoveryQuestions: [], recoveryCodes: [], recoveryAttempts: [], passwordResets: [], consents: [], devices: [], sessions: [],
    idCounters: {},
  };
  const storePath = path.join(dir, 'store.json');
  fs.writeFileSync(storePath, JSON.stringify(store));
  return { dir, storePath };
}

const pctl = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))] * 10) / 10; };

async function bench(url, opts, totalReqs, concurrency) {
  const lat = []; let errors = 0; let done = 0;
  const started = Date.now();
  const worker = async () => {
    while (done < totalReqs) {
      const t0 = performance.now();
      try { const r = await fetch(url, opts); if (!r.ok) errors++; await r.arrayBuffer(); } catch { errors++; }
      lat.push(performance.now() - t0); done++;
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { totalReqs, concurrency, p50: pctl(lat, 0.5), p95: pctl(lat, 0.95), errors, wallMs: Date.now() - started };
}

async function main() {
  const { dir, storePath } = buildStore(N_USERS);
  const outboxPath = path.join(dir, 'outbox.jsonl');
  child = spawn(process.execPath, [path.join(process.cwd(), 'src', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', STORE_PATH: storePath, AUDIT_LOG_PATH: path.join(dir, 'audit.log'), LEDGER_LOG_PATH: path.join(dir, 'ledger.log'), OUTBOX_PATH: outboxPath, SEED_ON_BOOT: 'false', RATE_GLOBAL_MAX: '5000' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  child.stderr.on('data', d => { const s = String(d); if (s.includes('Error')) process.stderr.write('[server] ' + s.slice(0, 200) + '\n'); });
  const base = `http://127.0.0.1:${PORT}`;
  for (let i = 0; i < 80; i++) { try { const r = await fetch(base + '/health'); if (r.ok) break; } catch { await new Promise(r => setTimeout(r, 250)); } }

  const results = { users: N_USERS, events: EVENTS, phases: {} };

  // ── A) دخول المحلل (scrypt حقيقي) ──
  results.phases.login = await bench(base + '/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'load_analyst', password: 'Load@Analyst2026' }),
  }, 8, 2);

  const loginRes = await fetch(base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'load_analyst', password: 'Load@Analyst2026' }) }).then(r => r.json());
  if (!loginRes.access_token) { console.error('LOGIN FAILED:', JSON.stringify(loginRes).slice(0, 200)); child.kill(); process.exit(1); }
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + loginRes.access_token };

  // ── B) ثروبت الإشعارات: EVENTS توصية لكل الجمهور (المسار الإنتاجي الحقيقي) ──
  const pubT0 = Date.now();
  const recIds = [];
  for (let e = 0; e < EVENTS; e++) {
    const r = await fetch(base + '/analyst/recommendations', { method: 'POST', headers: H, body: JSON.stringify({ direction: e % 2 ? 'SELL' : 'BUY', entry: 2650 + e, tp1: 2670 + e, sl: 2630 + e, audiences: ['all'] }) });
    const j = await r.json();
    if (!j.id) { console.error('PUBLISH FAILED:', r.status, JSON.stringify(j).slice(0, 160)); child.kill(); process.exit(1); }
    recIds.push(j.id);
  }
  // انتظار اكتمال المعالجة (state done في outbox لكل حدث)
  const waitStart = Date.now();
  let allDone = false;
  while (Date.now() - waitStart < 120000) {
    await new Promise(r => setTimeout(r, 500));
    const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    const evs = store.notificationOutbox.filter(x => x.type === 'recommendation_new');
    if (evs.length >= EVENTS && evs.every(x => x.state === 'done')) { allDone = true; break; }
  }
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const evs = store.notificationOutbox.filter(x => x.type === 'recommendation_new');
  // زمن كل حدث من outbox.jsonl (event_created → event_processed)
  if (!fs.existsSync(outboxPath)) { console.error('OUTBOX EMPTY — لم تُصدر أحداث'); child.kill(); process.exit(1); }
  const outLines = fs.readFileSync(outboxPath, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const perEvent = evs.map(ev => {
    const created = outLines.find(l => l.kind === 'event_created' && l.id === ev.id);
    const processed = outLines.filter(l => l.kind === 'event_processed' && l.id === ev.id).pop();
    return { id: ev.id, createdToDoneMs: processed && created ? new Date(processed.at) - new Date(created.at) : null, notifications: store.notifications.filter(n => n.notifEventId === ev.id).length };
  });
  const totalNotifs = perEvent.reduce((a, e) => a + (e.notifications || 0), 0);
  const wall = Date.now() - pubT0;
  results.phases.notificationThroughput = {
    events: EVENTS, targetsPerEvent: N_USERS, allDone,
    createdToDoneP50: pctl(perEvent.map(e => e.createdToDoneMs).filter(Boolean), 0.5),
    createdToDoneP95: pctl(perEvent.map(e => e.createdToDoneMs).filter(Boolean), 0.95),
    inboxRecordsWritten: totalNotifs,
    notificationsPerSecond: Math.round(totalNotifs / (wall / 1000)),
    wallMs: wall,
    deliveryNote: 'بدون توكنات Push مسجلة في بيئة الحمل → الحالة النهائية failed_final/no_active_device_tokens (صادقة) — القياس يغطي Outbox→استهداف→صندوق، وثروبت FCM/APNs الفعلي يتطلب مفاتيح الإنتاج',
  };

  // ── C) زمن استجابة API تحت التزامن ──
  results.phases.apiLatency = {
    recommendations: await bench(base + '/recommendations?page_size=20', { headers: H }, CONCURRENCY * REQ_PER_WORKER, CONCURRENCY),
    banners: await bench(base + '/banners', { headers: H }, CONCURRENCY * REQ_PER_WORKER, CONCURRENCY),
    notificationsInbox: await bench(base + '/api/v1/notifications?page_size=20', { headers: H }, CONCURRENCY * REQ_PER_WORKER, CONCURRENCY),
    health: await bench(base + '/health', {}, CONCURRENCY * REQ_PER_WORKER, CONCURRENCY),
  };

  results.memory = process.memoryUsage().rss;
  child.kill();
  try { child.kill(); } catch {}
  fs.writeFileSync(path.join(__dirname, 'load-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
  process.exit(0);
}

let __child = null; let child = null;
main().catch(e => { console.error(e); try { child && child.kill(); } catch {} process.exit(1); });
