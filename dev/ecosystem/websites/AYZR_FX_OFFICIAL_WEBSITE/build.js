#!/usr/bin/env node
'use strict';
/**
 * مولّد الموقع الرسمي — الجولة البصرية الشاملة:
 *  - بنية لغات كاملة: ar/ en/ tr/ لكل صفحة (عناوين ووصف ومحتوى لكل لغة)
 *  - hreflang + canonical + OG لكل لغة + sitemap متعدد اللغات
 *  - قسم Experience AYZR ثلاثي الأبعاد في الرئيسية (sticky scroll + CSS 3D + لقطات حقيقية)
 *  - جذر index.html: تحويل يصون اختيار الزائر المحفوظ (الافتراضي العربية)
 *  - CMS hydration دون إعادة بناء + fallback ثابت أنيق
 * التشغيل: node build.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const OUT = __dirname;
const LANGS = ['ar', 'en', 'tr'];
const SHOTS = [
  { f: '01-home.webp', png: '01-home.png' },
  { f: '02-signals.webp', png: '02-signals.png' },
  { f: '07-ai-analysis.webp', png: '07-ai-analysis.png' },
  { f: '04-community.webp', png: '04-community.png' },
  { f: '05-profile.webp', png: '05-profile.png' },
];
const PAGES = [
  { file: 'index.html', title: { ar: 'AYZR FX — منصة تحليل الذهب الاحترافية', en: 'AYZR FX — Professional Gold Analysis Platform', tr: 'AYZR FX — Profesyonel altın analizi platformu' }, active: 'index.html', home: true },
  { file: 'about.html', title: { ar: 'عن AYZR', en: 'About AYZR', tr: 'AYZR hakkında' }, active: 'about.html' },
  { file: 'platform.html', title: { ar: 'المنصة', en: 'Platform', tr: 'Platform' }, active: 'platform.html' },
  { file: 'ai-analysis.html', title: { ar: 'التحليل الذكي AYZR AI', en: 'AYZR AI Analysis', tr: 'AYZR AI analizi' }, active: 'ai-analysis.html' },
  { file: 'human-analyst.html', title: { ar: 'المحلل البشري', en: 'Human Analyst', tr: 'İnsan analist' }, active: 'human-analyst.html' },
  { file: 'pricing.html', title: { ar: 'الأسعار — Free وPro وVIP Gold', en: 'Pricing — Free, Pro, VIP Gold', tr: 'Fiyatlar — Free, Pro, VIP Gold' }, active: 'pricing.html' },
  { file: 'academy.html', title: { ar: 'أكاديمية الذهب', en: 'Gold Academy', tr: 'Altın akademisi' }, active: 'academy.html' },
  { file: 'gold-insights.html', title: { ar: 'رؤى الذهب', en: 'Gold Insights', tr: 'Altın görüşleri' }, active: 'gold-insights.html' },
  { file: 'news.html', title: { ar: 'الأخبار', en: 'News', tr: 'Haberler' }, active: 'news.html' },
  { file: 'articles.html', title: { ar: 'المقالات التعليمية', en: 'Educational Articles', tr: 'Eğitim makaleleri' }, active: 'articles.html' },
  { file: 'security.html', title: { ar: 'الأمان والخصوصية', en: 'Security & Privacy', tr: 'Güvenlik ve gizlilik' }, active: 'security.html' },
  { file: 'help.html', title: { ar: 'مركز المساعدة', en: 'Help Center', tr: 'Yardım merkezi' }, active: 'help.html' },
  { file: 'faq.html', title: { ar: 'الأسئلة الشائعة', en: 'FAQ', tr: 'SSS' }, active: 'faq.html' },
  { file: 'contact.html', title: { ar: 'تواصل معنا', en: 'Contact us', tr: 'Bize ulaşın' }, active: 'contact.html' },
  { file: 'download.html', title: { ar: 'تحميل التطبيقات', en: 'Download Apps', tr: 'Uygulamaları indir' }, active: 'download.html' },
  { file: 'web-app.html', title: { ar: 'AYZR Web — الدخول', en: 'AYZR Web — Sign in', tr: 'AYZR Web — Giriş' }, active: 'web-app.html' },
  { file: 'status.html', title: { ar: 'حالة النظام', en: 'System Status', tr: 'Sistem durumu' }, active: 'status.html' },
  { file: 'changelog.html', title: { ar: 'سجل التغييرات', en: 'Changelog', tr: 'Değişiklik günlüğü' }, active: 'changelog.html' },
  { file: 'privacy.html', title: { ar: 'سياسة الخصوصية', en: 'Privacy Policy', tr: 'Gizlilik politikası' }, active: 'privacy.html' },
  { file: 'terms.html', title: { ar: 'شروط الخدمة', en: 'Terms of Service', tr: 'Hizmet şartları' }, active: 'terms.html' },
  { file: 'risk-disclosure.html', title: { ar: 'إفصاح المخاطر', en: 'Risk Disclosure', tr: 'Risk açıklaması' }, active: 'risk-disclosure.html' },
  { file: 'cookies.html', title: { ar: 'تفضيلات الكوكيز', en: 'Cookie Preferences', tr: 'Çerez tercihleri' }, active: 'cookies.html' },
];
const DESCS = {
  ar: 'AYZR FX — منصة تحليل الذهب والتوصيات باحترافية: تحليل ذكي، محللون بشريون، خطط Free وPro وVIP Gold.',
  en: 'AYZR FX — professional gold analysis and recommendations platform: AI analysis, human analysts, Free, Pro and VIP Gold plans.',
  tr: 'AYZR FX — profesyonel altın analizi ve öneri platformu: AI analizi, insan analistler, Free, Pro ve VIP Gold planları.',
};
/* مشاهد Experience AYZR — نصوص التسلسل الخمسة المطلوبة (قسم 3.3) */
const AX = [
  {
    img: 0,
    kicker: { ar: 'المشهد الأول', en: 'Scene one', tr: 'Birinci sahne' },
    title: { ar: 'كل ما تحتاجه لمتابعة الذهب في تجربة واحدة.', en: 'Everything you need to follow gold — in one experience.', tr: 'Her şey altını takip etmek için tek bir deneyimde.' },
    text: { ar: 'حالة السوق، التوصيات، والمحتوى التعليمي — شاشة واحدة أنيقة من تطبيق AYZR.', en: 'Market state, recommendations and education — one elegant screen of the AYZR app.', tr: 'Piyasa durumu, öneriler ve eğitim — AYZR uygulamasının şık bir ekranı.' },
  },
  {
    img: 1,
    kicker: { ar: 'المشهد الثاني', en: 'Scene two', tr: 'İkinci sahne' },
    title: { ar: 'تابع التوصيات وتحديثاتها بسهولة ووضوح.', en: 'Follow recommendations and their updates with ease.', tr: 'Önerileri ve güncellemelerini kolaylıkla takip edin.' },
    text: { ar: 'أهداف محددة، وقف خسارة واضح، وتحديثات لحظية على الشريط الزمني لكل توصية.', en: 'Clear targets, defined stop loss and live timeline updates for every signal.', tr: 'Net hedefler, tanımlı Zarar Durdur ve her öneri için canlı zaman çizelgesi.' },
  },
  {
    img: 2,
    kicker: { ar: 'المشهد الثالث', en: 'Scene three', tr: 'Üçüncü sahne' },
    title: { ar: 'استكشف قراءة السوق والسيناريوهات ومستويات الدعم والمقاومة.', en: 'Explore the market read, scenarios and support / resistance levels.', tr: 'Piyasa okumasını, senaryoları ve destek / direnç seviyelerini keşfedin.' },
    text: { ar: 'تحليل AYZR الذكي يعرض ملخص السوق وسيناريوهات بشروط تفعيل وإبطال واضحة — مع حداثة البيانات دائماً.', en: 'AYZR AI shows a market summary and scenarios with explicit activation / invalidation conditions — with data freshness always shown.', tr: 'AYZR AI, açık aktivasyon / geçersizlik koşullarıyla özet ve senaryolar sunar — veri tazeliği her zaman gösterilir.' },
  },
  {
    img: 3,
    kicker: { ar: 'المشهد الرابع', en: 'Scene four', tr: 'Dördüncü sahne' },
    title: { ar: 'تجربة تجمع بين التوصيات والتحليل والتفاعل وفق خطتك.', en: 'An experience that combines signals, analysis and community — by your plan.', tr: 'Önerileri, analizi ve topluluğu birleştiren deneyim — planınıza göre.' },
    text: { ar: 'المجتمع والتفاعل والتقدم المعروض بشفافية داخل التطبيق.', en: 'Community, interaction and progress displayed transparently inside the app.', tr: 'Topluluk, etkileşim ve şeffaf bir şekilde gösterilen ilerleme.' },
  },
  {
    img: 4,
    kicker: { ar: 'المشهد الخامس', en: 'Scene five', tr: 'Beşinci sahne' },
    title: { ar: 'ابدأ مجاناً، واختر التجربة التي تناسبك.', en: 'Start free, then pick the experience that fits you.', tr: 'Ücretsiz başlayın, size uyan deneyimi seçin.' },
    text: { ar: 'حسابك ولغتك وإعداداتك وتقدمك — كلها محفوظة في حساب AYZR واحد.', en: 'Your account, language, settings and progress — all in one AYZR account.', tr: 'Hesabınız, diliniz, ayarlarınız ve ilerlemeniz — tek AYZR hesabında.' },
  },
];

