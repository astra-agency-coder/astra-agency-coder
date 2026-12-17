'use strict';
/**
 * المخزن المركزي — طبقة الوصول للبيانات (Repository pattern فوق مجموعات JSON ذرية الكتابة).
 * • نفس عقد كيانات منظومة AYZR (users/subscriptions/transactions/recommendations/tickets…).
 * • الكتابة ذرية (tmp+rename) مع حفظ مؤجل مجمّع.
 * • مسار الإنتاج الموثق: PostgreSQL (المخطط القياسي في migrations/001_initial_schema.sql) —
 *   هذه الطبقة هي النقطة الوحيدة التي تستبدل عند الترحيل (Repositories only).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const EMPTY = () => ({
  meta: { schema: 1, seededAt: null, version: '1.0.0' },
  // الهوية المركزية
  accounts: [],            // هوية واحدة: traders + analysts + staff + owner (role يميز) — AYZR Account
  devices: [],             // أجهزة الحساب: {id, accountId, platform, name, pushToken, lastSeen, createdAt}
  sessions: [],            // جلسات مستمرة: {id, accountId, deviceId, refreshHash, family, createdAt, lastRefresh, expiresAt, revoked, replacedBy, ua, ip}
  recoveryQuestions: [],   // {accountId, qHash|null, question, answerHash, salt} — الإجابة مخزنة hash فقط
  recoveryCodes: [],       // {accountId, codeHash, used, createdAt}
  recoveryAttempts: [],    // {id, usernameOrEmail, ok, reasons, at, ip}
  passwordResets: [],      // طلبات إعادة تعيين مكتملة التحقق {tokenHash, accountId, used, expiresAt}
  consents: [],            // إخلاء المسؤولية: {accountId, version, locale, appVersion, acceptedAt}
  // المنظومة
  users: [],               // ملفات المتداولين (نفس عقد support/user backend): tier/state/publicId...
  subscriptions: [],
  transactions: [],
  plans: [],
  recommendations: [],     // دورة الحياة الكاملة + timeline + likes/registrations + audiences
  recEvents: [],           // أحداث التوصيات للسلم الزمني والإشعارات
  channelMessages: [],     // قناة المحلل {analystId, text, audiences[], createdAt}
  vipConversations: [],    // {id, userId, analystId}
  vipMessages: [],
  contentTranslations: {}, // التوطين: contentId → {sourceText, version, translations{lang}}
  translationJobs: [],     // طوابير الترجمة: وظيفة لكل (contentId, lang, version)
  translateSettings: null, // إعدادات التوطين (تُنشأ عند أول استخدام بدمج الافتراضيات)
  glossary: null,          // قاموس المصطلحات المخصص (null → الافتراضي المدمج)
  tickets: [],             // تذاكر الدعم (عقد User + Support موحد)
  ticketMessages: {},      // ticketId → messages[] (author: user|staff|note)
  templates: [],
  banners: [],             // الإعلانات: {id, name, title, subtitle, image, imageUrl, ctaLabel, ctaRoute, ctaKind, schedule, targeting, status, order}
  adEvents: [],            // ظهور/نقرات: {id, bannerId, userId, kind: impression|click, platform, at}
  disclaimerVersions: [],  // {version, textAr, textEn, active, createdAt}
  supportChannels: { telegram: { enabled: false, username: '', }, whatsapp: { enabled: false, phoneE164: '' }, order: ['telegram', 'whatsapp'], helperTextAr: '', updatedAt: null, updatedBy: null },
  notificationTemplates: [],
  notificationOutbox: [],  // محرك الإشعارات (مصدر الحقيقة، مع outbox.jsonl للتدقيق)
  notifications: [],       // صندوق المستخدم: {id, userId, type, titleAr, bodyAr, payload, deepLink, readAt, createdAt, notifEventId}
  pushTokens: [],          // Device push tokens: {id, accountId, deviceId, platform, token, active, createdAt, updatedAt, lastError}
  notificationStats: { sent: 0, failed: 0, queued: 0 },
  settings: {},            // مفتاح → {value, descriptionAr, category, updatedAt, updatedBy, history[]}
  staff: [],               // (خادم العقد الحالي: يشير إلى accounts بrole staff — يبقى للتوافق)
  owner: null,
  roles: [],
  providers: [],
  loginHistory: [],
  backups: [],
  incidents: [],
  activity: [],
  market: { feeds: [], timeframes: [], indicators: [], news: [], calendar: [], syncHistory: [], errors: [] },
  mcp: { clients: [], tokens: [], logs: [], limits: { defaultDaily: 1000, defaultMonthly: 20000 } },
  apps: { products: [], versions: [], flags: [], configs: [] },
  content: { pages: [], articles: [], news: [], faq: [], changelog: [], downloads: [], seo: {}, legal: [] },
  idCounters: {},
});

class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = EMPTY();
    this._timer = null; this._dirty = false;
  }
  load() {
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        this.data = Object.assign(EMPTY(), raw);
        return true;
      } catch (e) { console.error('[store] فشل قراءة المخزن:', e.message); }
    }
    return false;
  }
  saveNow() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = this.filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data), 'utf8');
    fs.renameSync(tmp, this.filePath);
    this._dirty = false;
  }
  save() {
    this._dirty = true;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => { if (this._dirty) this.saveNow(); }, 120);
  }
  nextId(prefix, pad = 4) {
    this.data.idCounters[prefix] = (this.data.idCounters[prefix] || 1000) + 1;
    return `${prefix}-${String(this.data.idCounters[prefix]).padStart(pad, '0')}`;
  }
  flushIfDirty() { if (this._dirty) this.saveNow(); }
}

module.exports = { Store, EMPTY };
