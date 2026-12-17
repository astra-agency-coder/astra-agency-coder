'use strict';
/**
 * بذر مرجعي — مرة واحدة عند أول تشغيل (SEED_ON_BOOT أو npm run seed).
 * ⚠️ بيانات مرجعية للاختبار والتشغيل المحلي بنفس عقد منظومة AYZR — للإنتاج: اربط قاعدة الإنتاج
 *    ولا تعتمد على هذه البيانات (KNOWN_ISSUES_AR.md). لا توجد أي أسرار إنتاج هنا.
 */
'use strict';

const fs = require('fs');
const cfg = require('./config');
const { Store, EMPTY } = require('./core/store');
const cryptoCore = require('./core/crypto');
const { AuditLog } = require('./core/audit');
const { Ledger } = require('./core/ledger');

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString();
const daysAgo = (n, h = 0) => iso(Date.now() - n * DAY - h * 3600000);

function mkAccount(store, { username, displayName, email, password, role, staffLevel = null }) {
  const { salt, hash } = cryptoCore.hashPassword(password);
  const rec = {
    id: store.nextId(role === 'owner' ? 'owner' : role === 'analyst' ? 'an' : 'emp', 3),
    username, displayName, recoveryEmail: email.toLowerCase(), role, staffLevel,
    status: 'active', passwordSalt: salt, passwordHash: hash,
    mfaSecret: cryptoCore.newTotpSecret(), // MFA إلزامي للموظفين والمحللين والمالك
    createdAt: daysAgo(300), lastLoginAt: daysAgo(1, 2),
  };
  store.data.accounts.push(rec);
  return rec;
}