function pageBody(page) {
  if (page.home) return `
  <section class="hero"><div class="wrap hero-grid">
    <div>
      <div class="badges"><span class="pill b" id="hb1"></span><span class="pill" id="hb2"></span><span class="pill g" id="hb3"></span></div>
      <h1 id="hTitle"></h1><p class="lead" id="hSub" style="margin-top:14px"></p>
      <div class="actions"><a class="btn" id="hCta1" href="web-app.html"></a><a class="btn ghost" id="hCta2" href="web-app.html"></a><a class="btn ghost" id="hCta3" href="platform.html"></a></div>
      <div class="note" id="hNote"></div>
    </div>
    <div class="orb-stage"><div class="orb">
      <div class="ring"><span class="dot"></span></div><div class="ring"><span class="dot" style="top:auto;bottom:-4px"></span></div>
      <span class="tick t1" id="tick1"></span><span class="tick t2" id="tick2"></span>
    </div></div>
  </div></section>
  <section class="block"><div class="wrap"><div class="kicker" id="howK"></div><h2 id="howT"></h2>
    <div class="steps" style="margin-top:26px" id="howSteps"></div></div></section>
  <section class="block alt" style="padding:0"><div class="ax-section" id="axSection">
    <div class="ax-sticky"><div class="ax-inner">
      <div class="ax-copy">
        ${AX.map((s, i) => `
        <div class="ax-scene ${i === 0 ? 'on' : ''}">
          <div class="kicker"></div><h3></h3><p></p>
          <a class="ax-cta" href="web-app.html"></a>
        </div>`).join('')}
      </div>
      <div class="ax-stage">
        <div class="device-frame ax-phone">
          <div class="notch"></div>
          ${SHOTS.map((s) => `
          <div class="device-screen"><img class="screen-img" loading="lazy" decoding="async"
            src="../public/images/app-showcase/light/${s.f}" alt="" width="390" height="844"
            onerror="this.onerror=null;this.src='../public/images/app-showcase/light/${s.png}'"></div>`).join('')}
          <span class="ax-badge">XAUUSD · Live</span><span class="ax-badge g">AYZR AI</span>
          <div class="refl"></div><div class="shadow"></div>
        </div>
      </div>
      <div class="ax-progress">${AX.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>
    </div></div>
    <div class="ax-carousel" aria-label="app screens">
      ${SHOTS.map((s) => `<img loading="lazy" decoding="async" src="../public/images/app-showcase/light/${s.f}" alt="" width="390" height="844" onerror="this.onerror=null;this.src='../public/images/app-showcase/light/${s.png}'">`).join('')}
    </div>
  </div></section>
  <section class="block"><div class="wrap"><div class="kicker" id="aiK"></div><h2 id="aiT"></h2><p class="lead" id="aiD" style="margin-top:12px"></p>
    <div class="cards c2" style="margin-top:26px" id="aiCards"></div>
    <div class="row" style="margin-top:22px"><a class="btn" href="ai-analysis.html" id="aiMore"></a></div></div></section>
  <section class="block alt"><div class="wrap"><div class="kicker" id="huK"></div><h2 id="huT"></h2><p class="lead" id="huD" style="margin-top:12px"></p>
    <div class="cards c2" style="margin-top:26px" id="huCards"></div></div></section>
  <section class="block"><div class="wrap"><div class="kicker" id="prK"></div><h2 id="prT"></h2><p class="lead" id="prD" style="margin-top:12px"></p>
    <div class="cards c3" style="margin-top:26px" id="pricingGrid"></div>
    <div class="muted" style="margin-top:14px" id="prNote"></div></div></section>
  <section class="block alt"><div class="wrap"><div class="kicker" id="trK"></div><h2 id="trT"></h2><p class="lead" id="trD" style="margin-top:12px"></p>
    <div class="cards c2" style="margin-top:26px" id="trCards"></div></div></section>
  <section class="block" style="text-align:center"><div class="wrap"><h2 id="cT"></h2><p class="lead" style="margin:10px auto 22px" id="cD"></p>
    <div class="row" style="justify-content:center"><a class="btn gold" href="web-app.html" id="cB1"></a><a class="btn ghost" href="web-app.html" id="cB2"></a></div></div></section>`;
  const simple = {
    'about.html': '<div class="content"><p id="p1"></p><p id="p2"></p></div>',
    'platform.html': '<div class="content" id="platformCards"></div>',
    'ai-analysis.html': '<div class="content"><p id="aiD2"></p><div class="cards c2" id="aiCards2" style="margin-top:20px"></div><p class="muted" style="margin-top:16px" id="aiNote"></p></div>',
    'human-analyst.html': '<div class="content"><p id="huD2"></p><div class="cards c2" id="huCards2" style="margin-top:20px"></div></div>',
    'security.html': '<div class="content"><p id="trD2"></p><div class="cards c2" id="trCards2" style="margin-top:20px"></div></div>',
    'pricing.html': '<div class="content"><p class="lead" id="prD2"></p><div class="cards c3" style="margin-top:24px" id="pricingGrid2"></div><div class="muted" style="margin-top:14px" id="prNote2"></div></div>',
    'contact.html': '<div class="content" style="max-width:560px"><form id="contactForm"><div class="f"><label id="lbN"></label><input required></div><div class="f"><label id="lbE"></label><input type="email" required></div><div class="f"><label id="lbM"></label><textarea rows="4" required></textarea></div><button class="btn" id="btnS"></button><p class="muted" id="contactOk" style="display:none;margin-top:12px"></p></form></div>',
    'web-app.html': '<div class="content" style="max-width:640px"><p class="lead" id="loginP"></p><div class="row" style="margin-top:18px"><a class="btn" href="../index.html" id="openWeb"></a><a class="btn ghost" href="download.html" id="dlBtn"></a></div><p class="muted" style="margin-top:14px" id="webNote"></p></div>',
    'status.html': '<div class="content"><h3 id="stT"></h3><p class="muted" id="stAll"></p><table style="margin-top:16px"><thead><tr><th>Service</th><th>State</th></tr></thead><tbody id="statusList"></tbody></table><button class="btn sm" id="statusCheck" style="margin-top:14px"></button></div>',
  };
  if (simple[page.file]) return simple[page.file];
  const lists = {
    'academy.html': 'articles', 'articles.html': 'articles', 'gold-insights.html': 'articles',
    'news.html': 'news', 'faq.html': 'faq', 'changelog.html': 'changelog', 'help.html': 'faq',
  };
  const kind = lists[page.file] || 'articles';
  return `<div class="content"><div class="list" id="cmsList" data-kind="${kind}"></div>
  <p class="muted" id="cmsFallback" style="display:none"></p></div>`;
}

