import type { Locale } from "./i18n";

/**
 * Terminal-only strings. Kept separate from `dictionaries.ts` (the marketing
 * site copy) so the two surfaces can evolve independently.
 */
export type TerminalDict = {
  meta: { title: string; description: string };
  brand: { name: string; sub: string };
  status: { live: string; snapshot: string; connecting: string; error: string; updated: string; source: string; marketOpen: string; marketClosed: string; stale: string };
  tf: { label: string; "5m": string; "15m": string; "1h": string; "4h": string; "1d": string };
  ind: { ema: string; volume: string; rsi: string; macd: string; zones: string; liquidity: string; sessions: string; toolbar: string };
  chart: { title: string; zoomIn: string; zoomOut: string; zoomReset: string; fullscreen: string; empty: string; a11y: string; legendCandles: string; legendSupport: string; legendResistance: string; legendLiquidity: string; legendPrice: string; legendSession: string; hovering: string; live: string; hint: string };
  panels: {
    instrument: string;
    quote: string;
    levels: string;
    setup: string;
    calc: string;
    readings: string;
    sources: string;
    tape: string;
    about: string;
  };
  quote: { bid: string; ask: string; spread: string; high: string; low: string; dayRange: string; change: string };
  levels: { support: string; resistance: string; touches: string; strength: string; distance: string; none: string };
  setup: { direction: string; entry: string; stop: string; tp1: string; tp2: string; tp3: string; rr: string; confidence: string; factors: string; invalidation: string; session: string; bias: string; score: string; long: string; short: string; neutral: string };
  calc: { title: string; balance: string; risk: string; entry: string; stop: string; lots: string; riskAmount: string; positionSize: string; perPip: string; note: string };
  readings: { atr: string; session: string; bias: string; price: string; ema21: string; ema50: string; note: string };
  sources: { name: string; status: string; latency: string; ok: string; degraded: string };
  common: { retry: string; loading: string; of: string; last: string; close: string };
  footer: { disclaimer: string; rights: string; backToSite: string };
};

const en: TerminalDict = {
  meta: {
    title: "Astra Terminal — XAUUSD",
    description: "Astra Trading terminal: live gold (XAU/USD) candlesticks, support/resistance, liquidity, rule-based setups. Analysis, not advice.",
  },
  brand: { name: "Astra Terminal", sub: "AI ASTRA AGENCY" },
  status: { live: "LIVE", snapshot: "SNAPSHOT", connecting: "CONNECTING", error: "OFFLINE", updated: "updated {t} UTC", source: "src {s}", marketOpen: "MARKET OPEN", marketClosed: "MARKET CLOSED", stale: "stale quote" },
  tf: { label: "Timeframe", "5m": "5m", "15m": "15m", "1h": "1H", "4h": "4H", "1d": "1D" },
  ind: { ema: "EMA", volume: "VOL", rsi: "RSI", macd: "MACD", zones: "S/R", liquidity: "LIQ", sessions: "SESSIONS", toolbar: "Chart tools" },
  chart: { title: "XAUUSD · Gold / US Dollar", zoomIn: "Zoom in", zoomOut: "Zoom out", zoomReset: "Reset zoom", fullscreen: "Fullscreen", empty: "No data for this timeframe.", a11y: "XAUUSD candlestick chart with support, resistance and liquidity levels", legendCandles: "Candles", legendSupport: "Support", legendResistance: "Resistance", legendLiquidity: "Liquidity", legendPrice: "Last", legendSession: "Session", hovering: "HOVER", live: "LIVE", hint: "Scroll to zoom · drag to pan · double-click to reset" },
  panels: { instrument: "Instrument", quote: "Quote", levels: "Key levels", setup: "AI setup", calc: "Position size", readings: "Readings", sources: "Data sources", tape: "Session tape", about: "Method" },
  quote: { bid: "Bid", ask: "Ask", spread: "Spread", high: "High", low: "Low", dayRange: "Day range", change: "Chg" },
  levels: { support: "Support", resistance: "Resistance", touches: "touches", strength: "strength", distance: "dist", none: "none" },
  setup: { direction: "Direction", entry: "Entry", stop: "Stop", tp1: "TP1", tp2: "TP2", tp3: "TP3", rr: "R:R", confidence: "Confidence", factors: "Factors", invalidation: "Invalidation", session: "Session", bias: "Bias", score: "Score", long: "LONG", short: "SHORT", neutral: "NEUTRAL" },
  calc: { title: "Position size", balance: "Balance", risk: "Risk %", entry: "Entry", stop: "Stop", lots: "Lots", riskAmount: "Risk", positionSize: "Notional", perPip: "Per 0.01", note: "Estimates only — verify with your broker." },
  readings: { atr: "ATR", session: "Session", bias: "Bias", price: "Price", ema21: "EMA 21", ema50: "EMA 50", note: "Session" },
  sources: { name: "Source", status: "Status", latency: "Latency", ok: "OK", degraded: "DEGRADED" },
  common: { retry: "Retry", loading: "Loading", of: "of", last: "Last", close: "Close" },
  footer: { disclaimer: "Analysis only — not investment advice. Trading gold carries substantial risk.", rights: "All rights reserved.", backToSite: "Company site" },
};

