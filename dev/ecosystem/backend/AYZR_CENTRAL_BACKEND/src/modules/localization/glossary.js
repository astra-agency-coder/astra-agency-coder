'use strict';
/**
 * قاموس مصطلحات AYZR المركزي — الترجمة المتخصصة (المواصفة قسم 5).
 * المصدر الافتراضي للمصطلحات؛ لوحة Command Center تعدّل/تضيف فوقه (glossary في المخزن).
 * القاعدة: المصطلح يُستبدل كما هو — الأرقام والرموز لا تُمس أبداً في المسار المدمج (builtin).
 */
'use strict';

const DEFAULT_TERMS = [
  // اتجاهات وأساسيات
  { ar: 'شراء', en: 'Buy', tr: 'Alış', cat: 'direction' },
  { ar: 'بيع', en: 'Sell', tr: 'Satış', cat: 'direction' },
  { ar: 'توصية', en: 'recommendation', tr: 'öneri', cat: 'core' },
  { ar: 'الذهب', en: 'gold', tr: 'altın', cat: 'core' },
  // إدارة الصفقة
  { ar: 'وقف الخسارة', en: 'Stop Loss', tr: 'Zarar Durdur', cat: 'trade' },
  { ar: 'جني الأرباح', en: 'Take Profit', tr: 'Kâr Al', cat: 'trade' },
  { ar: 'تأمين الصفقة', en: 'Secure the Trade', tr: 'İşlemi Güvenceye Al', cat: 'trade' },
  { ar: 'نقطة الدخول', en: 'Entry Price', tr: 'Giriş Fiyatı', cat: 'trade' },
  { ar: 'سعر الدخول', en: 'Entry Price', tr: 'Giriş Fiyatı', cat: 'trade' },
  { ar: 'إغلاق الصفقة', en: 'Close Trade', tr: 'İşlemi Kapat', cat: 'trade' },
  { ar: 'التعادل', en: 'Break Even', tr: 'Başabaş', cat: 'trade' },
  { ar: 'الهدف', en: 'target', tr: 'hedef', cat: 'trade' },
  { ar: 'الأهداف', en: 'targets', tr: 'hedefler', cat: 'trade' },
  { ar: 'الصفقة', en: 'trade', tr: 'işlem', cat: 'trade' },
  { ar: 'السعر', en: 'price', tr: 'fiyat', cat: 'trade' },
  { ar: 'الدخول', en: 'entry', tr: 'giriş', cat: 'trade' },
  // تحليل
  { ar: 'التحليل', en: 'analysis', tr: 'analiz', cat: 'analysis' },
  { ar: 'منطقة الدعم', en: 'support zone', tr: 'destek bölgesi', cat: 'analysis' },
  { ar: 'منطقة المقاومة', en: 'resistance zone', tr: 'direnç bölgesi', cat: 'analysis' },
  { ar: 'الاتجاه', en: 'trend', tr: 'trend', cat: 'analysis' },
  { ar: 'صعودي', en: 'bullish', tr: 'yükseliş', cat: 'analysis' },
  { ar: 'هبوطي', en: 'bearish', tr: 'düşüş', cat: 'analysis' },
  { ar: 'الجلسة', en: 'session', tr: 'seans', cat: 'analysis' },
  { ar: 'السيولة', en: 'liquidity', tr: 'likidite', cat: 'analysis' },
  // تواصل
  { ar: 'مرحباً بالجميع', en: 'Hello everyone', tr: 'Herkese merhaba', cat: 'social' },
  { ar: 'انتباه', en: 'Attention', tr: 'Dikkat', cat: 'social' },
  { ar: 'بالتوفيق', en: 'Good luck', tr: 'Bol şans', cat: 'social' },
  { ar: 'تفعيل', en: 'activation', tr: 'aktivasyon', cat: 'social' },
  { ar: 'ملاحظة', en: 'Note', tr: 'Not', cat: 'social' },
  { ar: 'المستهدف', en: 'target', tr: 'hedef', cat: 'social' },
  { ar: 'محدّث', en: 'updated', tr: 'güncellendi', cat: 'social' },
  { ar: 'تم', en: 'Done', tr: 'Tamamlandı', cat: 'social' },
  { ar: 'يُفضَّل', en: 'preferably', tr: 'tercihen', cat: 'social' },
  { ar: 'المحلل', en: 'the analyst', tr: 'analist', cat: 'social' },
  { ar: 'رسالة', en: 'message', tr: 'mesaj', cat: 'social' },
];

/** استخراج الأرقام (لحماية السلامة الرقمية): يلتقط الأعداد والكسور مع إشاراتها. */
function extractNumbers(text) {
  const m = String(text || '').match(/-?\d+(?:\.\d+)?/g) || [];
  return m.map(Number).sort((a, b) => a - b);
}

/** مطابقة متعددة الأعداد — أي اختلاف رقمي بين الأصل والترجمة يُعد فشلاً (قسم 4 من المواصفة). */
function numbersMatch(source, translated) {
  const a = extractNumbers(source), b = extractNumbers(translated);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return false;
  return true;
}

module.exports = { DEFAULT_TERMS, extractNumbers, numbersMatch };