const T = {
  ar: {
    homeTitle: 'منصة تحليل الذهب الاحترافية', homeSub: 'تحليل ذكي وخبرة بشرية في مكان واحد: رؤى سوق، توصيات منظمة بإدارة مخاطر صارمة، وتحديثات لحظية بلغتك.',
    badges: ['تحليل ذهب باحترافية', 'AI + محلل بشري', 'Free · Pro · VIP Gold'],
    ctas: ['ابدأ مجاناً', 'استخدم AYZR Web', 'استكشف المنصة'],
    note: 'التداول يحمل مخاطر — لا أرباح مضمونة ولا ادعاءات دقة.', tick1: 'XAUUSD · Live', tick2: 'AI Analysis',
    axTitle: 'تجربة AYZR', axCta: 'جرّب التطبيق الآن — ابدأ مجاناً',
    aiCta: 'اكتشف التحليل الذكي', aiNote: 'التحليلات المنشورة يراجعها المحلل قبل النشر — لا توصيات تلقائية ولا ادعاءات دقة.',
    pricingNote: 'الأسعار تُدار مركزياً وتتحدث تلقائياً من لوحة المالك.',
    loginP: 'استخدم AYZR من المتصفح مباشرة — نفس حسابك وتوصياتك وتحديثاتك اللحظية.', openWeb: 'افتح AYZR Web', dlBtn: 'حمّل تطبيق الهاتف',
    statusCheck: 'تحقق الآن', stAll: 'كل الخدمات تعمل', stT: 'حالة النظام',
    contact: { name: 'الاسم', email: 'البريد', msg: 'رسالتك', send: 'إرسال', sent: 'شكراً! سنعود إليك.' },
    eduD: 'مقالات تعليمية ومصطلحات ومفاهيم التحليل — مفتوحة للجميع دون اشتراك.',
  },
  en: {
    homeTitle: 'The professional way to analyze gold', homeSub: 'Intelligent analysis and human expertise in one place: market insights, structured recommendations with strict risk management, and live updates in your language.',
    badges: ['Professional gold analysis', 'AI + human analysts', 'Free · Pro · VIP Gold'],
    ctas: ['Start free', 'Use AYZR Web', 'Explore the platform'],
    note: 'Trading involves risk — no guaranteed profits or accuracy claims.', tick1: 'XAUUSD · Live', tick2: 'AI Analysis',
    axTitle: 'Experience AYZR', axCta: 'Try the app now — start free',
    aiCta: 'Discover the AI analysis', aiNote: 'Published analyses are reviewed by the analyst before release — no automated signals, no accuracy claims.',
    pricingNote: 'Prices are managed centrally and update automatically from the owner console.',
    loginP: 'Use AYZR right in the browser — the same account, signals and live updates.', openWeb: 'Open AYZR Web', dlBtn: 'Get the mobile app',
    statusCheck: 'Check now', stAll: 'All systems operational', stT: 'System Status',
    contact: { name: 'Name', email: 'Email', msg: 'Your message', send: 'Send', sent: 'Thank you! We will get back to you.' },
    eduD: 'Educational articles, glossary and analysis concepts — open to everyone, no subscription required.',
  },
  tr: {
    homeTitle: 'Altın analizi profesyonel yolu', homeSub: 'Akıllı analiz ve insan uzmanlığı tek yerde: piyasa görüşleri, sıkı risk yönetimli yapılandırılmış öneriler ve dilinizde canlı güncellemeler.',
    badges: ['Profesyonel altın analizi', 'AI + insan analistler', 'Free · Pro · VIP Gold'],
    ctas: ['Ücretsiz başla', 'AYZR Web kullan', 'Platformu keşfet'],
    note: 'İşlem risk içerir — garantili kâr veya doğruluk iddiası yoktur.', tick1: 'XAUUSD · Canlı', tick2: 'AI analizi',
    axTitle: 'AYZR deneyimi', axCta: 'Uygulamayı şimdi deneyin — ücretsiz başlayın',
    aiCta: 'AI analizini keşfedin', aiNote: 'Yayınlanan analizler yayınlanmadan önce analist tarafından onaylanır — otomatik sinyal yok, doğruluk iddiası yok.',
    pricingNote: 'Fiyatlar merkezden yönetilir ve sahip konsolundan otomatik güncellenir.',
    loginP: 'AYZR\u2019yi doğrudan tarayıcıda kullanın — aynı hesap, öneriler ve canlı güncellemeler.', openWeb: 'AYZR Web\u2019i aç', dlBtn: 'Mobil uygulamayı indir',
    statusCheck: 'Şimdi kontrol et', stAll: 'Tüm sistemler çalışıyor', stT: 'Sistem durumu',
    contact: { name: 'Ad', email: 'E-posta', msg: 'Mesajınız', send: 'Gönder', sent: 'Teşekkürler! Size döneceğiz.' },
    eduD: 'Eğitim makaleleri, sözlük ve analiz kavramları — herkese açık, abonelik gerekmez.',
  },
};

