/* ============================================================
   بيانات القناة الأولية (Seed) + Migration من النسخة الثابتة
   - المحللون والتوصيات منقولة من assets/js/data.js الرسمي
   - التوصيات الحالية تتحول تلقائياً إلى منشورات قناة عند أول تحميل
   - عدادات القاعدة (base) ثابتة من الـ Seed ولا تُحفظ في localStorage
     → لا تتضاعف العدادات عند إعادة التحميل أبداً
   ============================================================ */
import type { Analyst, AuditEntry, BaseCounts, ChannelInfo, ChannelPost, Signal, UserFlags } from '@/types/channel'

const now = Date.now()
const min = 60 * 1000
const hour = 60 * min
const day = 24 * hour

/* ---------- المحللون (من data.js) ---------- */
export const analysts: Analyst[] = [
  { id: 'a1', name: 'AYZR Analyst', title: 'محلل معتمد', verified: true, winRate: 98, signals: 12.5, gain: 245, planBadge: 'gold', bio: 'رئيس فريق التحليل في AYZR، متخصص في تحليل حركة الذهب XAUUSD على المدى القصير والمتوسط بخبرة تتجاوز 12 عاماً.' },
  { id: 'a2', name: 'Gold Master', title: 'محلل أول', verified: true, winRate: 94, signals: 8.2, gain: 196, planBadge: 'gold', bio: 'محلل فني يعتمد على البنية السعرية ومناطق العرض والطلب في تحديد فرص الذهب.' },
  { id: 'a3', name: 'Forex Pro', title: 'محللة أسواق', verified: true, winRate: 91, signals: 7.4, gain: 176, planBadge: 'silver', bio: 'تركيز على الأخبار الاقتصادية المؤثرة على الذهب وربطها بالنوافذ الزمنية للتداول.' },
]

export const analystOf = (id?: string): Analyst => analysts.find((a) => a.id === id) ?? analysts[0]

/* ---------- حالات التوصية (من data.js) ---------- */
export const STATUS: Record<string, { label: string; badge: string }> = {
  active: { label: 'توصية نشطة', badge: 'badge-green' },
  completed: { label: 'مكتملة', badge: 'badge-blue' },
  partially: { label: 'تحقق جزئي', badge: 'badge-amber' },
  cancelled: { label: 'ملغاة', badge: 'badge-red' },
  scheduled: { label: 'مجدولة', badge: 'badge-gold' },
  draft: { label: 'مسودة', badge: 'badge-gray' },
}

