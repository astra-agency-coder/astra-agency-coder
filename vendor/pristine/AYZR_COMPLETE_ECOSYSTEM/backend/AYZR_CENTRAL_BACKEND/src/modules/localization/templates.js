'use strict';
/**
 * قوالب الإشعارات ثلاثية اللغة — تُجهَّز النصوص قبل إرسال Push (المواصفة قسم 8).
 * القاعدة: نصوص الأنواع المعروفة قوالب حتمية (بلا LLM) — الأرقام من الـpayload المنظم حرفياً.
 * أنواع محتوى المحلل الحر (رسائل قناة/VIP/ملاحظة توصية) تُحل نصوصها من contentTranslations.
 */
'use strict';

const DIR = { BUY: { ar: 'شراء', en: 'buy', tr: 'alış' }, SELL: { ar: 'بيع', en: 'sell', tr: 'satış' } };

const T = {
  recommendation_new: (a = {}) => ({
    ar: { title: `توصية ${DIR[a.direction]?.ar || ''} جديدة — ${a.symbol || ''}`.trim(), body: `دخول ${a.entry ?? ''} • TP1 ${a.tp1 ?? ''} • SL ${a.sl ?? ''}` },
    en: { title: `New ${DIR[a.direction]?.en || ''} gold recommendation — ${a.symbol || ''}`.trim(), body: `Entry ${a.entry ?? ''} • TP1 ${a.tp1 ?? ''} • SL ${a.sl ?? ''}` },
    tr: { title: `Yeni ${DIR[a.direction]?.tr || ''} altın önerisi — ${a.symbol || ''}`.trim(), body: `Giriş ${a.entry ?? ''} • TP1 ${a.tp1 ?? ''} • SL ${a.sl ?? ''}` },
  }),
  recommendation_tp: (a = {}) => ({
    ar: { title: `تحقق الهدف TP${a.n} — ${a.symbol || ''}`, body: `تم تحقيق الهدف ${a.n} عند ${a.price ?? ''}` },
    en: { title: `TP${a.n} reached — ${a.symbol || ''}`, body: `Target ${a.n} achieved at ${a.price ?? ''}` },
    tr: { title: `TP${a.n} hedefine ulaşıldı — ${a.symbol || ''}`, body: `${a.n}. hedef ${a.price ?? ''} seviyesinde gerçekleşti` },
  }),
  recommendation_sl: (a = {}) => ({
    ar: { title: `وقف الخسارة — ${a.symbol || ''}`, body: `ضرب وقف الخسارة عند ${a.price ?? ''}` },
    en: { title: `Stop Loss — ${a.symbol || ''}`, body: `Stop Loss hit at ${a.price ?? ''}` },
    tr: { title: `Zarar Durdur — ${a.symbol || ''}`, body: `Zarar durdurma ${a.price ?? ''} seviyesinde gerçekleşti` },
  }),
  recommendation_secure: (a = {}) => ({
    ar: { title: `تأمين الصفقة — ${a.symbol || ''}`, body: `تم تحويل وقف الخسارة إلى نقطة الدخول ${a.price ?? ''}` },
    en: { title: `Trade secured — ${a.symbol || ''}`, body: `Stop Loss moved to entry ${a.price ?? ''}` },
    tr: { title: `İşlem güvenceye alındı — ${a.symbol || ''}`, body: `Zarar durdurma giriş seviyesine ${a.price ?? ''} taşındı` },
  }),
  be_hit: (a = {}) => ({
    ar: { title: `تحقق التعادل — ${a.symbol || ''}`, body: `مخرج آمن عند ${a.price ?? ''}` },
    en: { title: `Break Even — ${a.symbol || ''}`, body: `Safe exit at ${a.price ?? ''}` },
    tr: { title: `Başabaş — ${a.symbol || ''}`, body: `${a.price ?? ''} seviyesinde güvenli çıkış` },
  }),
  recommendation_update: (a = {}) => ({
    ar: { title: `تحديث توصية — ${a.symbol || ''}`, body: a.detail || 'تم تحديث التوصية' },
    en: { title: `Recommendation update — ${a.symbol || ''}`, body: a.detail_en || 'Recommendation updated' },
    tr: { title: `Öneri güncellemesi — ${a.symbol || ''}`, body: a.detail_tr || 'Öneri güncellendi' },
  }),
  analyst_message: (a = {}) => ({
    ar: { title: `رسالة من ${a.analyst || 'المحلل'}`, body: a.preview || '' },
    en: { title: `Message from ${a.analyst || 'the analyst'}`, body: a.preview || '' },
    tr: { title: `${a.analyst || 'Analist'} tarafından mesaj`, body: a.preview || '' },
  }),
  subscription_activated: (a = {}) => ({
    ar: { title: 'تم تفعيل اشتراكك', body: a.plan ? `اشتراك ${a.plan} مفعّل حتى ${a.expiry || ''}` : 'اشتراكك مفعّل' },
    en: { title: 'Subscription activated', body: a.plan ? `${a.plan} plan active until ${a.expiry || ''}` : 'Your subscription is active' },
    tr: { title: 'Aboneliğiniz etkinleştirildi', body: a.plan ? `${a.plan} planı ${a.expiry || ''} tarihine kadar etkin` : 'Aboneliğiniz etkin' },
  }),
  subscription_suspended: () => ({
    ar: { title: 'تم إيقاف اشتراكك', body: 'تواصل مع الدعم لمزيد من التفاصيل' },
    en: { title: 'Your subscription is suspended', body: 'Contact support for details' },
    tr: { title: 'Aboneliğiniz askıya alındı', body: 'Ayrıntılar için desteğe başvurun' },
  }),
  subscription_cancelled: () => ({
    ar: { title: 'تم إلغاء اشتراكك', body: 'لن يتجدد الاشتراك تلقائياً' },
    en: { title: 'Subscription cancelled', body: 'Auto-renewal has been turned off' },
    tr: { title: 'Aboneliğiniz iptal edildi', body: 'Otomatik yenileme kapatıldı' },
  }),
  support_reply: (a = {}) => ({
    ar: { title: 'رد الدعم الفني', body: `رد جديد على تذكرتك${a.staff ? ` من ${a.staff}` : ''}` },
    en: { title: 'Support reply', body: `New reply on your ticket${a.staff ? ` from ${a.staff}` : ''}` },
    tr: { title: 'Destek yanıtı', body: `Talebinize yeni yanıt${a.staff ? ` — ${a.staff}` : ''}` },
  }),
};