function render(page, lang) {
  const T0 = T[lang];
  const title = page.title[lang];
  const desc = DESCS[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const base = '../';
  const canonical = 'https://ayzr.app/' + (lang === 'ar' ? '' : lang + '/') + (page.file === 'index.html' ? '' : page.file);
  const hreflang = LANGS.map((l) => {
    const u = 'https://ayzr.app/' + (l === 'ar' ? '' : l + '/') + (page.file === 'index.html' ? '' : page.file);
    return `<link rel="alternate" hreflang="${l}" href="${u}">`;
  }).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${canonical}">`;
  const ogLocale = { ar: 'ar_AR', en: 'en_US', tr: 'tr_TR' }[lang];
  const axScenesJson = JSON.stringify(AX);
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}" data-theme="dark">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
${hreflang}
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:type" content="website"><meta property="og:site_name" content="AYZR FX">
<meta property="og:locale" content="${ogLocale}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0a1230">
<link rel="icon" href="${base}assets/favicon.svg">
<link rel="stylesheet" href="${base}assets/site.css">
${page.home ? `<link rel="stylesheet" href="${base}assets/showcase.css">` : ''}
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"AYZR FX","url":"https://ayzr.app","description":"${desc}"}</script>
</head>
<body>
<header class="site-head" id="siteHeader"></header>
<main id="pageBody">${pageBody(page)}</main>
<footer class="site" id="siteFooter"></footer>
<div class="toast" id="siteToast"></div>
<script>window.AYZR_LANG='${lang}';window.AYZR_PAGE_FILE='${page.file}';window.AYZR_AX=${axScenesJson};window.AYZR_T=${JSON.stringify(T[lang])};</script>
<script src="${base}assets/site.js"></script>
${page.home ? `<script src="${base}assets/showcase.js"></script>` : ''}
<script>
  AYZR_PAGE('${page.active}', function(){ return ''; });
  AYZR_FILL(window.AYZR_PAGE_FILE);