/* ---------- التوصيات (السوق XAUUSD فقط — منقولة من data.js) ---------- */
export const seedSignals: Signal[] = [
  {
    id: 's-2418', no: 2418, analystId: 'a1', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
    entry: 4250.0, sl: 4230.0, tps: [4270.0, 4290.0], current: 4256.4,
    status: 'active', createdAt: now - 12 * min,
    likes: 128, registered: 346, views: 4820,
    audience: ['free', 'basic', 'silver', 'pro', 'premium', 'vip'],
    analysis: 'الذهب يواصل تشكيل قاعدة صاعدة فوق مستوى 4,245 مع دعم قوي من المتوسط المتحرك 50 على فريم الساعة. أغلق اليوم فوق 4,260 يعزز استمرار الزخم الصاعد نحو أهدافنا المحددة. يُنصح بإدارة رأس المال وعدم المخاطرة بأكثر من 2% في الصفقة.',
    updates: [
      { at: now - 12 * min, type: 'info', text: 'بدء التوصية — الدخول بالسعر الحالي متاح الآن.' },
      { at: now - 8 * min, type: 'success', text: 'السعر يتحرك لصالحنا، تم الوصول إلى +10 نقاط.' },
    ],
    seed: 11,
  },
  {
    id: 's-2417', no: 2417, analystId: 'a2', pair: 'XAUUSD', dir: 'SELL', entryType: 'market',
    entry: 4268.5, sl: 4286.0, tps: [4248.0, 4232.0], current: 4256.4,
    status: 'completed', createdAt: now - 4 * hour, closedAt: now - 30 * min,
    likes: 96, registered: 214, views: 3610, gain: 72,
    audience: ['basic', 'silver', 'pro', 'premium', 'vip'],
    analysis: 'منطقة بيع قوية عند 4,268–4,272 تقاطعها مع مستوى مقاومة أسبوعي وارتفاع مؤشر RSI فوق 70. عودة السعر تحت 4,262 تؤكد بداية الهبوط التصحيحي.',
    updates: [
      { at: now - 4 * hour, type: 'info', text: 'بدء التوصية البيعية من منطقة المقاومة.' },
      { at: now - 90 * min, type: 'success', text: 'تحقق الهدف الأول — يُنصح بتأمين الأرباح وتحويل الوقف إلى نقطة الدخول.' },
      { at: now - 30 * min, type: 'success', text: 'تحقق الهدف الثاني وإغلاق الصفقة بنجاح ✅' },
    ],
    seed: 23,
  },
  {
    id: 's-2416', no: 2416, analystId: 'a1', pair: 'XAUUSD', dir: 'BUY', entryType: 'pending', pendingType: 'Buy Limit', pendingPrice: 4238.0,
    entry: 4238.0, sl: 4218.0, tps: [4262.0, 4285.0, 4300.0], current: 4256.4,
    status: 'active', createdAt: now - 5 * hour,
    likes: 187, registered: 402, views: 6240,
    audience: ['silver', 'pro', 'premium', 'vip'],
    analysis: 'انتظار تصحيح السعر نحو منطقة الطلب 4,236–4,240 لالدخول من موضع أفضل. أمر Buy Limit مع وقف خسارة محكم أسفل المنطقة وثلاثة أهداف تصاعدية.',
    updates: [
      { at: now - 5 * hour, type: 'info', text: 'نشر أمر Buy Limit المعلق — فعّل التنبيهات لمتابعة التفعيل.' },
      { at: now - 40 * min, type: 'warning', text: 'يقترب السعر من منطقة التفعيل، يرجى الانتباه لحركة السوق.' },
    ],
    seed: 37,
  },
  {
    id: 's-2415', no: 2415, analystId: 'a3', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
    entry: 4212.0, sl: 4196.0, tps: [4240.0, 4262.0], current: 4256.4,
    status: 'completed', createdAt: now - 26 * hour, closedAt: now - 5 * hour,
    likes: 243, registered: 518, views: 8450, gain: 128,
    audience: ['free', 'basic', 'silver', 'pro', 'premium', 'vip'],
    analysis: 'ارتداء من الدعم الأسبوعي 4,208–4,214 بعد تصفية الشورات. نموذج انعكاسي على فريم 4 ساعات يدعم صعوداً نحو 4,240.',
    updates: [
      { at: now - 26 * hour, type: 'info', text: 'بدء التوصية من منطقة الدعم الأسبوعي.' },
      { at: now - 18 * hour, type: 'success', text: 'تحقق الهدف الأول (+28 نقطة).' },
      { at: now - 5 * hour, type: 'success', text: 'تحقق الهدف الثاني — إغلاق الصفقة بربح +128% من المخاطرة.' },
    ],
    seed: 51,
  },
  {
    id: 's-2412', no: 2412, analystId: 'a3', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
    entry: 4186.0, sl: 4170.0, tps: [4206.0, 4224.0], current: 4256.4,
    status: 'partially', createdAt: now - 3 * day, closedAt: now - 40 * hour,
    likes: 132, registered: 287, views: 5340, gain: 65,
    audience: ['free', 'basic', 'silver', 'pro', 'premium', 'vip'],
    analysis: 'اختراق خط العنق لنموذج القاع المزدوج مع حجم تداول مرتفع. تحقق الهدف الأول وتبقى الكمية المتبقية قيد المتابعة نحو الهدف الثاني.',
    updates: [
      { at: now - 3 * day, type: 'info', text: 'بدء التوصية من نموذج القاع المزدوج.' },
      { at: now - 44 * hour, type: 'success', text: 'تحقق الهدف الأول — تأمين نصف الكمية.' },
    ],
    seed: 91,
  },
]

export const signalOf = (signals: Signal[], id?: string): Signal | undefined => (id ? signals.find((s) => s.id === id) : undefined)

/* ---------- معلومات القناة ---------- */
export const seedChannel: ChannelInfo = { id: 'ayzr-signals', name: 'AYZR Signals', analystId: 'a1', subscribers: 12400 }

/* ---------- منشورات القناة الأولية ----------
   حسب البرومبت: 3+ توصيات، رسالتان نصيتان، حدث TP1، ورسالة مثبتة */