const ar: TerminalDict = {
  meta: {
    title: "أسترا تيرمينال — XAUUSD",
    description: "منصة أسترا للتداول: شمعات الذهب (XAU/USD) الحية، الدعم والمقاومة، السيولة، وإعدادات مبنية على قواعد. تحليل وليس نصيحة.",
  },
  brand: { name: "أسترا تيرمينال", sub: "AI ASTRA AGENCY" },
  status: { live: "مباشر", snapshot: "لقطة", connecting: "جارٍ الاتصال", error: "غير متصل", updated: "آخر تحديث {t} UTC", source: "المصدر {s}", marketOpen: "السوق مفتوح", marketClosed: "السوق مغلق", stale: "سعر قديم" },
  tf: { label: "الإطار الزمني", "5m": "٥د", "15m": "١٥د", "1h": "س١", "4h": "س٤", "1d": "ي١" },
  ind: { ema: "متوسط", volume: "حجم", rsi: "RSI", macd: "MACD", zones: "د/م", liquidity: "سيولة", sessions: "الجلسات", toolbar: "أدوات الرسم" },
  chart: { title: "XAUUSD · ذهب / دولار", zoomIn: "تكبير", zoomOut: "تصغير", zoomReset: "إعادة الضبط", fullscreen: "ملء الشاشة", empty: "لا توجد بيانات لهذا الإطار.", a11y: "رسم شمعات XAUUSD مع الدعم والمقاومة ومستويات السيولة", legendCandles: "الشمعات", legendSupport: "دعم", legendResistance: "مقاومة", legendLiquidity: "سيولة", legendPrice: "الأخير", legendSession: "الجلسة", hovering: "تحت المؤشر", live: "مباشر", hint: "عجلة الفأرة للتكبير · اسحب للتحريك · نقر مزدوج لإعادة الضبط" },
  panels: { instrument: "الأداة", quote: "التسعير", levels: "المستويات المفتاحية", setup: "إعداد الذكاء الاصطناعي", calc: "حجم الصفقة", readings: "القراءات", sources: "مصادر البيانات", tape: "شريط الجلسة", about: "المنهجية" },
  quote: { bid: "شراء", ask: "بيع", spread: "الفرق", high: "أعلى", low: "أدنى", dayRange: "مدى اليوم", change: "التغير" },
  levels: { support: "دعم", resistance: "مقاومة", touches: "لمسات", strength: "قوة", distance: "المسافة", none: "لا يوجد" },
  setup: { direction: "الاتجاه", entry: "الدخول", stop: "الوقف", tp1: "هدف١", tp2: "هدف٢", tp3: "هدف٣", rr: "مخاطرة/عائد", confidence: "الثقة", factors: "العوامل", invalidation: "إبطال", session: "الجلسة", bias: "الميل", score: "النتيجة", long: "شراء", short: "بيع", neutral: "محايد" },
  calc: { title: "حجم الصفقة", balance: "الرصيد", risk: "المخاطرة %", entry: "الدخول", stop: "الوقف", lots: "اللوت", riskAmount: "المخاطرة", positionSize: "القيمة", perPip: "لكل ٠٫٠١", note: "تقديرات فقط — تحقق مع وسيطك." },
  readings: { atr: "ATR", session: "الجلسة", bias: "الميل", price: "السعر", ema21: "متوسط ٢١", ema50: "متوسط ٥٠", note: "الجلسة" },
  sources: { name: "المصدر", status: "الحالة", latency: "الاستجابة", ok: "جيد", degraded: "متعثر" },
  common: { retry: "إعادة المحاولة", loading: "جارٍ التحميل", of: "من", last: "الأخير", close: "الإغلاق" },
  footer: { disclaimer: "تحليل فقط — ليس نصيحة استثمارية. تداول الذهب يحمل مخاطر كبيرة.", rights: "جميع الحقوق محفوظة.", backToSite: "موقع الشركة" },
};

