'use strict';
/**
 * بذر البيانات المرجعية — ينفذ مرة واحدة عند أول تشغيل (`npm run seed` أو SEED_ON_BOOT).
 * البيانات المرجعية تحمل نفس عقد الحقول المعتمد في منظومة AYZR (مستخدمون AYZ-xxxxx، اشتراكات sub-xxx، معاملات tx-xxxx، تذاكر tk-xxxx).
 * ⚠️ هذه بيئة مرجعية للاختبار والتشغيل المحلي؛ عند النشر يُربط Command Center بالـBackend الإنتاجي عبر AYZR_SUPPORT_API_URL
 * (انظر DOCUMENTATION/API_INTEGRATION_AR.md) ولا تُستخدم هذه البيانات إطلاقاً.
 * لا تحتوي على أي مفاتيح سرية حقيقية. أسرار TOTP تُولد عشوائياً وتُطبع مرة واحدة لإضافتها لتطبيق المصادقة.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { Store, EMPTY } = require('./lib/store');
const security = require('./lib/security');
const { DEFAULT_ROLES, PERMISSIONS } = require('./lib/rbac');
const { AuditLog } = require('./lib/audit');
const { Ledger } = require('./lib/ledger');

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const daysAgo = (n, h = 0) => iso(Date.now() - n * DAY - h * 3600000);
const daysAhead = (n) => iso(Date.now() + n * DAY);

function main() {
  const store = new Store(cfg.STORE_PATH);
  if (store.load() && store.data.meta.seededAt) { console.log('المخزن مبذور مسبقاً — لا إعادة بذر. احذف data/store.json لإعادة البذر.'); return; }
  const d = EMPTY();
  d.meta.seededAt = new Date().toISOString();
  d.roles = DEFAULT_ROLES.map(r => ({ ...r }));

  // ---------- المالك ROOT ----------
  const ownerPw = security.hashPassword('Ayzr@Owner#2026');
  const ownerSecret = security.newTotpSecret();
  d.owner = {
    id: 'owner-root', isOwner: true, name: 'مالك AYZR', email: 'owner@ayzr.com',
    passwordSalt: ownerPw.salt, passwordHash: ownerPw.hash,
    mfaEnabled: true, mfaSecret: ownerSecret, status: 'active', createdAt: daysAgo(400),
  };

  // ---------- فريق الإدارة ----------
  let empSeq = 100; // عداد مستقل — لا يعتمد على طول المصفوفة أثناء بنائها الحرفي
  const mkStaff = (name, email, role, extraDays) => {
    const pw = security.hashPassword('Ayzr@2026');
    return {
      id: `emp-${++empSeq}`, name, email, status: 'active',
      passwordSalt: pw.salt, passwordHash: pw.hash, roles: [role],
      extraPermissions: [], revokedPermissions: [], mfaEnabled: true, mfaSecret: security.newTotpSecret(),
      createdAt: daysAgo(extraDays), lastLoginAt: daysAgo(Math.floor(Math.random() * 3), Math.floor(Math.random() * 20)),
    };
  };
  d.staff = [
    mkStaff('منى المديرة', 'manager@ayzr.com', 'super_admin', 300),
    mkStaff('نورة المالية', 'finance@ayzr.com', 'finance_manager', 250),
    mkStaff('سارة الدعم', 'agent@ayzr.com', 'support_agent', 200),
    mkStaff('عمر الدعم', 'agent2@ayzr.com', 'support_agent', 90),
    mkStaff('خالد التشغيل', 'subscriptions@ayzr.com', 'subscription_manager', 180),
    mkStaff('ريم المحللين', 'analysts@ayzr.com', 'analyst_manager', 150),
    mkStaff('سلمى المحتوى', 'content@ayzr.com', 'content_manager', 120),
    mkStaff('طارق التقني', 'techops@ayzr.com', 'technical_operator', 100),
    mkStaff('فهد المراجع', 'auditor@ayzr.com', 'auditor', 60),
  ];
  // مدير دعم مطابق لصلاحيات الخادم المرجعي الحالي
  d.staff[0].roles = ['super_admin'];

  // ---------- الخطط (ثلاثة مستويات فقط) ----------
  d.plans = [
    { id: 'free', nameAr: 'FREE', price: 0, currency: 'USDT', durationDays: null, durationMonths: null, visible: true, descriptionAr: 'حساب مجاني دائم بأساسيات المنصة.', featuresAr: ['توصيات عامة محدودة', 'أسعار الذهب لحظية', 'دعم عبر التذاكر بأولوية عادية'], limits: { recommendationsPerDay: 2, vipMessages: false }, supportPriority: 'normal' },
    { id: 'pro', nameAr: 'PRO', price: 19, currency: 'USDT', durationDays: 30, durationMonths: 1, visible: true, descriptionAr: 'الاشتراك الشهري الاحترافي مع توصيات موسعة.', featuresAr: ['جميع توصيات XAU/USD', 'تحديثات الأهداف فوراً', 'مؤشرات متقدمة', 'دعم بأولوية مرتفعة'], limits: { recommendationsPerDay: 10, vipMessages: false }, supportPriority: 'high' },
    { id: 'vip', nameAr: 'VIP GOLD', price: 49, currency: 'USDT', durationDays: 30, durationMonths: 1, visible: true, descriptionAr: 'أعلى مستوى: رسائل المحلل المباشرة وتوصيات VIP.', featuresAr: ['كل مزايا PRO', 'رسائل VIP المباشرة من المحلل', 'توصيات حصرية VIP', 'دعم بأولوية قصوى'], limits: { recommendationsPerDay: 999, vipMessages: true }, supportPriority: 'highest' },
  ];

  // ---------- المستخدمون (نفس عقد support backend) ----------
  const names = ['أحمد المصري', 'ليلى حسن', 'يوسف العنزي', 'مريم الشامي', 'عبدالله الروقي', 'فاطمة الزهراني', 'محمد العتيبي', 'نور الهدى', 'سلمان القحطاني', 'هدى الشمري', 'طارق الحربي', 'رنا السالم', 'بدر العنود', 'جواهر المطيري', 'سلطان الدوسري', 'منال العمري', 'ياسر البقمي', 'دانة الغامدي', 'وليد الجهني', 'لمى العسيري', 'حسن الصيرفي', 'أسماء البلوي', 'راكان الشهراني', 'غادة السبيعي'];
  const cities = ['مصر', 'السعودية', 'الأردن', 'الإمارات', 'الكويت', 'قطر'];
  let pubCounter = 70000;
  const tierPlan = (i) => (i % 5 === 0 ? 'vip' : (i % 3 === 0 ? 'pro' : 'free'));
  d.users = names.map((name, i) => {
    const tier = i < 3 ? ['pro', 'vip', 'free'][i] : tierPlan(i);
    const state = i === 2 ? 'suspended' : (i === 21 ? 'banned' : (i === 19 ? 'inactive' : 'active'));
    const expiry = tier === 'free' ? null : (i % 7 === 4 ? daysAhead(6) : (i % 7 === 5 ? daysAgo(3) : daysAhead(20 + i)));
    return {
      id: `u-${1001 + i}`, name, email: `${['ahmed','layla','yousef','mariam','abdullah','fatima','mohammed','nour','salman','huda','tarek','rana','badr','jawaher','sultan','manal','yasser','dana','walid','lama','hassan','asmaa','rakan','ghada'][i]}@example.com`,
      publicId: `AYZ-${++pubCounter}`, state, tier, expiry,
      registeredAt: daysAgo(320 - i * 11, i % 12), lastActivity: daysAgo(i % 9, i % 23),
      openTickets: [1, 0, 2, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0][i] || 0,
      language: 'ar', country: cities[i % cities.length], notificationsEnabled: i % 4 !== 0, method: tier === 'free' ? null : (i % 2 ? 'paid' : 'manual'),
      activatedBy: tier === 'free' ? null : (i % 2 ? 'النظام (دفع مؤكد)' : 'خالد التشغيل'),
    };
  });

  // ---------- الاشتراكات ----------
  let subN = 200;
  for (const [idx, u] of d.users.entries()) {
    if (u.tier === 'free') continue;
    const state = u.state === 'suspended' ? 'suspended' : (u.expiry && u.expiry < iso(Date.now()) ? 'expired' : (idx % 11 === 8 ? 'cancelled' : 'active'));
    d.subscriptions.push({
      id: `sub-${++subN}`, userId: u.id, plan: u.tier, state,
      start: daysAgo(30 + idx * 3), expiry: u.expiry || daysAgo(5), activationType: u.method || 'manual',
      activatedBy: u.activatedBy, paymentTxId: null, autoRenew: idx % 3 !== 0, createdAt: daysAgo(30 + idx * 3),
    });
  }
  // اشتراك منتهٍ تاريخي لكل مستخدم Pro/VIP قديم
  d.subscriptions.push({ id: `sub-${++subN}`, userId: 'u-1001', plan: 'pro', state: 'expired', start: daysAgo(400), expiry: daysAgo(370), activationType: 'paid', activatedBy: 'النظام (دفع مؤكد)', paymentTxId: null, autoRenew: false, createdAt: daysAgo(400) });

  // ---------- المعاملات (payments + recharges) ----------
  const networks = { USDT: ['TRC20', 'BEP20', 'ERC20'], BTC: ['BTC'], ETH: ['ERC20'] };
  const wallets = { 'TRC20': 'TQn9Y2khDD95J42FQtQTdwVVRZqiTqAoUB', 'BEP20': '0x8ba1f109551bD432803012645Ac136ddd64DBA72', 'ERC20': '0x9AB2567dE4091fF2A8B3C4D5E6F70891A2B3C4D5', 'BTC': 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' };
  let txN = 3300; let txCount = 0;
  const pushTx = (type, u, currency, amount, status, ago) => {
    const network = networks[currency][txCount % networks[currency].length];
    const txid = `${currency === 'BTC' ? 'b' : '0x'}${cryptoRandomHex(40)}`;
    const t = {
      id: `tx-${++txN}`, userId: u.id, type, currency, amount, network,
      walletAddress: wallets[network], txid, status, verification: status === 'completed' ? 'verified' : 'unverified',
      createdAt: daysAgo(ago, txCount % 18), confirmedAt: status === 'completed' ? daysAgo(ago, (txCount % 18) - 0.3) : null,
      subscriptionId: null, provider: 'crypto', correlationId: null,
      timeline: status === 'completed'
        ? [{ text: 'created', at: daysAgo(ago, txCount % 18) }, { text: 'confirming', at: daysAgo(ago, (txCount % 18) - 0.1) }, { text: 'completed', at: daysAgo(ago, (txCount % 18) - 0.3) }]
        : [{ text: 'created', at: daysAgo(ago, txCount % 18) }, ...(status === 'failed' ? [{ text: 'failed', at: daysAgo(ago, (txCount % 18) - 0.2) }] : [])],
    };
    d.transactions.push(t); txCount++;
    return t;
  };
  const proVip = d.users.filter(u => u.tier !== 'free');
  proVip.forEach((u, i) => pushTx('payment', u, i % 4 === 3 ? 'BTC' : 'USDT', i % 4 === 3 ? 0.0072 : 19, i % 9 === 6 ? 'failed' : 'completed', 4 + i * 9));
  d.users.forEach((u, i) => { if (i % 3 === 0) pushTx('recharge', u, ['USDT', 'BTC', 'ETH'][i % 3], [120, 0.0042, 0.03][i % 3], i % 8 === 5 ? 'pending' : 'completed', 2 + i * 7); });
  pushTx('recharge', d.users[2], 'USDT', 45, 'pending', 0);

  // ربط الاشتراكات النشطة المدفوعة بآخر دفعة مكتملة لها
  for (const s of d.subscriptions) {
    if (s.state === 'active' && s.activationType === 'paid') {
      const tx = d.transactions.find(t => t.userId === s.userId && t.type === 'payment' && t.status === 'completed');
      if (tx) { s.paymentTxId = tx.id; tx.subscriptionId = s.id; }
    }
  }

  // ---------- الدعم: تذاكر ورسائل وقوالب ----------
  d.tickets = [
    { id: 'tk-5001', userId: 'u-1001', subject: 'لم يتم تفعيل الباقة بعد الدفع', status: 'waiting_staff', priority: 'high', assigneeId: 'emp-103', assigneeName: 'سارة الدعم', createdAt: daysAgo(1, 8), updatedAt: daysAgo(0, 9) },
    { id: 'tk-5002', userId: 'u-1003', subject: 'الحساب موقوف والرصيد لم يُرجع', status: 'open', priority: 'high', assigneeId: null, assigneeName: null, createdAt: daysAgo(2, 3), updatedAt: daysAgo(2, 3) },
    { id: 'tk-5003', userId: 'u-1005', subject: 'سؤال عن خطة VIP Gold', status: 'new', priority: 'normal', assigneeId: null, assigneeName: null, createdAt: daysAgo(0, 12), updatedAt: daysAgo(0, 12) },
    { id: 'tk-5004', userId: 'u-1006', subject: 'إشعارات التطبيق لا تصل', status: 'waiting_user', priority: 'low', assigneeId: 'emp-104', assigneeName: 'عمر الدعم', createdAt: daysAgo(1, 20), updatedAt: daysAgo(0, 15) },
    { id: 'tk-4990', userId: 'u-1004', subject: 'طلب إيصال دفع', status: 'closed', priority: 'low', assigneeId: 'emp-102', assigneeName: 'نورة المالية', createdAt: daysAgo(28), updatedAt: daysAgo(27) },
    { id: 'tk-4995', userId: 'u-1010', subject: 'تجديد VIP Gold وخصم التجديد السنوي', status: 'open', priority: 'normal', assigneeId: 'emp-103', assigneeName: 'سارة الدعم', createdAt: daysAgo(1, 4), updatedAt: daysAgo(0, 2) },
  ];
  d.ticketMessages = {
    'tk-5001': [
      { id: 'm-1', author: 'user', body: 'دفعت اشتراك Pro لكن الباقة لم تنشط بعد. هذا هو TXID.', createdAt: daysAgo(1, 8), authorName: 'أحمد المصري' },
      { id: 'm-2', author: 'staff', body: 'أهلاً بك، تم استلام رقم المعاملة وجارٍ التحقق الآن.', createdAt: daysAgo(1, 7), authorName: 'سارة الدعم' },
      { id: 'n-1', author: 'note', body: 'تحقق داخلي: الخادم أكد الدفع، بانتظار موافقة التشغيل على التفعيل.', createdAt: daysAgo(0, 9), authorName: 'سارة الدعم' },
    ],
    'tk-5002': [{ id: 'm-3', author: 'user', body: 'حسابي موقوف وما وصلني أي رصيد، ما الحل؟', createdAt: daysAgo(2, 3), authorName: 'يوسف العنزي' }],
    'tk-5003': [{ id: 'm-4', author: 'user', body: 'ما الفرق بين VIP Gold والبرو؟', createdAt: daysAgo(0, 12), authorName: 'عبدالله الروقي' }],
    'tk-5004': [
      { id: 'm-5', author: 'user', body: 'ما يوصلني أي إشعار من التطبيق.', createdAt: daysAgo(1, 20), authorName: 'فاطمة الزهراني' },
      { id: 'm-6', author: 'staff', body: 'جرّبي تفعيل الإشعارات من إعدادات الجهاز ثم أخبرينا.', createdAt: daysAgo(0, 15), authorName: 'عمر الدعم' },
    ],
    'tk-4990': [
      { id: 'm-7', author: 'user', body: 'أحتاج إيصال دفع آخر شهر.', createdAt: daysAgo(28), authorName: 'مريم الشامي' },
      { id: 'm-8', author: 'staff', body: 'تم إرسال الإيصال إلى بريدك المسجل.', createdAt: daysAgo(27), authorName: 'نورة المالية' },
    ],
    'tk-4995': [{ id: 'm-9', author: 'user', body: 'هل يوجد خصم للتجديد السنوي لـ VIP Gold؟', createdAt: daysAgo(1, 4), authorName: 'هدى الشمري' }],
  };
  d.templates = [
    { id: 't1', title: 'مشكلة تسجيل الدخول', body: 'أهلاً بك، بخصوص مشكلة تسجيل الدخول: تأكد من البريد المستخدم ثم أرسل لنا لقطة من الرسالة، وسنتابع فوراً.' },
    { id: 't2', title: 'مشكلة الاشتراك', body: 'أهلاً بك، بخصوص اشتراكك: سأراجع حالة الاشتراك والتفعيل الآن وأوافيك بالنتيجة خلال دقائق.' },
    { id: 't3', title: 'تأخر تفعيل الباقة', body: 'أهلاً بك، تم استلام طلبك ونعمل على التحقق من الدفع وإتمام التفعيل في أقرب وقت.' },
    { id: 't4', title: 'مشكلة الدفع', body: 'أهلاً بك، أرسل لنا رقم المعاملة (TXID) أو المعرف المرجعي لتتبع الحالة بدقة.' },
    { id: 't5', title: 'مشكلة الإشعارات', body: 'أهلاً بك، تأكد من تفعيل إشعارات التطبيق من إعدادات جهازك وسنتحقق من إعدادات حسابك.' },
    { id: 't6', title: 'مشكلة تقنية', body: 'أهلاً بك، وضّح لنا ما يحدث بالتفصيل مع لقطة شاشة إن أمكن.' },
    { id: 't7', title: 'طلب معلومات إضافية', body: 'أهلاً بك، نحتاج بعض المعلومات الإضافية حول حالتك لمساعدتك بشكل أفضل.' },
  ];

  // ---------- المحللون ----------
  d.analysts = [
    { id: 'an-101', name: 'أحمد الخالد', displayNameAr: 'أحمد الخالد — كبير المحللين', email: 'khaled.analyst@ayzr.com', status: 'active', vipChannel: true, permissions: ['recommendations.publish', 'vip_messages', 'market_notes'], joinedAt: daysAgo(380), lastActivity: daysAgo(0, 3), successRate: 0.74, recommendationsCount: 214 },
    { id: 'an-102', name: 'سعود الغامدي', displayNameAr: 'سعود الغامدي — محلل Pro', email: 'saud.analyst@ayzr.com', status: 'active', vipChannel: false, permissions: ['recommendations.publish'], joinedAt: daysAgo(210), lastActivity: daysAgo(0, 8), successRate: 0.68, recommendationsCount: 96 },
    { id: 'an-103', name: 'نور الدين مراد', displayNameAr: 'نور الدين — محلل مساعد', email: 'nour.analyst@ayzr.com', status: 'suspended', vipChannel: false, permissions: [], joinedAt: daysAgo(120), lastActivity: daysAgo(14), successRate: 0.55, recommendationsCount: 31 },
  ];

  // ---------- التوصيات (مع سجل أحداث لكل توصية) ----------
  let recN = 400;
  const mkRec = (analystId, dir, entry, tp1, tp2, tp3, sl, status, agoDays, audience, events, result) => {
    d.recommendations.push({
      id: `rec-${++recN}`, analystId, symbol: 'XAU/USD', direction: dir, entry, tp1, tp2, tp3, sl,
      status, audience, createdAt: daysAgo(agoDays), closedAt: status !== 'active' ? daysAgo(Math.max(0, agoDays - 2)) : null,
      result: result || null, events: events.map(([text, ago]) => ({ text, at: daysAgo(ago) })),
    });
  };
  mkRec('an-101', 'BUY', 2648.5, 2662, 2675, 2690, 2638, 'active', 0, 'vip', [['created', 0], ['tp1_hit', 0.1], ['sl_moved_to_be', 0.12]], null);
  mkRec('an-102', 'SELL', 2655.0, 2640, 2632, 2620, 2664, 'active', 0.5, 'all', [['created', 0.5]], null);
  mkRec('an-101', 'BUY', 2621.0, 2635, 2648, 2660, 2612, 'completed', 4, 'all', [['created', 4], ['tp1_hit', 3.5], ['tp2_hit', 3.1], ['tp3_hit', 2.2], ['closed', 2]], 'achieved_tp3');
  mkRec('an-102', 'BUY', 2608.0, 2618, 2626, null, 2598, 'completed', 7, 'pro', [['created', 7], ['tp1_hit', 6.4], ['manual_close', 5.8]], 'manual_close_profit');
  mkRec('an-101', 'SELL', 2664.0, 2650, 2642, 2634, 2672, 'closed_sl', 9, 'vip', [['created', 9], ['sl_hit', 8.9]], 'stopped_out');
  mkRec('an-103', 'BUY', 2595.0, 2605, 2612, 2620, 2588, 'manual_closed', 14, 'all', [['created', 14], ['manual_close', 13]], 'manual_close_breakeven');
  mkRec('an-101', 'BUY', 2578.0, 2590, 2601, 2612, 2568, 'completed', 20, 'vip', [['created', 20], ['tp1_hit', 19], ['tp2_hit', 18.4], ['closed', 17]], 'achieved_tp2');
  mkRec('an-102', 'SELL', 2702.0, 2688, 2680, 2670, 2710, 'completed', 25, 'pro', [['created', 25], ['tp1_hit', 24.2], ['closed', 23]], 'achieved_tp1');

  // ---------- MCP ----------
  d.mcp = {
    limits: { defaultDaily: 1000, defaultMonthly: 20000 },
    clients: [
      { id: 'mc-1', name: 'AYZR User App (iOS)', ownerId: 'u-1001', ownerName: 'أحمد المصري', status: 'connected', connectedAt: daysAgo(0, 1), lastSeen: daysAgo(0, 0.5), capabilities: ['market.prices', 'recommendations.read'], scope: 'read' },
      { id: 'mc-2', name: 'AYZR User App (Android)', ownerId: 'u-1002', ownerName: 'ليلى حسن', status: 'connected', connectedAt: daysAgo(1), lastSeen: daysAgo(0, 2), capabilities: ['market.prices', 'recommendations.read'], scope: 'read' },
      { id: 'mc-3', name: 'AYZR Analyst App', ownerId: 'an-101', ownerName: 'أحمد الخالد', status: 'connected', connectedAt: daysAgo(0, 4), lastSeen: daysAgo(0, 0.2), capabilities: ['recommendations.publish', 'market.prices'], scope: 'write' },
      { id: 'mc-4', name: 'claude-desktop — مراجعة داخلية', ownerId: 'owner-root', ownerName: 'مالك AYZR', status: 'revoked', connectedAt: daysAgo(30), lastSeen: daysAgo(21), capabilities: ['market.prices'], scope: 'read' },
    ],
    tokens: [
      { id: 'mt-1', name: 'production-user-app', prefix: 'ayzr_sk_a1b2', hash: cryptoRandomHex(64), scope: 'read', status: 'active', createdAt: daysAgo(120), expiresAt: daysAhead(60), lastUsedAt: daysAgo(0, 1), dailyLimit: 5000, monthlyLimit: 100000, usageToday: 1841, usageMonth: 24312, createdBy: 'مالك AYZR' },
      { id: 'mt-2', name: 'analyst-app-write', prefix: 'ayzr_sk_c3d4', hash: cryptoRandomHex(64), scope: 'write', status: 'active', createdAt: daysAgo(90), expiresAt: daysAhead(30), lastUsedAt: daysAgo(0, 0.3), dailyLimit: 2000, monthlyLimit: 40000, usageToday: 602, usageMonth: 9880, createdBy: 'مالك AYZR' },
      { id: 'mt-3', name: 'ci-test-token', prefix: 'ayzr_sk_e5f6', hash: cryptoRandomHex(64), scope: 'read', status: 'revoked', createdAt: daysAgo(200), expiresAt: daysAhead(-10), lastUsedAt: daysAgo(11), dailyLimit: 100, monthlyLimit: 1000, usageToday: 0, usageMonth: 412, createdBy: 'منى المديرة' },
    ],
    logs: Array.from({ length: 40 }, (_, i) => ({
      id: `ml-${i + 1}`, at: daysAgo(0, i * 0.4), clientId: ['mc-1', 'mc-2', 'mc-3'][i % 3], tool: ['market.get_price', 'recommendations.list', 'market.get_candles', 'recommendations.get'][i % 4],
      latencyMs: 40 + (i * 37) % 180, ok: i % 17 !== 12, error: i % 17 === 12 ? 'tool_timeout' : null,
    })),
  };

  // ---------- Market Data ----------
  d.market = {
    feeds: [
      { id: 'XAU_SPOT', name: 'XAU/USD Spot', status: 'live', lastUpdate: iso(Date.now() - 42000), freshnessSec: 42, latencyMs: 120, source: 'primary' },
      { id: 'XAU_1M', name: 'XAU/USD M1 Candles', status: 'live', lastUpdate: iso(Date.now() - 60000), freshnessSec: 60, latencyMs: 145, source: 'primary' },
      { id: 'XAU_NEWS', name: 'Gold News Feed', status: 'live', lastUpdate: iso(Date.now() - 900000), freshnessSec: 900, latencyMs: 210, source: 'secondary' },
    ],
    indicators: [
      { name: 'EMA(20/50/200)', status: 'ok', lastCalc: iso(Date.now() - 62000) },
      { name: 'RSI(14)', status: 'ok', lastCalc: iso(Date.now() - 62000) },
      { name: 'MACD(12,26,9)', status: 'ok', lastCalc: iso(Date.now() - 62000) },
      { name: 'ATR(14)', status: 'ok', lastCalc: iso(Date.now() - 90000) },
    ],
    timeframes: ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'].map(tf => ({ tf, lastCandle: iso(Date.now() - (tf === 'D1' ? 3600000 : 60000)), syncStatus: 'ok', driftSec: tf === 'D1' ? 3600 : 60 })),
    news: [
      { id: 'nw-1', title: 'الذهب يستقر قرب قممه مع ترقب بيانات التضخم', source: 'سوق', at: daysAgo(0, 2) },
      { id: 'nw-2', title: 'الطلب على الذهب الآمن يرتفع وسط تقلبات الأسواق', source: 'سوق', at: daysAgo(1, 3) },
      { id: 'nw-3', title: 'البنوك المركزية تستمر في تعزيز احتياطيات الذهب', source: 'سوق', at: daysAgo(2) },
    ],
    calendar: [
      { id: 'ev-1', title: 'قرار الفائدة الفيدرالي', at: daysAhead(2), impact: 'high', currency: 'USD' },
      { id: 'ev-2', title: 'بيانات التضخم CPI', at: daysAhead(5), impact: 'high', currency: 'USD' },
      { id: 'ev-3', title: 'طلبات إعانة البطالة', at: daysAhead(1), impact: 'medium', currency: 'USD' },
    ],
    syncHistory: Array.from({ length: 12 }, (_, i) => ({ id: `sy-${i + 1}`, at: iso(Date.now() - (i + 1) * 3600000), timeframes: ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'], status: i === 3 ? 'partial' : 'ok', candlesSynced: i === 3 ? 1402 : 1560, durationMs: 800 + i * 40 })),
    errors: [
      { id: 'er-1', at: iso(Date.now() - 5 * 3600000), severity: 'warning', component: 'candle_sync', message: 'انقطاع مؤقت لمصدر M1 (استرجاع تلقائي خلال 40 ثانية)' },
      { id: 'er-2', at: daysAgo(2), severity: 'info', component: 'news_feed', message: 'تعذر جلب خبر واحد — أُعيدت المحاولة بنجاح' },
    ],
  };

  // ---------- الإشعارات ----------
  d.notifications = {
    templates: [
      { id: 'nt-1', key: 'welcome', titleAr: 'مرحباً بك في AYZR', bodyAr: 'أهلاً {name}! حسابك جاهز الآن، ابدأ بمتابعة توصيات الذهب.', channel: 'push', languages: ['ar', 'en'], updatedAt: daysAgo(300), updatedBy: 'مالك AYZR' },
      { id: 'nt-2', key: 'payment_confirmed', titleAr: 'تم تأكيد الدفع', bodyAr: 'تم تأكيد دفعتك ({amount} {currency}). شكراً لك.', channel: 'push', languages: ['ar', 'en'], updatedAt: daysAgo(200), updatedBy: 'مالك AYZR' },
      { id: 'nt-3', key: 'subscription_activated', titleAr: 'تم تفعيل اشتراكك', bodyAr: 'اشتراك {plan} مفعّل حتى {expiry}.', channel: 'push', languages: ['ar', 'en'], updatedAt: daysAgo(200), updatedBy: 'مالك AYZR' },
      { id: 'nt-4', key: 'subscription_expiring', titleAr: 'اشتراكك يقترب من الانتهاء', bodyAr: 'ينتهي اشتراك {plan} خلال {days} يوماً. جدّد الآن للاستمرار دون انقطاع.', channel: 'push', languages: ['ar'], updatedAt: daysAgo(150), updatedBy: 'منى المديرة' },
      { id: 'nt-5', key: 'vip_message', titleAr: 'رسالة من المحلل', bodyAr: '{analyst}: {message}', channel: 'push', languages: ['ar'], updatedAt: daysAgo(90), updatedBy: 'ريم المحللين' },
    ],
    campaigns: [
      { id: 'cmp-1', titleAr: 'إعلان تحديث v1.4.2 لتطبيق AYZR User', audience: 'all', recipientsEstimate: 24, sentCount: 24, failedCount: 1, status: 'sent', createdAt: daysAgo(6), sentAt: daysAgo(6, -1), templateId: null, createdBy: 'منى المديرة' },
      { id: 'cmp-2', titleAr: 'تنبيه تجديد اشتراكات PRO المنتهية قريباً', audience: 'pro_expiring_7d', recipientsEstimate: 4, sentCount: 4, failedCount: 0, status: 'sent', createdAt: daysAgo(2), sentAt: daysAgo(2, -0.5), templateId: 'nt-4', createdBy: 'خالد التشغيل' },
    ],
    deliveries: Array.from({ length: 18 }, (_, i) => ({ id: `dl-${i + 1}`, at: daysAgo(i % 7, i % 10), userId: `u-${1001 + (i * 5) % 24}`, campaignId: i % 2 ? 'cmp-1' : 'cmp-2', channel: 'push', status: i === 3 ? 'failed' : 'delivered', error: i === 3 ? 'device_token_expired' : null })),
    inbox: [
      { id: 'in-1', titleAr: 'طلب تفعيل يدوي بانتظار المراجعة', bodyAr: 'المستخدم ليلى حسن — VIP Gold (تفعيل يدوي)', at: daysAgo(0, 6), read: false, kind: 'subscription' },
      { id: 'in-2', titleAr: 'تعبئة معلقة تحتاج تحقق', bodyAr: 'المعاملة tx بعملة USDT بقيمة 45 — بانتظار تأكيد الشبكة', at: daysAgo(0, 2), read: false, kind: 'finance' },
      { id: 'in-3', titleAr: 'تقرير أسبوعي جاهز', bodyAr: 'تقرير الدعم والمالية الأسبوعي متاح الآن في Executive Analytics', at: daysAgo(1), read: true, kind: 'report' },
    ],
  };

  // ---------- المحتوى (CMS) ----------
  d.content = {
    pages: [
      { id: 'pg-home-hero', key: 'home.hero', titleAr: 'الصفحة الرئيسية — القسم الرئيسي', status: 'published', updatedAt: daysAgo(30), updatedBy: 'سلمى المحتوى', contentAr: { headline: 'منصة AYZR — توصيات الذهب الاحترافية', subheadline: 'تحليل دقيق، توصيات فورية، وتجربة متكاملة لمتداولي الذهب', ctaText: 'حمّل التطبيق الآن' } },
      { id: 'pg-home-features', key: 'home.features', titleAr: 'الصفحة الرئيسية — المزايا', status: 'published', updatedAt: daysAgo(28), updatedBy: 'سلمى المحتوى', contentAr: { items: ['توصيات لحظية XAU/USD', 'متابعة أهداف ووقف خسارة ذكية', 'رسائل VIP مباشرة', 'أكاديمية تعليمية شاملة'] } },
      { id: 'pg-about', key: 'about', titleAr: 'من نحن', status: 'published', updatedAt: daysAgo(60), updatedBy: 'سلمى المحتوى', contentAr: { body: 'AYZR منصة متخصصة في تحليل وتوصيات سوق الذهب، تجمع فريق تحليل محترف مع تطبيقات حديثة.' } },
      { id: 'pg-contact', key: 'contact', titleAr: 'تواصل معنا', status: 'published', updatedAt: daysAgo(60), updatedBy: 'سلمى المحتوى', contentAr: { email: 'support@ayzr.com', hours: 'الدعم متاح 24/7 عبر التطبيق' } },
    ],
    articles: [
      { id: 'ar-1', titleAr: 'أساسيات تحليل الذهب: الدعم والمقاومة', status: 'published', author: 'أحمد الخالد', publishedAt: daysAgo(45), views: 1204, summaryAr: 'كيف تحدد مستويات الدعم والمقاومة في XAU/USD خطوة بخطوة.' },
      { id: 'ar-2', titleAr: 'إدارة رأس المال في تداول الذهب', status: 'published', author: 'سعود الغامدي', publishedAt: daysAgo(20), views: 831, summaryAr: 'قواعد حجم الصفقة والمخاطرة لكل متداول.' },
      { id: 'ar-3', titleAr: 'قراءة التقويم الاقتصادي وتأثيره على الذهب', status: 'draft', author: 'أحمد الخالد', publishedAt: null, views: 0, summaryAr: 'أهم البيانات الاقتصادية المحركة لسعر الذهب.' },
    ],
    news: [
      { id: 'gn-1', titleAr: 'الذهب يصل مستويات جديدة وسط ضعف الدولار', status: 'published', at: daysAgo(1), bodyAr: 'واصل الذهب صعوده مدعوماً بمخاوف اقتصادية عالمية.' },
      { id: 'gn-2', titleAr: 'تقلبات متوقعة مع قرار الفائدة القادم', status: 'published', at: daysAgo(3), bodyAr: 'يتوقع المحللون تقلبات مرتفعة حول قرار الفيدرالي.' },
    ],
    faq: [
      { id: 'fq-1', qAr: 'كيف أشترك في PRO أو VIP Gold؟', aAr: 'من داخل التطبيق: اختر الباقة ثم أكمل الدفع بالعملات الرقمية المدعومة.', status: 'published' },
      { id: 'fq-2', qAr: 'ما مدة تفعيل الاشتراك بعد الدفع؟', aAr: 'عادة خلال دقائق بعد تأكيد الشبكة؛ إن تأخر أكثر من ساعة تواصل مع الدعم.', status: 'published' },
      { id: 'fq-3', qAr: 'هل يمكن استرجاع الاشتراك؟', aAr: 'حسب سياسة الاسترجاع المعتمدة في صفحة السياسات القانونية.', status: 'published' },
      { id: 'fq-4', qAr: 'كيف أستلم توصيات VIP؟', aAr: 'توصيات VIP تصل مباشرة عبر قناة المحلل داخل التطبيق لمشتركي VIP Gold.', status: 'published' },
    ],
    changelog: [
      { id: 'cl-1', version: 'AYZR User v1.4.2', at: daysAgo(6), notesAr: 'تحسين سرعة التوصيات، إصلاح مشكلة الإشعارات على Android 15، دعم العربية محسّن.' },
      { id: 'cl-2', version: 'AYZR Analyst v1.1.0', at: daysAgo(15), notesAr: 'نشر التوصيات بأهداف متعددة، سجل أحداث لكل توصية.' },
      { id: 'cl-3', version: 'AYZR Support v1.0.0', at: daysAgo(30), notesAr: 'الإطلاق الأول لتطبيق فريق الدعم.' },
    ],
    downloads: [
      { id: 'dl-user', product: 'AYZR User', platform: 'Android', url: 'https://ayzr.com/download/user/android', status: 'published', updatedAt: daysAgo(6), updatedBy: 'سلمى المحتوى' },
      { id: 'dl-user-ios', product: 'AYZR User', platform: 'iOS', url: 'https://apps.apple.com/ayzr-user', status: 'published', updatedAt: daysAgo(6), updatedBy: 'سلمى المحتوى' },
      { id: 'dl-analyst', product: 'AYZR Analyst', platform: 'Android', url: 'https://ayzr.com/download/analyst/android', status: 'published', updatedAt: daysAgo(15), updatedBy: 'سلمى المحتوى' },
    ],
    seo: { titleAr: 'AYZR — توصيات وتحليل الذهب', descriptionAr: 'منصة AYZR: توصيات لحظية لسوق الذهب، تحليل احترافي، وتطبيقات متكاملة.', keywords: ['ذهب', 'توصيات', 'XAUUSD', 'تحليل', 'تداول'], ogImage: '/assets/og-cover.jpg', updatedAt: daysAgo(30), updatedBy: 'سلمى المحتوى' },
    legal: [
      { id: 'lg-1', key: 'privacy', titleAr: 'سياسة الخصوصية', status: 'published', updatedAt: daysAgo(100) },
      { id: 'lg-2', key: 'terms', titleAr: 'شروط الاستخدام', status: 'published', updatedAt: daysAgo(100) },
      { id: 'lg-3', key: 'refund', titleAr: 'سياسة الاسترجاع', status: 'published', updatedAt: daysAgo(90) },
    ],
  };

  // ---------- التطبيقات والإصدارات وFeature Flags ----------
  d.apps = {
    products: [
      { id: 'ayzr-user', nameAr: 'AYZR User', latestVersion: '1.4.2', releasedAt: daysAgo(6), publishStatus: 'published', minSupportedVersion: '1.2.0', serviceStatus: 'operational', stores: { android: 'Google Play', ios: 'App Store' } },
      { id: 'ayzr-analyst', nameAr: 'AYZR Analyst', latestVersion: '1.1.0', releasedAt: daysAgo(15), publishStatus: 'published', minSupportedVersion: '1.0.0', serviceStatus: 'operational', stores: { android: 'Google Play' } },
      { id: 'ayzr-support', nameAr: 'AYZR Support', latestVersion: '1.0.0', releasedAt: daysAgo(30), publishStatus: 'published', minSupportedVersion: '1.0.0', serviceStatus: 'operational', stores: { android: 'Google Play', ios: 'TestFlight' } },
      { id: 'ayzr-website', nameAr: 'AYZR FX Website', latestVersion: '2.3.0', releasedAt: daysAgo(30), publishStatus: 'published', minSupportedVersion: null, serviceStatus: 'operational', stores: {} },
    ],
    versions: [
      { id: 'v-9', productId: 'ayzr-user', version: '1.4.2', releasedAt: daysAgo(6), status: 'live', notesAr: 'تحسين سرعة التوصيات وإصلاح الإشعارات.' },
      { id: 'v-8', productId: 'ayzr-user', version: '1.4.1', releasedAt: daysAgo(40), status: 'archived', notesAr: 'إصلاحات استقرار.' },
      { id: 'v-7', productId: 'ayzr-analyst', version: '1.1.0', releasedAt: daysAgo(15), status: 'live', notesAr: 'أهداف متعددة وسجل أحداث التوصيات.' },
      { id: 'v-6', productId: 'ayzr-support', version: '1.0.0', releasedAt: daysAgo(30), status: 'live', notesAr: 'الإطلاق الأول.' },
    ],
    flags: [
      { id: 'ff-1', key: 'mcp_analytics_v1', titleAr: 'تحليلات MCP في تطبيق المالك', enabled: true, rollout: 'owner_only', updatedAt: daysAgo(10), updatedBy: 'مالك AYZR' },
      { id: 'ff-2', key: 'web_push_notifications', titleAr: 'إشعارات المتصفح (Website Push)', enabled: false, rollout: 'off', updatedAt: daysAgo(12), updatedBy: 'منى المديرة' },
      { id: 'ff-3', key: 'ai_insights_beta', titleAr: 'رؤى الذكاء الاصطناعي (تجريبي)', enabled: false, rollout: 'vip_only', updatedAt: daysAgo(20), updatedBy: 'مالك AYZR' },
      { id: 'ff-4', key: 'annual_renewal_discount', titleAr: 'خصم التجديد السنوي', enabled: true, rollout: 'all', updatedAt: daysAgo(5), updatedBy: 'خالد التشغيل' },
    ],
    configs: [
      { id: 'ac-1', productId: 'ayzr-user', key: 'min_version_enforced', value: 'true', updatedAt: daysAgo(6), updatedBy: 'مالك AYZR' },
      { id: 'ac-2', productId: 'ayzr-user', key: 'support_api_base', value: 'https://api.ayzr.com', updatedAt: daysAgo(60), updatedBy: 'مالك AYZR' },
      { id: 'ac-3', productId: 'ayzr-analyst', key: 'rec_publish_rate_limit_per_hour', value: '20', updatedAt: daysAgo(15), updatedBy: 'مالك AYZR' },
    ],
  };

  // ---------- مزودو الدفع (معمارية Modular — العملات الرقمية فقط عند الإطلاق) ----------
  d.providers = [
    { id: 'prov-crypto-trc20', kind: 'crypto', nameAr: 'USDT — شبكة TRC20', enabled: true, currencies: ['USDT'], networks: ['TRC20'], configured: true, defaultProvider: true, updatedAt: daysAgo(200), updatedBy: 'مالك AYZR', connectionTest: { at: daysAgo(1), result: 'ok' } },
    { id: 'prov-crypto-bep20', kind: 'crypto', nameAr: 'USDT — شبكة BEP20', enabled: true, currencies: ['USDT'], networks: ['BEP20'], configured: true, defaultProvider: false, updatedAt: daysAgo(200), updatedBy: 'مالك AYZR', connectionTest: { at: daysAgo(1), result: 'ok' } },
    { id: 'prov-crypto-erc20', kind: 'crypto', nameAr: 'ETH — شبكة ERC20', enabled: true, currencies: ['ETH'], networks: ['ERC20'], configured: true, defaultProvider: false, updatedAt: daysAgo(200), updatedBy: 'مالك AYZR', connectionTest: { at: daysAgo(1), result: 'ok' } },
    { id: 'prov-crypto-btc', kind: 'crypto', nameAr: 'Bitcoin — شبكة BTC', enabled: true, currencies: ['BTC'], networks: ['BTC'], configured: true, defaultProvider: false, updatedAt: daysAgo(200), updatedBy: 'مالك AYZR', connectionTest: { at: daysAgo(1), result: 'ok' } },
    { id: 'prov-cards', kind: 'card', nameAr: 'بطاقات الدفع (قادم — غير مفعّل)', enabled: false, currencies: [], networks: [], configured: false, defaultProvider: false, updatedAt: daysAgo(60), updatedBy: 'مالك AYZR', connectionTest: null },
    { id: 'prov-paypal', kind: 'wallet', nameAr: 'PayPal (قادم — غير مفعّل)', enabled: false, currencies: [], networks: [], configured: false, defaultProvider: false, updatedAt: daysAgo(60), updatedBy: 'مالك AYZR', connectionTest: null },
    { id: 'prov-applepay', kind: 'wallet', nameAr: 'Apple Pay (قادم — غير مفعّل)', enabled: false, currencies: [], networks: [], configured: false, defaultProvider: false, updatedAt: daysAgo(60), updatedBy: 'مالك AYZR', connectionTest: null },
    { id: 'prov-googlepay', kind: 'wallet', nameAr: 'Google Pay (قادم — غير مفعّل)', enabled: false, currencies: [], networks: [], configured: false, defaultProvider: false, updatedAt: daysAgo(60), updatedBy: 'مالك AYZR', connectionTest: null },
  ];

  // ---------- الإعدادات ----------
  const st = (k, value, descriptionAr, category) => ({ [k]: { value, descriptionAr, category, updatedAt: daysAgo(30), updatedBy: 'مالك AYZR', history: [] } });
  d.settings = {
    ...st('platform.name', 'AYZR', 'اسم المنصة كما يظهر في الواجهات', 'general'),
    ...st('platform.default_language', 'ar', 'اللغة الافتراضية (ar أساس — en جاهز للبنية)', 'regional'),
    ...st('platform.timezone', 'Asia/Riyadh', 'المنطقة الزمنية المرجعية للتقارير', 'regional'),
    ...st('platform.base_currency_display', 'USDT', 'عملة العرض الأساسية للأسعار', 'finance'),
    ...st('finance.accepted_currencies', ['USDT', 'BTC', 'ETH'], 'العملات المقبولة في الدفع والتعبئة', 'finance'),
    ...st('finance.crypto_only_at_launch', true, 'قرار الإطلاق: العملات الرقمية فقط (المعمارية جاهزة لمزودين مستقبليين)', 'finance'),
    ...st('subscriptions.tiers', ['FREE', 'PRO', 'VIP GOLD'], 'مستويات الاشتراك الثلاثة المعتمدة (لا مستوى Plus)', 'subscriptions'),
    ...st('registration.open', true, 'التسجيل الجديد مفتوح في AYZR User', 'platform_policies'),
    ...st('registration.require_email_verification', true, 'إلزام تأكيد البريد قبل التفعيل الكامل', 'platform_policies'),
    ...st('security.mfa_required_owner', true, 'MFA إلزامي لحساب المالك (غير قابل للتعطيل)', 'security'),
    ...st('security.double_approval_threshold_usdt', 500, 'العمليات المالية فوق هذا الحد تتطلب موافقة مزدوجة', 'security'),
    ...st('security.session_idle_minutes', 30, 'مهلة خمول الجلسة الإدارية', 'security'),
    ...st('ops.maintenance_mode', false, 'وضع الصيانة العام للمنظومة', 'ops'),
    ...st('ops.maintenance_products', [], 'المنتجات المشمولة بوضع الصيانة إن كان مفروضاً على منتج بعينه', 'ops'),
    ...st('integrations.support_api_url', '', 'عنوان الـBackend الموحد الحالي (يُضبط عند النشر)', 'integrations'),
    ...st('backups.schedule', 'daily-02:00', 'جدولة النسخ الاحتياطي', 'ops'),
    ...st('backups.retention_days', 30, 'مدة الاحتفاظ بالنسخ (يوم)', 'ops'),
  };

  // ---------- نشاط المنظومة ----------
  d.activity = [
    { id: 'ac-1', kind: 'new_user', text: 'مستخدم جديد: غادة السبيعي (AYZ-70024)', at: daysAgo(0, 1), operatorName: null, userId: 'u-1024' },
    { id: 'ac-2', kind: 'recharge_logged', text: 'تعبئة USDT بقيمة 45 بانتظار التأكيد (شبكة TRC20)', at: daysAgo(0, 2), operatorName: null, userId: 'u-1003' },
    { id: 'ac-3', kind: 'recommendation_published', text: 'توصية BUY جديدة XAU/USD من أحمد الخالد (VIP)', at: daysAgo(0, 3), operatorName: 'أحمد الخالد', userId: null },
    { id: 'ac-4', kind: 'new_message', text: 'رسالة جديدة على التذكرة tk-5001', at: daysAgo(0, 9), operatorName: null, userId: 'u-1001' },
    { id: 'ac-5', kind: 'subscription_activated', text: 'تفعيل VIP Gold للمستخدم ليلى حسن', at: daysAgo(1, 5), operatorName: 'خالد التشغيل', userId: 'u-1002' },
    { id: 'ac-6', kind: 'security_event', text: 'تسجيل دخول إداري من جهاز جديد — تم التحقق بنجاح', at: daysAgo(1, 8), operatorName: 'منى المديرة', userId: null },
    { id: 'ac-7', kind: 'service_status', text: 'مصدر M1 Candle استعاد الاتصال بعد انقطاع 40 ثانية', at: daysAgo(0, 5), operatorName: null, userId: null },
    { id: 'ac-8', kind: 'mcp_event', text: 'عميل جديد متصل: AYZR User App (iOS)', at: daysAgo(0, 1.5), operatorName: null, userId: 'u-1001' },
  ];

  // ---------- سجل دخول إداري + نسخ احتياطية + أعطال ----------
  d.loginHistory = [
    { id: 'lh-1', at: daysAgo(0, 2), email: 'owner@ayzr.com', name: 'مالك AYZR', result: 'success', ip: '10.4.1.9', device: 'MacBook Pro / Chrome 131', mfa: true },
    { id: 'lh-2', at: daysAgo(0, 4), email: 'manager@ayzr.com', name: 'منى المديرة', result: 'success', ip: '10.4.2.51', device: 'Windows 11 / Edge', mfa: true },
    { id: 'lh-3', at: daysAgo(1, 3), email: 'agent@ayzr.com', name: 'سارة الدعم', result: 'success', ip: '10.4.2.51', device: 'Pixel 8 / Android 15', mfa: true },
    { id: 'lh-4', at: daysAgo(1, 6), email: 'owner@ayzr.com', name: 'مالك AYZR', result: 'failed', ip: '10.4.1.9', device: 'MacBook Pro', mfa: false, error: 'wrong_password' },
    { id: 'lh-5', at: daysAgo(2, 1), email: 'finance@ayzr.com', name: 'نورة المالية', result: 'success', ip: '10.4.3.22', device: 'iPad / Safari', mfa: true },
  ];
  d.backups = [
    { id: 'bk-1', at: iso(Date.now() - 7 * 3600000), status: 'success', sizeBytes: 48.2 * 1024 * 1024, destination: 'railway-volume (eu-central)', durationSec: 96, restoreTested: false },
    { id: 'bk-2', at: iso(Date.now() - 31 * 3600000), status: 'success', sizeBytes: 47.8 * 1024 * 1024, destination: 'railway-volume (eu-central)', durationSec: 101, restoreTested: true },
    { id: 'bk-3', at: iso(Date.now() - 55 * 3600000), status: 'failed', sizeBytes: null, destination: 'railway-volume (eu-central)', durationSec: null, restoreTested: false, error: 'network_timeout — أعيدت المحاولة بنجاح في الدورة التالية' },
  ];
  d.incidents = [
    { id: 'inc-1', titleAr: 'انقطاع مؤقت لمصدر أسعار M1', severity: 'warning', at: iso(Date.now() - 5 * 3600000), resolvedAt: iso(Date.now() - 5 * 3600000 + 40000), status: 'resolved', notesAr: 'انقطاع 40 ثانية مع استرجاع تلقائي — لا تأثير على المستخدمين.' },
    { id: 'inc-2', titleAr: 'فشل نسخة احتياطية مرة واحدة', severity: 'info', at: iso(Date.now() - 55 * 3600000), resolvedAt: iso(Date.now() - 49 * 3600000), status: 'resolved', notesAr: 'انتهت مهلة الشبكة؛ نجحت النسخة التالية.' },
  ];

  const store2 = new Store(cfg.STORE_PATH);
  store2.data = d;
  store2.saveNow();

  // ---------- تهيئة سلسلة القيود المالية من المعاملات المكتملة ----------
  const ledger = new Ledger(cfg.LEDGER_LOG_PATH);
  for (const t of [...d.transactions].sort((a, b) => (a.confirmedAt || a.createdAt).localeCompare(b.confirmedAt || b.createdAt))) {
    if (t.status !== 'completed') continue;
    ledger.append({
      at: t.confirmedAt || t.createdAt, type: t.type === 'payment' ? 'payment_confirmed' : 'recharge_confirmed',
      direction: 'in', currency: t.currency, amount: t.amount, refTransactionId: t.id, subscriptionId: t.subscriptionId,
      actorName: 'النظام (تأكيد شبكة الدفع)', reason: `قيد تلقائي عند تأكيد ${t.type === 'payment' ? 'الدفع' : 'التعبئة'} ${t.id}`,
    });
  }

  // ---------- تهيئة سجل التدقيق ----------
  const audit = new AuditLog(cfg.AUDIT_LOG_PATH);
  audit.append({ action: 'system.seed', actorName: 'system', targetType: 'system', targetId: 'store', reason: 'بذر البيانات المرجعية الأول + قيود مالية أولية من المعاملات المكتملة', result: 'success' });
  audit.append({ action: 'plans.pricing_set', actorName: 'مالك AYZR', actorIsOwner: true, targetType: 'plan', targetId: 'pro', reason: 'اعتماد أسعار الإطلاق: PRO 19 USDT / VIP GOLD 49 USDT شهرياً', result: 'success', after: { pro: 19, vip: 49, currency: 'USDT' } });
  audit.append({ action: 'provider.enabled', actorName: 'مالك AYZR', actorIsOwner: true, targetType: 'provider', targetId: 'prov-crypto-trc20', reason: 'قرار الإطلاق: العملات الرقمية فقط', result: 'success', after: { enabled: true } });

  console.log('✅ تم بذر البيانات المرجعية:', cfg.STORE_PATH);
  console.log('✅ سجل القيود المالية:', ledger.verify().entries, 'قيداً — السلسلة', ledger.verify().valid ? 'سليمة' : 'تالفة!');
  console.log('✅ سجل التدقيق:', audit.verify().entries, 'قيداً — السلسلة', audit.verify().valid ? 'سليمة' : 'تالفة!');
  console.log('\n— حساب المالك (ROOT) —');
  console.log('  البريد: owner@ayzr.com');
  console.log('  كلمة المرور: Ayzr@Owner#2026  (غيّرها فوراً عند أول تشغيل حقيقي)');
  console.log('  سر TOTP (أضفه لتطبيق المصادقة):');
  console.log('  ' + security.otpauthUri('owner@ayzr.com', ownerSecret, 'AYZR Command Center'));
  console.log('\n— فريق مرجعي بنفس كلمة المرور Ayzr@2026 + MFA لكل حساب —');
  console.log('  manager@ayzr.com (Super Admin) | finance@ayzr.com | agent@ayzr.com | subscriptions@ayzr.com | techops@ayzr.com | auditor@ayzr.com');
  for (const s of d.staff) console.log(`  ${s.email}: TOTP ${s.mfaSecret}`);
}

function cryptoRandomHex(n) { return require('crypto').randomBytes(Math.ceil(n / 2)).toString('hex').slice(0, n); }

main();