export const seedPosts: ChannelPost[] = [
  {
    id: 'p-0', type: 'text', authorId: 'a1', at: now - 3 * day, template: 'gold',
    pinned: true, editedAt: null,
    text: 'مرحباً بكم في قناة AYZR Signals الرسمية 🏆\nتُنشر هنا توصيات الذهب XAUUSD والتحديثات الفورية فقط. التزموا بإدارة رأس المال ولا تخاطروا بأكثر من 2% في الصفقة الواحدة.',
  },
  {
    id: 'p-7', type: 'signal', signalId: 's-2412', authorId: 'a3', at: now - 3 * day + 2 * hour, template: 'classic',
    pinned: false, editedAt: null,
  },
  {
    id: 'p-8', type: 'system', authorId: 'admin', at: now - 2 * day, template: 'minimal',
    pinned: false, editedAt: null,
    text: 'تم تحديث سياسة الخصوصية وقواعد المجتمع — يرجى الاطلاع عليها من صفحة الإعدادات. المحادثات تخضع لسياسات الأمان ومكافحة إساءة الاستخدام.',
  },
  {
    id: 'p-6', type: 'text', authorId: 'a1', at: now - 26 * hour, template: 'minimal',
    pinned: false, editedAt: null,
    text: 'تقرير اليوم منشور الآن — أهم مستويات الجلسة وسيناريو نيويورك داخل قسم التقارير اليومية. قراءة ممتعة للجميع.',
  },
  {
    id: 'p-5', type: 'target', signalId: 's-2415', authorId: 'a3', at: now - 18 * hour, template: 'gold',
    pinned: false, editedAt: null, targetIndex: 1,
    meta: { price: 4240.0, pct: 175, points: 28 },
  },
  {
    id: 'p-4', type: 'signal', signalId: 's-2416', authorId: 'a1', at: now - 5 * hour, template: 'glass',
    pinned: false, editedAt: null,
  },
  {
    id: 'p-2', type: 'signal', signalId: 's-2417', authorId: 'a2', at: now - 4 * hour, template: 'classic',
    pinned: false, editedAt: null,
  },
  {
    id: 'p-3', type: 'text', authorId: 'a1', at: now - 90 * min, template: 'alert',
    pinned: false, editedAt: null,
    text: 'تنبيه: بيانات التضخم الأمريكية تُصدر بعد ساعة تقريباً — توقع تذبذب قوي على الذهب خلال الدقائق الأولى. سأرسل التحديث فور صدور البيانات.',
  },
  {
    id: 'p-1', type: 'signal', signalId: 's-2418', authorId: 'a1', at: now - 12 * min, template: 'gold',
    pinned: false, editedAt: null,
  },
]

/* ---------- عدادات القاعدة (ثابتة من الـ Seed — لا تُحفظ أبداً) ---------- */
export const seedBase: Record<string, BaseCounts> = {
  'p-0': { likes: 64, took: 0, views: 2210, comments: 3, shares: 2 },
  'p-1': { likes: 128, took: 346, views: 4820, comments: 12, shares: 8 },
  'p-2': { likes: 96, took: 214, views: 3610, comments: 6, shares: 5 },
  'p-3': { likes: 41, took: 0, views: 1580, comments: 2, shares: 1 },
  'p-4': { likes: 187, took: 402, views: 6240, comments: 18, shares: 14 },
  'p-5': { likes: 243, took: 518, views: 8450, comments: 21, shares: 17 },
  'p-6': { likes: 18, took: 0, views: 940, comments: 1, shares: 0 },
  'p-7': { likes: 132, took: 287, views: 5340, comments: 9, shares: 6 },
  'p-8': { likes: 12, took: 0, views: 3600, comments: 0, shares: 3 },
}

/* ---------- سجل التدقيق الأولي ---------- */
export const seedAudit: AuditEntry[] = [
  { id: 'al-s1', actor: 'Analyst — AYZR Analyst', action: 'نشر توصية جديدة في القناة', target: 'signal #2418', at: now - 12 * min, type: 'signal' },
  { id: 'al-s2', actor: 'Analyst — Gold Master', action: 'إغلاق التوصية بعد تحقق الهدف الثاني', target: 'signal #2417', at: now - 30 * min, type: 'target' },
  { id: 'al-s3', actor: 'Super Admin', action: 'نشر رسالة نظام في القناة', target: 'post p-8', at: now - 2 * day, type: 'system' },
]

/* ============================================================
   Migration: تفاعلات المستخدم من النسخة الثابتة (ayzar_state_v1)
   الإعجابات/الحفظ/التسجيل المحفوظة في التطبيق الثابت تنتقل للقناة
   عند أول تحميل — مرة واحدة فقط لأن الحالة تُحفظ بعد ذلك.
   ============================================================ */
export function migrateUserFlags(posts: ChannelPost[]): Record<string, import('@/types/channel').PostInteractions> {
  const out: Record<string, import('@/types/channel').PostInteractions> = {}
  let root: Record<string, unknown> = {}
  try {
    root = JSON.parse(localStorage.getItem('ayzar_state_v1') || '{}')
  } catch {
    root = {}
  }
  const likes = (root.likes as Record<string, boolean>) || {}
  const saved = (root.saved as Record<string, boolean>) || {}
  const registered = (root.registered as Record<string, boolean>) || {}
  for (const p of posts) {
    if (p.type !== 'signal' || !p.signalId) continue
    const liked = !!likes[p.signalId]
    const isSaved = !!saved[p.signalId]
    const took = !!registered[p.signalId]
    if (liked || isSaved || took) {
      out[p.id] = { user: { liked, saved: isSaved, took, shares: 0 }, boost: { likes: 0, took: 0, views: 0, comments: 0, shares: 0 }, userComments: [] }
    }
  }
  return out
}