const tr: TerminalDict = {
  meta: {
    title: "Astra Terminal — XAUUSD",
    description: "Astra Trading terminali: canlı altın (XAU/USD) mum grafikleri, destek/direnç, likidite ve kural tabanlı kurulumlar. Analiz, yatırım tavsiyesi değildir.",
  },
  brand: { name: "Astra Terminal", sub: "AI ASTRA AGENCY" },
  status: { live: "CANLI", snapshot: "ANLIK GÖRÜNTÜ", connecting: "BAĞLANIYOR", error: "ÇEVRİMDIŞI", updated: "güncellendi {t} UTC", source: "kaynak {s}", marketOpen: "PİYASA AÇIK", marketClosed: "PİYASA KAPALI", stale: "eski fiyat" },
  tf: { label: "Zaman dilimi", "5m": "5d", "15m": "15d", "1h": "1S", "4h": "4S", "1d": "1G" },
  ind: { ema: "EMA", volume: "HACİM", rsi: "RSI", macd: "MACD", zones: "D/D", liquidity: "LİK", sessions: "SEANS", toolbar: "Grafik araçları" },
  chart: { title: "XAUUSD · Altın / Dolar", zoomIn: "Yakınlaştır", zoomOut: "Uzaklaştır", zoomReset: "Sıfırla", fullscreen: "Tam ekran", empty: "Bu zaman dilimi için veri yok.", a11y: "XAUUSD mum grafiği, destek, direnç ve likidite seviyeleriyle", legendCandles: "Mumlar", legendSupport: "Destek", legendResistance: "Direnç", legendLiquidity: "Likidite", legendPrice: "Son", legendSession: "Seans", hovering: "İMLEÇ", live: "CANLI", hint: "Yakınlaştırmak için kaydır · taşımak için sürükle · sıfırlamak için çift tıkla" },
  panels: { instrument: "Enstrüman", quote: "Kotasyon", levels: "Kilit seviyeler", setup: "AI kurulumu", calc: "Pozisyon boyutu", readings: "Okumalar", sources: "Veri kaynakları", tape: "Seans bandı", about: "Yöntem" },
  quote: { bid: "Alış", ask: "Satış", spread: "Fark", high: "Yüksek", low: "Düşük", dayRange: "Gün aralığı", change: "Değ." },
  levels: { support: "Destek", resistance: "Direnç", touches: "temas", strength: "güç", distance: "mesafe", none: "yok" },
  setup: { direction: "Yön", entry: "Giriş", stop: "Stop", tp1: "H1", tp2: "H2", tp3: "H3", rr: "R:R", confidence: "Güven", factors: "Faktörler", invalidation: "Geçersizlik", session: "Seans", bias: "Eğilim", score: "Skor", long: "ALIŞ", short: "SATIŞ", neutral: "NÖTR" },
  calc: { title: "Pozisyon boyutu", balance: "Bakiye", risk: "Risk %", entry: "Giriş", stop: "Stop", lots: "Lot", riskAmount: "Risk", positionSize: "Değer", perPip: "0,01 başına", note: "Yalnızca tahmin — brokerinizle doğrulayın." },
  readings: { atr: "ATR", session: "Seans", bias: "Eğilim", price: "Fiyat", ema21: "EMA 21", ema50: "EMA 50", note: "Seans" },
  sources: { name: "Kaynak", status: "Durum", latency: "Gecikme", ok: "TAMAM", degraded: "ZAYIF" },
  common: { retry: "Yenile", loading: "Yükleniyor", of: "/", last: "Son", close: "Kapanış" },
  footer: { disclaimer: "Yalnızca analiz — yatırım tavsiyesi değildir. Altın ticareti önemli risk taşır.", rights: "Tüm hakları saklıdır.", backToSite: "Şirket sitesi" },
};

export const TERMINAL_DICTS: Record<Locale, TerminalDict> = { en, ar, tr };

export function getTerminalDict(l: Locale): TerminalDict {
  return TERMINAL_DICTS[l] ?? en;
}