</script>
</body></html>`;
}

/* الجذر: تحويل يصون اختيار الزائر المحفوظ */
const ROOT_REDIRECT = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AYZR FX</title><link rel="canonical" href="https://ayzr.app/">
<link rel="alternate" hreflang="ar" href="https://ayzr.app/"><link rel="alternate" hreflang="en" href="https://ayzr.app/en/"><link rel="alternate" hreflang="tr" href="https://ayzr.app/tr/"><link rel="alternate" hreflang="x-default" href="https://ayzr.app/">
<script>
(function () {
  var saved = null;
  try { saved = localStorage.getItem('ayzr_lang'); } catch (e) {}
  var lang = ['ar', 'en', 'tr'].indexOf(saved) >= 0 ? saved : 'ar';
  location.replace(lang === 'ar' ? 'ar/index.html' : lang + '/index.html');
})();
</script></head>
<body><noscript><a href="ar/index.html">العربية</a> · <a href="en/index.html">English</a> · <a href="tr/index.html">Türkçe</a></noscript>
<p style="font-family:sans-serif;padding:20px"><a href="ar/index.html">العربية</a> · <a href="en/index.html">English</a> · <a href="tr/index.html">Türkçe</a></p></body></html>`;

let count = 0;
for (const lang of LANGS) {
  const dirp = path.join(OUT, lang);
  fs.mkdirSync(dirp, { recursive: true });
  for (const page of PAGES) {
    fs.writeFileSync(path.join(dirp, page.file), render(page, lang));
    count++;
  }
}
fs.writeFileSync(path.join(OUT, 'index.html'), ROOT_REDIRECT);
const base = 'https://ayzr.app/';
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${PAGES.map((p) => {
  const alts = LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${base}${l === 'ar' ? '' : l + '/'}${p.file === 'index.html' ? '' : p.file}"/>`).join('\n');
  return `  <url>\n    <loc>${base}${p.file === 'index.html' ? '' : p.file}</loc>\n${alts}\n    <changefreq>weekly</changefreq>\n  </url>`;
}).join('\n')}
</urlset>`;
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), sm);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
console.log('WEBSITE BUILD OK — lang pages:', count, '(22×3) + root redirect + multilingual sitemap');
