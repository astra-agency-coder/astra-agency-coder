'use strict';
/**
 * مخزن البيانات المرجعي (JSON) — وحدة الوصول للبيانات الوحيدة في الخادم.
 * • كل الكيانات تحمل نفس عقد الحقول المعتمد في منظومة AYZR (انظر DOCUMENTATION/API_INTEGRATION_AR.md).
 * • الكتابة ذرّية (tmp + rename) مع حفظ مؤجل لتجميع التحديثات المتقاربة.
 * • سجلا التدقيق والقيود المالية خارج هذا المخزن (audit.log / ledger.log) وغير قابلين للتعديل عبر الواجهة.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const EMPTY = () => ({
  meta: { schema: 1, seededAt: null, version: '1.0.0' },
  owner: null,                 // حساب المالك ROOT (محمي: لا حذف ولا تعطيل ولا تغيير دور عبر API عادي)
  staff: [],                   // حسابات الموظفين الإداريين
  roles: [],                   // الأدوار المخصصة + الافتراضية
  users: [],                   // مستخدمو منظومة AYZR (نفس عقد support backend)
  subscriptions: [],
  transactions: [],
  plans: [],                   // خطط FREE/PRO/VIP GOLD ومزاياهما وأسعارهما
  tickets: [],
  ticketMessages: {},          // ticketId → [{author: user|staff|note, ...}] — note = ملاحظة داخلية لا تظهر للمستخدم
  templates: [],               // قوالب ردود الدعم
  analysts: [],
  recommendations: [],         // مع سجل أحداث events لكل توصية
  mcp: { clients: [], tokens: [], logs: [], limits: { defaultDaily: 1000, defaultMonthly: 20000 } },
  market: { feeds: [], syncHistory: [], errors: [], news: [], calendar: [], indicators: [] },
  notifications: { templates: [], campaigns: [], deliveries: [], inbox: [] },
  content: { pages: [], articles: [], news: [], faq: [], changelog: [], downloads: [], seo: {}, legal: [] },
  apps: { products: [], versions: [], flags: [], configs: [] },
  settings: {},                // مفتاح → {value, description, category, updatedAt, updatedBy, history:[]}
  providers: [],               // مزودو الدفع (المعمارية Modular)
  activity: [],                // آخر نشاطات المنظومة الحقيقية
  loginHistory: [],            // محاولات الدخول الإدارية
  backups: [],                 // سجل النسخ الاحتياطي
  incidents: [],               // تاريخ الأعطال
  idCounters: {},
});

class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = EMPTY();
    this._saveTimer = null;
    this._dirty = false;
  }

  load() {
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        this.data = Object.assign(EMPTY(), raw);
        return true;
      } catch (e) {
        console.error('[store] تعذر قراءة المخزن، سيبدأ فارغاً:', e.message);
      }
    }
    return false;
  }

  saveNow() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = this.filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1), 'utf8');
    fs.renameSync(tmp, this.filePath);
    this._dirty = false;
  }

  save() { // حفظ مؤجل (debounce) لتجميع الكتابات المتقاربة
    this._dirty = true;
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => { if (this._dirty) this.saveNow(); }, 120);
  }

  // مولدات معرفات بنمط منظومة AYZR: AYZ-xxxxx / sub-xxx / tx-xxxx / tk-xxxx / rc-xxx ...
  nextId(prefix, pad) {
    this.data.idCounters[prefix] = (this.data.idCounters[prefix] || 1000) + 1;
    return `${prefix}-${String(this.data.idCounters[prefix]).padStart(pad || 4, '0')}`;
  }
}

module.exports = { Store, EMPTY };