/** حلّ نص الإشعار بلغة المستخدم: قالب ثلاثي اللغة إن وُجد وإلا العنوان العربي الأصلي. */
function resolveNotifText(type, lang, args, fallback = {}) {
  const fn = T[type];
  const l = ['ar', 'en', 'tr'].includes(lang) ? lang : 'ar';
  if (fn) {
    const t = fn(args || {})[l];
    if (t) return { title: t.title, body: t.body, template: true };
  }
  return { title: fallback.titleAr || '', body: fallback.bodyAr || '', template: false };
}

// ---------- Timeline ثلاثي اللغة (تصحيح F6) — الأرقام/التفاصيل من الحدث كما هي ----------
const TIMELINE_LABELS = {
  created: { ar: 'نشر التوصية', en: 'Published', tr: 'Yayınlandı' },
  tp1: { ar: 'تحقق الهدف الأول (TP1)', en: 'Target 1 (TP1) reached', tr: '1. hedef (TP1) gerçekleşti' },
  tp2: { ar: 'تحقق الهدف الثاني (TP2)', en: 'Target 2 (TP2) reached', tr: '2. hedef (TP2) gerçekleşti' },
  tp3: { ar: 'تحقق الهدف الثالث (TP3)', en: 'Target 3 (TP3) reached', tr: '3. hedef (TP3) gerçekleşti' },
  secure: { ar: 'تم تأمين الصفقة — وقف الخسارة إلى نقطة الدخول', en: 'Trade secured — Stop Loss moved to entry', tr: 'İşlem güvenceye alındı — Zarar Durdur girişe taşındı' },
  be_secured: { ar: 'تم تأمين الصفقة — وقف الخسارة إلى نقطة الدخول', en: 'Trade secured — Stop Loss moved to entry', tr: 'İşlem güvenceye alındı — Zarar Durdur girişe taşındı' },
  sl: { ar: 'ضرب وقف الخسارة', en: 'Stop Loss hit', tr: 'Zarar Durdur gerçekleşti' },
  be_hit: { ar: 'تحقق التعادل — مخرج آمن', en: 'Break Even — safe exit', tr: 'Başabaş — güvenli çıkış' },
  closed: { ar: 'إغلاق الصفقة', en: 'Trade closed', tr: 'İşlem kapatıldı' },
  target_update: { ar: 'تعديل الأهداف', en: 'Targets updated', tr: 'Hedefler güncellendi' },
  boost: { ar: 'تعزيز التوصية', en: 'Recommendation boosted', tr: 'Öneri güçlendirildi' },
};
function timelineLabelFor(kind, lang) {
  const l = ['ar', 'en', 'tr'].includes(lang) ? lang : 'ar';
  return (TIMELINE_LABELS[kind] || {})[l] || null;
}

module.exports = { TEMPLATES: T, resolveNotifText, timelineLabelFor, TIMELINE_LABELS };