function main() {
  const store = new Store(cfg.STORE_PATH);
  if (store.load() && store.data.meta.seededAt) { console.log('مبذور مسبقاً — لا إعادة بذر.'); return; }
  const d = EMPTY();
  d.meta.seededAt = nowIso0();
  store.data = d;

  // ---------- المالك والفريق والمحللون (هوية مركزية واحدة) ----------
  const owner = mkAccount(store, { username: 'ayzr_owner', displayName: 'مالك AYZR', email: 'owner@ayzr.com', password: 'Ayzr@Owner#2026', role: 'owner' });
  d.owner = { id: owner.id, username: owner.username };
  const staffDefs = [
    ['منى المديرة', 'manager@ayzr.com', 'manager'],
    ['نورة المالية', 'finance@ayzr.com', 'manager'],
    ['سارة الدعم', 'agent@ayzr.com', 'agent'],
    ['خالد التشغيل', 'operator@ayzr.com', 'operator'],
    ['فهد المراجع', 'auditor@ayzr.com', 'auditor'],
  ];
  for (const [name, email, level] of staffDefs) mkAccount(store, { username: email.split('@')[0], displayName: name, email, password: 'Ayzr@2026', role: 'staff', staffLevel: level });
  const analysts = [
    mkAccount(store, { username: 'ahmed_khaled', displayName: 'أحمد الخالد — كبير المحللين', email: 'khaled.analyst@ayzr.com', password: 'Analyst@2026', role: 'analyst' }),
    mkAccount(store, { username: 'saud_ghamdi', displayName: 'سعود الغامدي — محلل Pro', email: 'saud.analyst@ayzr.com', password: 'Analyst@2026', role: 'analyst' }),
  ];
  analysts[0].vipChannel = true;

  // ---------- الخطط ----------
  d.plans = [
    {
      id: 'free', nameAr: 'FREE', price: 0, currency: 'USDT', durationMonths: null, visible: true,
      descriptionAr: 'حساب مجاني دائم بأساسيات المنصة.',
      featuresAr: ['توصيات عامة محدودة', 'أسعار لحظية', 'دعم عبر التذاكر'],
      features: { ar: ['توصيات عامة محدودة', 'أسعار لحظية', 'دعم عبر التذاكر'], en: ['Limited public signals', 'Live prices', 'Ticket-based support'], tr: ['Sınırlı genel sinyaller', 'Canlı fiyatlar', 'Talep üzerinden destek'] },
      description: { ar: 'حساب مجاني دائم بأساسيات المنصة.', en: 'Permanent free account with platform basics.', tr: 'Platform temelleriyle kalıcı ücretsiz hesap.' },
      supportPriority: 'normal',
    },
    {
      id: 'pro', nameAr: 'PRO', price: 19, currency: 'USDT', durationMonths: 1, durationDays: 30, visible: true,
      descriptionAr: 'الاشتراك الشهري الاحترافي.',
      featuresAr: ['جميع توصيات XAU/USD', 'تحديثات فورية', 'دعم بأولوية مرتفعة'],
      features: { ar: ['جميع توصيات XAU/USD', 'تحديثات فورية', 'دعم بأولوية مرتفعة'], en: ['All XAU/USD signals', 'Instant updates', 'High-priority support'], tr: ['Tüm XAU/USD sinyalleri', 'Anlık güncellemeler', 'Yüksek öncelikli destek'] },
      description: { ar: 'الاشتراك الشهري الاحترافي.', en: 'Professional monthly subscription.', tr: 'Profesyonel aylık abonelik.' },
      supportPriority: 'high',
    },
    {
      id: 'vip', nameAr: 'VIP GOLD', price: 49, currency: 'USDT', durationMonths: 1, durationDays: 30, visible: true,
      descriptionAr: 'أعلى مستوى مع رسائل المحلل المباشرة.',
      featuresAr: ['كل مزايا PRO', 'رسائل VIP المباشرة', 'توصيات حصرية', 'أولوية قصوى'],
      features: { ar: ['كل مزايا PRO', 'رسائل VIP المباشرة', 'توصيات حصرية', 'أولوية قصوى'], en: ['Everything in PRO', 'Direct analyst VIP messages', 'Exclusive signals', 'Top priority'], tr: ['PRO’daki her şey', 'Analist VIP mesajları', 'Özel sinyaller', 'En yüksek öncelik'] },
      description: { ar: 'أعلى مستوى مع رسائل المحلل المباشرة.', en: 'Top tier with direct analyst messages.', tr: 'Doğrudan analist mesajlarıyla en üst seviye.' },
      supportPriority: 'highest',
    },
  ];

  // ---------- مستخدمون مرجعيون بحسابات AYZR ----------
  const names = [['ahmad_trader', 'أحمد المصري'], ['layla_trader', 'ليلى حسن'], ['yousef_t', 'يوسف العنزي'], ['mariam_t', 'مريم الشامي'], ['abdullah_r', 'عبدالله الروقي'], ['fatima_z', 'فاطمة الزهراني'], ['mohammed_o', 'محمد العتيبي'], ['nour_h', 'نور الهدى']];
  let pubN = 70000;
  names.forEach(([username, name], i) => {
    const tier = i === 1 ? 'vip' : (i % 3 === 0 ? 'pro' : 'free');
    const accountId = store.nextId('u', 4);
    const { salt, hash } = cryptoCore.hashPassword('Trader@2026');
    d.accounts.push({ id: accountId, username, displayName: name, recoveryEmail: `${username}@example.com`, role: 'trader', status: 'active', passwordSalt: salt, passwordHash: hash, phoneE164: '+9665000000' + i, country: 'السعودية', createdAt: daysAgo(120 - i * 9), lastLoginAt: daysAgo(i % 5) });
    d.users.push({ id: accountId, name, email: `${username}@example.com`, username, publicId: `AYZ-${++pubN}`, state: i === 2 ? 'suspended' : 'active', tier, expiry: tier === 'free' ? null : daysAhead(20 + i * 3), registeredAt: daysAgo(120 - i * 9), lastActivity: daysAgo(i % 4), openTickets: 0, language: 'ar', country: 'السعودية', notificationsEnabled: i % 4 !== 0, method: tier === 'free' ? null : 'paid', activatedBy: tier === 'free' ? null : 'النظام (دفع مؤكد)' });
    if (tier !== 'free') d.subscriptions.push({ id: store.nextId('sub', 3), userId: accountId, plan: tier, state: 'active', start: daysAgo(20), expiry: daysAhead(20 + i * 3), activationType: 'paid', activatedBy: 'النظام (دفع مؤكد)', paymentTxId: null, autoRenew: true, createdAt: daysAgo(20) });
  });

  // ---------- معاملات مرجعية (تغذي السجل المالي بسلسلة سليمة) ----------
  const networks = { USDT: ['TRC20', 'BEP20'], BTC: ['BTC'], ETH: ['ERC20'] };
  let txN = 3000;
  const traders = d.users.filter(u => u.tier !== 'free').concat(d.users.filter(u => u.tier === 'free').slice(0, 3));
  traders.forEach((u, i) => {
    const currency = i % 4 === 3 ? 'BTC' : 'USDT';
    const network = networks[currency][i % networks[currency].length];
    d.transactions.push({
      id: `tx-${++txN}`, userId: u.id, type: 'payment', currency, amount: currency === 'BTC' ? 0.0072 : 19, network,
      walletAddress: currency === 'BTC' ? 'bc1qexampleXXXXXXXXXXXXXXXXXXXXXXXX' : 'TQn9Y2khExampleXXXXXXXXXXXXXXXX',
      txid: `0x${cryptoRandomHex(40)}`, status: i % 9 === 6 ? 'failed' : 'completed', verification: i % 9 === 6 ? 'unverified' : 'verified',
      createdAt: daysAgo(3 + i * 4), confirmedAt: i % 9 === 6 ? null : daysAgo(3 + i * 4, -0.3), provider: 'crypto', subscriptionId: null,
      timeline: [{ text: 'created', at: daysAgo(3 + i * 4) }, { text: i % 9 === 6 ? 'failed' : 'completed', at: daysAgo(3 + i * 4, -0.3) }],
    });
    if (i % 3 === 0) d.transactions.push({
      id: `tx-${++txN}`, userId: u.id, type: 'recharge', currency: 'USDT', amount: 45, network: 'TRC20',
      walletAddress: 'TQn9Y2khExampleXXXXXXXXXXXXXXXX', txid: `0x${cryptoRandomHex(40)}`,
      status: i === 0 ? 'pending' : 'completed', verification: i === 0 ? 'unverified' : 'verified',
      createdAt: daysAgo(1 + i), confirmedAt: i === 0 ? null : daysAgo(1 + i, -0.2), provider: 'crypto', subscriptionId: null,
      timeline: [{ text: 'created', at: daysAgo(1 + i) }],
    });
  });

  // ---------- توصيات مرجعية بدورة حياة كاملة ----------
  let recN = 500;
  const tl = (kinds) => kinds.map(k => ({ kind: k, time: daysAgo(Math.random() * 2), label: null, detail: null }));
  const mkRec = (analyst, dir, entry, tp1, tp2, tp3, sl, status, agoDays, audience, events, resultPips) => {
    d.recommendations.push({
      id: `rec-${++recN}`, symbol: 'XAU/USD', direction: dir, status, createdAt: daysAgo(agoDays), updatedAt: daysAgo(Math.max(0, agoDays - 1)),
      watermark: cryptoRandomHex(2).toUpperCase(), entry, tp1, tp2, tp3, sl, securedAt: status === 'be_secured' || status === 'be_hit' ? entry : null,
      resultPips: resultPips || null, audience, audiencesRaw: [audience], analystId: analyst.id, analystName: analyst.displayName,
      note: 'مرجعية — تُدار من تطبيق المحلل أو اللوحة.', likes: 12 + recN % 40, registrations: 5 + recN % 25, likedBy: [], registeredBy: [],
      timeline: events,
    });
  };
  mkRec(analysts[0], 'BUY', 2648.5, 2662, 2675, 2690, 2638, 'active', 0, 'vip', [{ kind: 'created', time: daysAgo(0), label: null, detail: null }, { kind: 'tp1', time: daysAgo(0, -1), label: 'TP1', detail: '2662' }], null);
  mkRec(analysts[1], 'SELL', 2655, 2640, 2632, 2620, 2664, 'active', 0.5, 'all', tl(['created']), null);
  mkRec(analysts[0], 'BUY', 2621, 2635, 2648, 2660, 2612, 'tp3', 4, 'all', tl(['created', 'tp1', 'tp2', 'tp3']), 39);
  mkRec(analysts[0], 'BUY', 2608, 2618, 2626, null, 2598, 'closed', 7, 'pro', tl(['created', 'tp1', 'closed']), 10);
  mkRec(analysts[1], 'SELL', 2664, 2650, 2642, 2634, 2672, 'sl', 9, 'vip', tl(['created', 'sl']), -8);
  mkRec(analysts[0], 'BUY', 2595, 2605, 2612, 2620, 2588, 'be_secured', 2, 'all', tl(['created', 'be_secured']), null);

  // ---------- قناة المحلل + VIP ----------
  d.channelMessages.push({ id: 'cm-1', analystId: analysts[0].id, analystName: analysts[0].displayName, text: 'مرحباً بالجميع — سنبدأ تغطية جلسة نيويورك اليوم على الذهب.', audiences: ['all'], createdAt: daysAgo(0, 3) });

  // ---------- تذاكر مرجعية ----------
  d.tickets.push({ id: 'tk-7001', userId: d.users[0].id, subject: 'لم يتم تفعيل الباقة بعد الدفع', status: 'waiting_staff', priority: 'high', assigneeId: null, assigneeName: null, createdAt: daysAgo(1, 5), updatedAt: daysAgo(0, 2) });
  d.ticketMessages['tk-7001'] = [{ id: 'm-1', author: 'user', body: 'دفعت اشتراك Pro ولم ينشط بعد. TXID مرفق.', createdAt: daysAgo(1, 5), authorName: 'أحمد المصري' }];
  d.tickets.push({ id: 'tk-7002', userId: d.users[2].id, subject: 'استفسار عن خطة VIP Gold', status: 'new', priority: 'normal', assigneeId: null, assigneeName: null, createdAt: daysAgo(0, 4), updatedAt: daysAgo(0, 4) });
  d.ticketMessages['tk-7002'] = [{ id: 'm-2', author: 'user', body: 'ما الفرق بين VIP Gold والبرو؟', createdAt: daysAgo(0, 4), authorName: 'يوسف العنزي' }];
  d.templates = [
    { id: 't1', title: 'تأخر تفعيل الباقة', body: 'أهلاً بك، تم استلام طلبك ونعمل على التحقق من الدفع وإتمام التفعيل في أقرب وقت.' },
    { id: 't2', title: 'مشكلة الدفع', body: 'أهلاً بك، أرسل لنا رقم المعاملة (TXID) لتتبع الحالة بدقة.' },
    { id: 't3', title: 'مشكلة الإشعارات', body: 'أهلاً بك، تأكد من تفعيل إشعارات التطبيق من إعدادات جهازك.' },
  ];

  // ---------- إخلاء المسؤولية + قنوات الدعم + قوالب الإشعارات ----------
  d.disclaimerVersions.push({ version: cfg.DISCLAIMER_VERSION, active: true, textAr: 'تُعرض التوصيات والمعلومات الواردة في AYZR لأغراض معلوماتية وتعليمية، ولا تمثل ضماناً للربح أو توصية ملزمة بتنفيذ أي صفقة. تنطوي أسواق المال، ومنها الذهب، على مخاطر وقد تؤدي إلى خسارة رأس المال. يتحمل المستخدم مسؤولية قراراته واستثماراته وإدارة مخاطره، ولا تضمن AYZR تحقيق أي نتيجة مالية.', textEn: 'Recommendations and information in AYZR are for informational and educational purposes only and do not constitute a guarantee of profit or binding trading advice. Financial markets, including gold, involve risk of capital loss. Users are responsible for their own decisions and risk management. AYZR does not guarantee any financial outcome.', createdAt: nowIso0(), createdBy: 'owner' });
  d.supportChannels = { telegram: { enabled: true, username: 'ayzr_support' }, whatsapp: { enabled: true, phoneE164: '+966500000000' }, order: ['telegram', 'whatsapp'], helperTextAr: 'فريق الدعم متاح 24/7 — اختر وسيلة التواصل المناسبة لك.', updatedAt: daysAgo(30), updatedBy: 'owner' };
  d.notificationTemplates = [
    { id: 'nt-1', key: 'recommendation_new', titleAr: 'توصية {direction} جديدة — {symbol}', bodyAr: 'دخول {entry} • TP1 {tp1} • SL {sl}', channel: 'push', createdAt: nowIso0() },
    { id: 'nt-2', key: 'subscription_activated', titleAr: 'تم تفعيل اشتراكك', bodyAr: 'اشتراك {plan} مفعّل حتى {expiry}.', channel: 'push', createdAt: nowIso0() },
    { id: 'nt-3', key: 'support_reply', titleAr: 'رد جديد من الدعم', bodyAr: '{body}', channel: 'push', createdAt: nowIso0() },
  ];

  // ---------- البانرات (نظام الإعلانات) ----------
  d.banners = [
    { id: 'bn-1', name: 'join-us', title: 'انضم إلينا', subtitle: 'مجتمع AYZR للمتداولين', imageUrl: 'https://cdn.ayzr.example/banners/join.png', ctaLabel: 'انضم الآن', ctaRoute: 'https://ayzr.app/join', ctaKind: 'custom_https', type: 'image_title_subtitle_button', status: 'active', order: 1, schedule: {}, targeting: { audience: 'all', platform: 'all', language: 'ar' }, createdAt: daysAgo(10), createdBy: 'owner' },
    { id: 'bn-2', name: 'discover-plans', title: 'اكتشف اشتراكات AYZR', subtitle: 'PRO وVIP GOLD بمزايا حصرية', imageUrl: 'https://cdn.ayzr.example/banners/plans.png', ctaLabel: 'اكتشف الآن', ctaRoute: 'ayzr://subscription', ctaKind: 'deep_link', type: 'image_title_subtitle_button', status: 'active', order: 2, schedule: {}, targeting: { audience: 'free', platform: 'all', language: 'ar' }, createdAt: daysAgo(10), createdBy: 'owner' },
  ];

  // ---------- MCP + سوق + مزودون + إعدادات ----------
  d.mcp = { limits: { defaultDaily: 1000, defaultMonthly: 20000 }, clients: [{ id: 'mc-1', name: 'claude-desktop — مراجعة داخلية', ownerId: owner.id, status: 'connected', connectedAt: daysAgo(2), lastSeen: daysAgo(0, 1), scope: 'read', capabilities: ['market.prices'] }], tokens: [{ id: 'mt-1', name: 'production-user-app', prefix: 'ayzr_sk_x9', hash: cryptoRandomHex(64), scope: 'read', status: 'active', createdAt: daysAgo(90), expiresAt: daysAhead(60), lastUsedAt: daysAgo(0, 2), dailyLimit: 5000, monthlyLimit: 100000, usageToday: 412, usageMonth: 8210, createdBy: 'owner' }], logs: Array.from({ length: 24 }, (_, i) => ({ id: `ml-${i + 1}`, at: daysAgo(0, i * 0.5), clientId: 'mc-1', tool: ['market.get_price', 'recommendations.list'][i % 2], latencyMs: 45 + i * 6, ok: i !== 13, error: i === 13 ? 'tool_timeout' : null })) };
  d.market = { feeds: [{ id: 'XAU_SPOT', name: 'XAU/USD Spot', status: 'live', lastUpdate: iso(Date.now() - 40000), freshnessSec: 40, latencyMs: 120, source: 'primary' }], timeframes: ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'].map(tf => ({ tf, lastCandle: iso(Date.now() - 60000), syncStatus: 'ok' })), indicators: [{ name: 'EMA(20/50/200)', status: 'ok', lastCalc: iso(Date.now() - 60000) }, { name: 'RSI(14)', status: 'ok', lastCalc: iso(Date.now() - 60000) }], news: [{ title: 'الذهب يستقر قرب قممه مع ترقب بيانات التضخم', at: daysAgo(0, 2) }], calendar: [{ title: 'قرار الفائدة الفيدرالي', at: daysAhead(2), impact: 'high', currency: 'USD' }], syncHistory: Array.from({ length: 8 }, (_, i) => ({ id: `sy-${i + 1}`, at: iso(Date.now() - (i + 1) * 3600000), status: 'ok', candlesSynced: 1560, durationMs: 800 + i * 30 })), errors: [] };
  d.providers = [
    { id: 'prov-crypto-trc20', kind: 'crypto', nameAr: 'USDT — TRC20', enabled: true, configured: true, currencies: ['USDT'], networks: ['TRC20'], defaultProvider: true, updatedAt: daysAgo(90), updatedBy: 'owner', connectionTest: { at: daysAgo(1), result: 'ok-reference' } },
    { id: 'prov-crypto-bep20', kind: 'crypto', nameAr: 'USDT — BEP20', enabled: true, configured: true, currencies: ['USDT'], networks: ['BEP20'], defaultProvider: false, updatedAt: daysAgo(90), updatedBy: 'owner', connectionTest: { at: daysAgo(1), result: 'ok-reference' } },
    { id: 'prov-crypto-btc', kind: 'crypto', nameAr: 'Bitcoin — BTC', enabled: true, configured: true, currencies: ['BTC'], networks: ['BTC'], defaultProvider: false, updatedAt: daysAgo(90), updatedBy: 'owner', connectionTest: { at: daysAgo(1), result: 'ok-reference' } },
    { id: 'prov-cards', kind: 'card', nameAr: 'بطاقات الدفع (قادم — غير مفعّل)', enabled: false, configured: false, currencies: [], networks: [], defaultProvider: false, updatedAt: daysAgo(60), updatedBy: 'owner', connectionTest: null },
    { id: 'prov-paypal', kind: 'wallet', nameAr: 'PayPal (قادم — غير مفعّل)', enabled: false, configured: false, currencies: [], networks: [], defaultProvider: false, updatedAt: daysAgo(60), updatedBy: 'owner', connectionTest: null },
  ];
  const st = (k, value, descriptionAr, category) => ({ [k]: { value, descriptionAr, category, updatedAt: daysAgo(20), updatedBy: 'owner', history: [] } });
  d.settings = {
    ...st('platform.name', 'AYZR', 'اسم المنصة', 'general'),
    ...st('platform.default_language', 'ar', 'اللغة الافتراضية', 'regional'),
    ...st('finance.accepted_currencies', ['USDT', 'BTC', 'ETH'], 'العملات المقبولة', 'finance'),
    ...st('subscriptions.tiers', ['FREE', 'PRO', 'VIP GOLD'], 'مستويات الاشتراك الثلاثة (لا Plus)', 'subscriptions'),
    ...st('security.mfa_required_owner', true, 'MFA إلزامي للمالك — غير قابل للتعطيل', 'security'),
    ...st('notifications.disclaimer_required', true, 'إلزام إخلاء المسؤولية قبل عرض التوصيات', 'notifications'),
    ...st('ops.maintenance_mode', false, 'وضع الصيانة العام', 'ops'),
  };
  d.apps = { products: [{ id: 'ayzr-user', nameAr: 'AYZR User', latestVersion: '1.4.2', releasedAt: daysAgo(6), publishStatus: 'published', minSupportedVersion: '1.2.0', serviceStatus: 'operational' }, { id: 'ayzr-analyst', nameAr: 'AYZR Analyst', latestVersion: '4.0.1', releasedAt: daysAgo(15), publishStatus: 'published', minSupportedVersion: '1.0.0', serviceStatus: 'operational' }, { id: 'ayzr-support', nameAr: 'AYZR Support', latestVersion: '1.0.0', releasedAt: daysAgo(30), publishStatus: 'published', minSupportedVersion: '1.0.0', serviceStatus: 'operational' }, { id: 'ayzr-admin', nameAr: 'AYZR Command Center', latestVersion: '1.0.0', releasedAt: daysAgo(1), publishStatus: 'published', minSupportedVersion: '1.0.0', serviceStatus: 'operational' }], versions: [], flags: [{ id: 'ff-1', key: 'push_notifications_v1', titleAr: 'الإشعارات الفورية', enabled: true, rollout: 'all', updatedAt: daysAgo(5), updatedBy: 'owner' }, { id: 'ff-2', key: 'ads_home_banners', titleAr: 'بانرات الصفحة الرئيسية', enabled: true, rollout: 'all', updatedAt: daysAgo(5), updatedBy: 'owner' }], configs: [] };
  d.content = { pages: [{ id: 'pg-1', key: 'home.hero', titleAr: 'القسم الرئيسي', status: 'published', contentAr: { headline: 'منصة AYZR — توصيات الذهب الاحترافية', subheadline: 'تحليل دقيق وتوصيات فورية', ctaText: 'حمّل التطبيق' } }], articles: [], news: [], faq: [], changelog: [], downloads: [], seo: { titleAr: 'AYZR — توصيات وتحليل الذهب', descriptionAr: 'منصة AYZR: توصيات لحظية لسوق الذهب.', keywords: ['ذهب', 'توصيات'], ogImage: '/assets/og.png' }, legal: [] };
  d.activity = [
    { id: 'ac-1', kind: 'system', text: 'تهيئة المنظومة المركزية — البوابة الواحدة للتطبيقات الأربعة', at: nowIso0(), operatorName: 'system' },
    { id: 'ac-2', kind: 'recommendation_published', text: 'توصية BUY جديدة XAU/USD من أحمد الخالد (VIP)', at: daysAgo(0, 1), operatorName: 'أحمد الخالد' },
    { id: 'ac-3', kind: 'ticket', text: 'تذكرة جديدة tk-7001', at: daysAgo(1, 5), operatorName: null },
  ];
  d.loginHistory = [{ id: 'lh-1', at: daysAgo(0, 2), email: 'owner@ayzr.com', name: 'مالك AYZR', result: 'success', ip: '10.0.0.9', device: 'Setup', mfa: true }];
  d.backups = []; d.incidents = [];

  store.saveNow();

  // ---------- تهيئة سلسلتي التدقيق والقيود من البيانات الفعلية ----------
  const ledger = new Ledger(cfg.LEDGER_LOG_PATH);
  for (const t of d.transactions.filter(t => t.status === 'completed')) {
    ledger.append({ at: t.confirmedAt || t.createdAt, type: t.type === 'payment' ? 'payment_confirmed' : 'recharge_confirmed', direction: 'in', currency: t.currency, amount: t.amount, refTransactionId: t.id, actorName: 'النظام (تأكيد شبكة الدفع)', reason: `قيد تلقائي عند تأكيد ${t.type} ${t.id}` });
  }
  const audit = new AuditLog(cfg.AUDIT_LOG_PATH);
  audit.append({ action: 'system.seed', actorName: 'system', targetType: 'system', targetId: 'store', reason: 'بذر مرجعي أول + قيود مالية من المعاملات المكتملة' });
  audit.append({ action: 'plans.pricing_set', actorName: 'مالك AYZR', actorType: 'admin', actorId: owner.id, targetType: 'plan', targetId: 'pro', reason: 'اعتماد أسعار الإطلاق: PRO 19 / VIP 49 USDT شهرياً', after: { pro: 19, vip: 49, currency: 'USDT' } });

  console.log('✅ بذر مرجعي مكتمل:', cfg.STORE_PATH);
  console.log('✅ سلسلة القيود:', ledger.verify().entries, 'قيداً —', ledger.verify().valid ? 'سليمة' : 'تالفة!');
  console.log('✅ سلسلة التدقيق:', audit.verify().entries, 'قيداً —', audit.verify().valid ? 'سليمة' : 'تالفة!');
  console.log('\n— حسابات التشغيل المرجعية —');
  console.log('  المالك:  owner@ayzr.com  / Ayzr@Owner#2026   (TOTP أدناه)');
  console.log('  الدعم:   manager@ayzr.com / Ayzr@2026 (manager) | agent@ayzr.com / Ayzr@2026 (agent)');
  console.log('  محلل:    khaled.analyst@ayzr.com / Analyst@2026');
  console.log('  متداول:  ahmad_trader / Trader@2026 (AYZR Account — username login)');
  console.log('\n— أسرار TOTP (أضفها لتطبيق المصادقة) —');
  for (const a of d.accounts) if (a.role !== 'trader') console.log(`  ${a.recoveryEmail}: ${a.mfaSecret}`);
}

function nowIso0() { return new Date().toISOString(); }
function daysAhead(n) { return iso(Date.now() + n * DAY); }
function cryptoRandomHex(n) { return require('crypto').randomBytes(Math.ceil(n / 2)).toString('hex').slice(0, n); }

main();
