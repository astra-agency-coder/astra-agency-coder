/* ============================================================
   AYZR FX Official Website — engine (أمر التنفيذ قسم 4)
   i18n 3 لغات · RTL/LTR · CMS hydration من /public/cms (تحديث دون إعادة بناء)
   تمريرreveal · reduced-motion · بلا بيانات وهمية (الأسعار من الإعدادات المركزية)
   ============================================================ */
'use strict';
const QS = new URLSearchParams(location.search);
const API = QS.get('api') || window.AYZR_API || '';
let CMS = null;
const state = { lang: window.AYZR_LANG || 'ar', theme: localStorage.getItem('ayzr_theme') || 'dark' };

/* ---------- i18n ---------- */
const I18N = {
  ar: {
    nav: { home: 'الرئيسية', platform: 'المنصة', ai: 'التحليل الذكي', pricing: 'الأسعار', academy: 'الأكاديمية', insights: 'رؤى الذهب', about: 'عن AYZR', login: 'تسجيل الدخول', start: 'ابدأ مجاناً', web: 'استخدم AYZR Web', more: 'المزيد' },
    hero: { badge1: 'تحليل ذهب باحترافية', badge2: 'AI + محلل بشري', badge3: 'Free · Pro · VIP Gold', title: 'منصة تحليل <span class="gold">الذهب</span> الاحترافية', sub: 'AYZR يجمع التحليل الذكي والخبرة البشرية في مكان واحد: رؤى سوق، توصيات منظمة بإدارة مخاطر صارمة، وتحديثات لحظية بلغتك.', cta1: 'ابدأ مجاناً', cta2: 'استخدم AYZR Web', cta3: 'تعرّف على المنصة', note: 'التداول يحمل مخاطر — لا أرباح مضمونة ولا ادعاءات دقة.' },
    tick1: 'XAUUSD · Live', tick2: 'AI Analysis',
    how: { k: 'كيف يعمل AYZR', t: 'من الزائر إلى متداول منظّم في 6 خطوات', s: [['ابدأ مجاناً', 'دخول فوري دون بريد إلكتروني — صلاحيات Free كاملة.'], ['تابع الذهب', 'أخبار ومحتوى تعليمي مفتوح للجميع.'], ['شاهد التحليلات', 'تحليل AI والتوصيات حسب خطتك.'], ['اختر خطتك', 'Free أو Pro أو VIP Gold — من داخل التطبيق.'], ['تلقَّ التحديثات', 'تنبيهات بلغتك: الأهداف، التأمين، الإغلاق.'], ['من أي مكان', 'تطبيق الهاتف أو نسخة الويب الكاملة.']] },
    ai: { k: 'AYZR AI', t: 'تحليل ذكي مبني على بيانات حقيقية', d: 'ملخص السوق، الاتجاه، الدعم والمقاومة، الزخم والتذبذب، وسيناريوهات بشروط تفعيل وإبطال واضحة — مع إظهار حداثة البيانات دائماً.', f: [['ملخص السوق', 'صورة سريعة لحركة الذهب اليوم.'], ['السيناريوهات', 'صاعد/هابط/عرضي مع شروط التفعيل والإبطال.'], ['الشفافية', 'حداثة البيانات وجودتها معروضة — بلا ادعاءات دقة.'], ['مراجعة بشرية', 'المحلل يعتمد التحليل قبل نشره.']] },
    human: { k: 'المحلل البشري', t: 'خبرة بشرية فوق الآلة', d: 'محللون معتمدون ينشرون التوصيات ويديرونها لحظة بلحظة: تحقق الأهداف، تأمين الصفقة، التعادل والإغلاق — مع تواصل مباشر لمشتركي VIP.', f: [['توصيات منظمة', 'دخول وأهداف ووقف خسارة واضح.'], ['إدارة كاملة للدورة', 'تحديثات حية عبر WebSocket والإشعارات.'], ['تواصل VIP', 'محادثة مباشرة مع المحلل.'], ['شفافية', 'الشريط الزمني الكامل لكل توصية.']] },
    trust: { k: 'الثقة والأمان', t: 'أمانك أولوية هندسية', d: 'حماية الحسابات بجلسات وMFA للإدارة، تشفير كلمات المرور، سجل تدقيق غير قابل للتعديل، وفصل صلاحيات صارم.', f: [['حماية الحساب', 'جلسات مع Token Rotation وإبطال فوري.'], ['خصوصية', 'بياناتك لا تُشارك — سياسة موثقة.'], ['شفافية التوصيات', 'سجل زمني كامل ونتائج معلنة كما هي.'], ['مخاطر التداول', 'إفصاح واضح — التداول ينطوي على مخاطر.']] },
    pricing: { k: 'الأسعار', t: 'خطط واضحة — بلا مفاجآت', d: 'الخطط المعتمدة: Free وPro وVIP Gold. الأسعار تُدار مركزياً وتتحدث تلقائياً من لوحة المالك.', month: '/ شهرياً', choose: 'ابدأ الآن', pop: 'الأشهر', loadErr: 'تعذر جلب الأسعار الآن — افتح التطبيق لعرضها' },
    edu: { k: 'الأكاديمية', t: 'تعلّم الذهب من الصفر', d: 'مقالات تعليمية ومصطلحات ومفاهيم التحليل — مفتوحة للجميع دون اشتراك.' },
    news: { k: 'الأخبار والرؤى', t: 'رؤى الذهب والأخبار' },
    cta: { t: 'ابدأ رحلتك مع الذهب اليوم', d: 'دخول مجاني فوري — وترقية سلسة متى قررت.', b1: 'ابدأ مجاناً', b2: 'AYZR Web' },
    foot: { product: 'المنصة', company: 'الشركة', legal: 'قانوني', about: 'عن AYZR', platform: 'المنصة', ai: 'التحليل الذكي', pricing: 'الأسعار', academy: 'الأكاديمية', news: 'الأخبار', security: 'الأمان', help: 'المساعدة', faq: 'الأسئلة الشائعة', contact: 'تواصل', download: 'التحميل', status: 'حالة النظام', changelog: 'سجل التغييرات', privacy: 'الخصوصية', terms: 'الشروط', risk: 'إفصاح المخاطر', cookies: 'الكوكيز', rights: 'جميع الحقوق محفوظة.', riskNote: 'التداول في الذهب والاشتقاقات ينطوي على مخاطر عالية وقد يؤدي لخسارة رأس المال. AYZR منصة تحليل وتعليم وليست مستشاراً مالياً.' },
    status: { t: 'حالة النظام', allOk: 'كل الخدمات تعمل', api: 'API المركزي', gold: 'بيانات الذهب', ws: 'WebSocket الحي', notif: 'الإشعارات', check: 'تحقق الآن' },
    contact: { t: 'تواصل معنا', name: 'الاسم', email: 'البريد', msg: 'رسالتك', send: 'إرسال', sent: 'شكراً! سنعود إليك.' },
    login: 'تسجيل الدخول عبر التطبيق أو Web App — هذا الموقع للتعريف والمحتوى.',
    langNames: { ar: 'العربية', en: 'English', tr: 'Türkçe' },
  },
  en: {
    nav: { home: 'Home', platform: 'Platform', ai: 'AI Analysis', pricing: 'Pricing', academy: 'Academy', insights: 'Gold Insights', about: 'About AYZR', login: 'Sign in', start: 'Start free', web: 'Use AYZR Web', more: 'More' },
    hero: { badge1: 'Professional gold analysis', badge2: 'AI + human analysts', badge3: 'Free · Pro · VIP Gold', title: 'The professional way to analyze <span class="gold">gold</span>', sub: 'AYZR combines intelligent analysis and human expertise: market insights, structured recommendations with strict risk management, and live updates in your language.', cta1: 'Start free', cta2: 'Use AYZR Web', cta3: 'Explore the platform', note: 'Trading involves risk — no guaranteed profits or accuracy claims.' },
    tick1: 'XAUUSD · Live', tick2: 'AI Analysis',
    how: { k: 'How AYZR works', t: 'From visitor to structured trader in 6 steps', s: [['Start free', 'Instant guest access — full Free tier.'], ['Follow gold', 'News and education open to everyone.'], ['See the analysis', 'AI analysis and recommendations by plan.'], ['Pick your plan', 'Free, Pro or VIP Gold — inside the app.'], ['Get updates', 'Alerts in your language: targets, security, closes.'], ['Anywhere', 'Mobile app or the full web app.']] },
    ai: { k: 'AYZR AI', t: 'Intelligent analysis on real data', d: 'Market summary, trend, support & resistance, momentum and volatility, plus scenarios with explicit activation and invalidation conditions — with data freshness always shown.', f: [['Market summary', 'A quick picture of today’s gold action.'], ['Scenarios', 'Bullish / bearish / neutral with conditions.'], ['Transparency', 'Data freshness and quality displayed — no accuracy claims.'], ['Human review', 'The analyst approves before publishing.']] },
    human: { k: 'Human analyst', t: 'Human expertise on top of the machine', d: 'Certified analysts publish and manage recommendations in real time: target hits, trade securing, break-even and closes — with direct chat for VIP members.', f: [['Structured signals', 'Clear entry, targets and stop loss.'], ['Full lifecycle', 'Live updates over WebSocket and notifications.'], ['VIP chat', 'Direct line to the analyst.'], ['Transparency', 'Full timeline for every recommendation.']] },
    trust: { k: 'Trust & Security', t: 'Your security is an engineering priority', d: 'Account protection with sessions and MFA for staff, hashed passwords, an immutable audit chain, and strict permission separation.', f: [['Account protection', 'Sessions with token rotation and instant revocation.'], ['Privacy', 'Your data is never shared — documented policy.'], ['Signal transparency', 'Complete timeline with honest results.'], ['Trading risk', 'Clear disclosure — trading involves risk.']] },
    pricing: { k: 'Pricing', t: 'Clear plans — no surprises', d: 'Approved plans: Free, Pro and VIP Gold. Prices are managed centrally and update automatically from the owner console.', month: '/ month', choose: 'Get started', pop: 'Popular', loadErr: 'Could not load prices right now — open the app to see them' },
    edu: { k: 'Academy', t: 'Learn gold from scratch', d: 'Educational articles, glossary and analysis concepts — open to everyone, no subscription required.' },
    news: { k: 'News & Insights', t: 'Gold insights and news' },
    cta: { t: 'Start your gold journey today', d: 'Instant free access — and a smooth upgrade whenever you decide.', b1: 'Start free', b2: 'AYZR Web' },
    foot: { product: 'Product', company: 'Company', legal: 'Legal', about: 'About AYZR', platform: 'Platform', ai: 'AI Analysis', pricing: 'Pricing', academy: 'Academy', news: 'News', security: 'Security', help: 'Help Center', faq: 'FAQ', contact: 'Contact', download: 'Download', status: 'System Status', changelog: 'Changelog', privacy: 'Privacy Policy', terms: 'Terms of Service', risk: 'Risk Disclosure', cookies: 'Cookie Preferences', rights: 'All rights reserved.', riskNote: 'Gold trading and derivatives carry a high level of risk and may result in capital loss. AYZR is an analysis and education platform, not a financial advisor.' },
    status: { t: 'System Status', allOk: 'All systems operational', api: 'Central API', gold: 'Gold data feed', ws: 'Live WebSocket', notif: 'Notifications', check: 'Check now' },
    contact: { t: 'Contact us', name: 'Name', email: 'Email', msg: 'Your message', send: 'Send', sent: 'Thank you! We will get back to you.' },
    login: 'Sign in via the mobile app or the Web App — this website is for information and content.',
    langNames: { ar: 'العربية', en: 'English', tr: 'Türkçe' },
  },
  tr: {
    nav: { home: 'Ana sayfa', platform: 'Platform', ai: 'AI analizi', pricing: 'Fiyatlar', academy: 'Akademi', insights: 'Altın görüşleri', about: 'AYZR hakkında', login: 'Giriş', start: 'Ücretsiz başla', web: 'AYZR Web kullan', more: 'Daha fazla' },
    hero: { badge1: 'Profesyonel altın analizi', badge2: 'AI + insan analistler', badge3: 'Free · Pro · VIP Gold', title: '<span class="gold">Altın</span> analizi profesyonel yolu', sub: 'AYZR akıllı analizi ve insan uzmanlığını birleştirir: piyasa görüşleri, sıkı risk yönetimli yapılandırılmış öneriler ve dilinizde canlı güncellemeler.', cta1: 'Ücretsiz başla', cta2: 'AYZR Web kullan', cta3: 'Platformu keşfet', note: 'İşlem risk içerir — garantili kâr veya doğruluk iddiası yoktur.' },
    tick1: 'XAUUSD · Canlı', tick2: 'AI analizi',
    how: { k: 'AYZR nasıl çalışır', t: 'Ziyaretçiden yapılandırılmış yatırımcıya 6 adım', s: [['Ücretsiz başla', 'Misafir girişi — tam Free üyelik.'], ['Altını takip et', 'Haber ve eğitim herkese açık.'], ['Analizleri gör', 'Planınıza göre AI analizi ve öneriler.'], ['Planınızı seçin', 'Free, Pro veya VIP Gold — uygulama içinde.'], ['Güncellemeleri alın', 'Dilinizde uyarılar: hedefler, güvence, kapanış.'], ['Her yerden', 'Mobil uygulama veya tam web uygulaması.']] },
    ai: { k: 'AYZR AI', t: 'Gerçek verilerle akıllı analiz', d: 'Piyasa özeti, trend, destek & direnç, momentum ve volatilite; açık aktivasyon ve geçersizlik koşullarıyla senaryolar — veri tazeliği her zaman gösterilir.', f: [['Piyasa özeti', 'Günün altın hareketine hızlı bakış.'], ['Senaryolar', 'Yükseliş / düşüş / yatay koşullarla.'], ['Şeffaflık', 'Veri tazeliği ve kalitesi gösterilir — doğruluk iddiası yok.'], ['İnsan onayı', 'Analist yayınlamadan önce onaylar.']] },
    human: { k: 'İnsan analist', t: 'Makinenin üzerinde insan uzmanlığı', d: 'Sertifikalı analistler gerçek zamanlı öneri yayınlar ve yönetir: hedef gerçekleşmeleri, işlem güvencesi, başabaş ve kapanışlar — VIP üyeler için doğrudan sohbet.', f: [['Yapılandırılmış sinyaller', 'Net giriş, hedefler ve Zarar Durdur.'], ['Tam yaşam döngüsü', 'WebSocket ve bildirimlerle canlı.'], ['VIP sohbet', 'Analistle doğrudan hat.'], ['Şeffaflık', 'Her öneri için tam zaman çizelgesi.']] },
    trust: { k: 'Güven & Güvenlik', t: 'Güvenliğiniz mühendislik önceliğidir', d: 'Personel için MFA ve oturumlarla hesap koruması, karma şifreler, değiştirilemez denetim zinciri ve sıkı yetki ayrımı.', f: [['Hesap koruması', 'Token rotasyonlu oturumlar ve anında iptal.'], ['Gizlilik', 'Verileriniz paylaşılmaz — belgelenmiş politika.'], ['Sinyal şeffaflığı', 'Dürüst sonuçlarla tam zaman çizelgesi.'], ['İşlem riski', 'Net açıklama — işlem risk içerir.']] },
    pricing: { k: 'Fiyatlar', t: 'Net planlar — sürpriz yok', d: 'Onaylı planlar: Free, Pro ve VIP Gold. Fiyatlar merkezden yönetilir ve sahip konsolundan otomatik güncellenir.', month: '/ ay', choose: 'Başla', pop: 'Popüler', loadErr: 'Fiyatlar şimdi alınamadı — uygulamayı açın' },
    edu: { k: 'Akademi', t: 'Altını sıfırdan öğrenin', d: 'Eğitim makaleleri, sözlük ve analiz kavramları — herkese açık, abonelik gerekmez.' },
    news: { k: 'Haber & Görüşler', t: 'Altın görüşleri ve haberler' },
    cta: { t: 'Altın yolculuğunuza bugün başlayın', d: 'Anında ücretsiz erişim — istediğinizde sorunsuz yükseltme.', b1: 'Ücretsiz başla', b2: 'AYZR Web' },
    foot: { product: 'Ürün', company: 'Şirket', legal: 'Yasal', about: 'AYZR hakkında', platform: 'Platform', ai: 'AI analizi', pricing: 'Fiyatlar', academy: 'Akademi', news: 'Haberler', security: 'Güvenlik', help: 'Yardım merkezi', faq: 'SSS', contact: 'İletişim', download: 'İndir', status: 'Sistem durumu', changelog: 'Değişiklik günlüğü', privacy: 'Gizlilik politikası', terms: 'Hizmet şartları', risk: 'Risk açıklaması', cookies: 'Çerez tercihleri', rights: 'Tüm hakları saklıdır.', riskNote: 'Altın işlemi ve türevleri yüksek risk taşır ve sermaye kaybına yol açabilir. AYZR bir analiz ve eğitim platformudur, finansal danışman değildir.' },
    status: { t: 'Sistem durumu', allOk: 'Tüm sistemler çalışıyor', api: 'Merkez API', gold: 'Altın veri akışı', ws: 'Canlı WebSocket', notif: 'Bildirimler', check: 'Şimdi kontrol et' },
    contact: { t: 'Bize ulaşın', name: 'Ad', email: 'E-posta', msg: 'Mesajınız', send: 'Gönder', sent: 'Teşekkürler! Size döneceğiz.' },
    login: 'Mobil uygulama veya Web App ile giriş yapın — bu site tanıtım ve içerik içindir.',
    langNames: { ar: 'العربية', en: 'English', tr: 'Türkçe' },
  },
};
const t = (path) => path.split('.').reduce((o, k) => (o || {})[k], I18N[state.lang]) || path.split('.').reduce((o, k) => (o || {})[k], I18N.ar) || '';

/* ---------- CMS hydration (تحديث المحتوى دون إعادة بناء) ---------- */
async function hydrateCMS() {
  try {
    const r = await fetch(API + '/public/cms/summary?lang=' + state.lang);
    if (!r.ok) return;
    CMS = await r.json();
    // الأسعار الحية من الإعدادات المركزية
    const grid = document.getElementById('pricingGrid');
    if (grid && Array.isArray(CMS.pricing)) {
      grid.innerHTML = CMS.pricing.map((p, i) => priceCard(p, i === 1)).join('');
    }
  } catch { /* الموقع يعمل بالمحتوى الافتراضي عند تعذر الـAPI */ }
}
const priceCard = (p, hot) => `<div class="card price-card reveal ${p.id === 'vip' ? 'vip' : ''}">
  ${hot ? `<span class="tag">${t('pricing.pop')}</span>` : ''}
  <span class="pill ${p.id === 'vip' ? 'g' : 'b'}">${esc(String(p.name).toUpperCase())}</span>
  <div class="p">${p.price ? '$' + esc(p.price) : (p.id === 'free' ? '$0' : '—')}<small>${t('pricing.month')}</small></div>
  ${(p.features || []).map(f => `<li>${esc(f)}</li>`).join('')}
  <a class="btn ${p.id === 'vip' ? 'gold' : ''}" href="web-app.html" style="margin-top:auto;justify-content:center">${t('pricing.choose')}</a></div>`;

const esc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

/* ---------- shared blocks ---------- */
function head(active) {
  const n = t('nav');
  const links = [['index.html', n.home], ['platform.html', n.platform], ['ai-analysis.html', n.ai], ['pricing.html', n.pricing], ['academy.html', n.academy], ['gold-insights.html', n.insights], ['about.html', n.about]];
  return `<div class="wrap head-in">
    <a class="brand" href="index.html"><span class="mark"><span>◆</span></span>AYZR <span class="gold">FX</span></a>
    <nav class="main" id="mainNav">${links.map(([h, l]) => `<a href="${h}" class="${active === h ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <div class="head-cta">
      <div class="seg" id="langSeg">${['ar', 'en', 'tr'].map(l => `<button data-l="${l}" class="${state.lang === l ? 'on' : ''}">${l === 'ar' ? 'ع' : l.toUpperCase()}</button>`).join('')}</div>
      <button class="btn ghost sm" id="themeBtn" title="theme">◐</button>
      <a class="btn ghost sm" href="web-app.html">${n.web}</a>
      <a class="btn sm" href="web-app.html">${n.start}</a>
      <button class="burger" id="burger">☰</button>
    </div></div>`;
}
function foot() {
  const f = t('foot');
  return `<footer class="site"><div class="wrap">
  <div class="foot-grid">
    <div><a class="brand" href="index.html" style="margin-bottom:10px"><span class="mark"><span>◆</span></span>AYZR FX</a>
      <p class="muted" style="color:var(--text-3);font-size:13px">${f.riskNote}</p></div>
    <div><h4>${f.product}</h4><a href="platform.html">${f.platform}</a><a href="ai-analysis.html">${f.ai}</a><a href="pricing.html">${f.pricing}</a><a href="download.html">${f.download}</a><a href="web-app.html">AYZR Web</a></div>
    <div><h4>${f.company}</h4><a href="about.html">${f.about}</a><a href="academy.html">${f.academy}</a><a href="gold-insights.html">${f.insights}</a><a href="news.html">${f.news}</a><a href="contact.html">${f.contact}</a></div>
    <div><h4>${f.legal}</h4><a href="security.html">${f.security}</a><a href="help.html">${f.help}</a><a href="faq.html">${f.faq}</a><a href="status.html">${f.status}</a><a href="changelog.html">${f.changelog}</a><a href="privacy.html">${f.privacy}</a><a href="terms.html">${f.terms}</a><a href="risk-disclosure.html">${f.risk}</a></div>
  </div>
  <div class="foot-note">© ${new Date().getFullYear()} AYZR FX — ${f.rights}</div></div></footer>`;
}
const muted = '<style>.muted{color:var(--text-2);font-size:14px}</style>';

/* page bootstraps — تُستدعى من صفحات HTML المولدة */
window.AYZR_PAGE = async function (active, bodyFn) {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = state.theme;
  document.getElementById('siteHeader').innerHTML = head(active);
  document.getElementById('siteFooter').innerHTML = foot();
  const pb = document.getElementById('pageBody');
  if (!pb.innerHTML.trim()) pb.innerHTML = bodyFn(); // الحفاظ على المحتوى الثابت المولد (SEO) — التعبئة فقط للصفحات الديناميكية
  document.getElementById('langSeg').addEventListener('click', (e) => {
    const l = e.target.dataset.l;
    if (!l || l === state.lang) return;
    try { localStorage.setItem('ayzr_lang', l); } catch {}
    // بنية اللغات: نفس الصفحة في مجلد اللغة الأخرى
    location.href = l === 'ar'
      ? window.AYZR_PAGE_FILE
      : (l === 'en' ? '../en/' + window.AYZR_PAGE_FILE : '../tr/' + window.AYZR_PAGE_FILE);
  });
  document.getElementById('themeBtn').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('ayzr_theme', state.theme); document.documentElement.dataset.theme = state.theme; });
  const burger = document.getElementById('burger');
  if (burger) burger.addEventListener('click', () => document.getElementById('mainNav').classList.toggle('open'));
  hydrateCMS();
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting && x.target.classList.add('in')), { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  } else document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
};
window.addEventListener('DOMContentLoaded', () => {
  const s = document.getElementById('statusCheck');
  if (s) s.addEventListener('click', async () => {
    const el = document.getElementById('statusList');
    const rows = [['api', API + '/health'], ['gold', API + '/market/real']];
    let html = '';
    for (const [name, url] of rows) {
      let ok1 = false;
      try { const r = await fetch(url); ok1 = r.ok; } catch {}
      html += `<tr><td>${name}</td><td><span class="status-dot ${ok1 ? '' : 'bad'}"></span> ${ok1 ? 'UP' : 'DOWN'}</td></tr>`;
    }
    el.innerHTML = html;
  });
  const cf = document.getElementById('contactForm');
  if (cf) cf.addEventListener('submit', (e) => { e.preventDefault(); document.getElementById('contactOk').style.display = 'block'; cf.reset(); });
});

/* ---------- AYZR_FILL — تعبئة كل أنواع الصفحات ---------- */
window.AYZR_FILL = function (page) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
  // قسم Experience AYZR — مشاهد من بناء الصفحة أو من CMS المركزي (ترتيب/نصوص دون إعادة بناء)
  if (page === 'index.html') {
    const T0 = window.AYZR_T || {};
    const axWrap = document.querySelectorAll('.ax-scene');
    (window.AYZR_AX || []).forEach((s, i) => {
      const el = axWrap[i]; if (!el) return;
      el.querySelector('.kicker').textContent = s.kicker[state.lang] || '';
      el.querySelector('h3').textContent = s.title[state.lang] || '';
      el.querySelector('p').textContent = s.text[state.lang] || '';
      el.querySelector('.ax-cta').textContent = T0.axCta || '';
    });
    fetch((window.AYZR_API || '') + '/public/cms/showcase?lang=' + state.lang)
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((j) => {
        if (!Array.isArray(j.scenes)) return;
        j.scenes.forEach((s, i) => {
          const el = axWrap[i]; if (!el) return;
          if (s.title) el.querySelector('h3').textContent = s.title;
          if (s.text) el.querySelector('p').textContent = s.text;
          if (s.kicker) el.querySelector('.kicker').textContent = s.kicker;
          if (s.image) {
            const img = document.querySelectorAll('.ax-phone .screen-img')[i];
            if (img) img.src = s.image;
          }
        });
      })
      .catch(() => {});
  }
  // الرئيسية
  if (page === 'index.html') {
    const h = t('hero');
    set('hb1', h.badge1); set('hb2', h.badge2); set('hb3', h.badge3);
    set('hTitle', h.title); set('hSub', h.sub); set('hNote', h.note);
    set('hCta1', h.cta1); set('hCta2', h.cta2); set('hCta3', h.cta3);
    set('tick1', t('tick1')); set('tick2', t('tick2'));
    set('howK', t('how.k')); set('howT', t('how.t'));
    set('howSteps', t('how.s').map(([a, b]) => '<div class="step reveal"><b>' + esc(a) + '</b><span>' + esc(b) + '</span></div>').join(''));
    set('aiK', t('ai.k')); set('aiT', t('ai.t')); set('aiD', t('ai.d'));
    set('aiCards', t('ai.f').map(([a, b]) => card(a, b)).join(''));
    set('aiMore', t('nav.more') + ' →');
    set('huK', t('human.k')); set('huT', t('human.t')); set('huD', t('human.d'));
    set('huCards', t('human.f').map(([a, b]) => card(a, b)).join(''));
    set('prK', t('pricing.k')); set('prT', t('pricing.t')); set('prD', t('pricing.d')); set('prNote', t('pricing.loadErr'));
    set('trK', t('trust.k')); set('trT', t('trust.t')); set('trD', t('trust.d'));
    set('trCards', t('trust.f').map(([a, b]) => card(a, b)).join(''));
    set('cT', t('cta.t')); set('cD', t('cta.d')); set('cB1', t('cta.b1')); set('cB2', t('cta.b2'));
  }
  const card = (a, b) => '<div class="card reveal"><div class="ic">◆</div><h3>' + esc(a) + '</h3><p>' + esc(b) + '</p></div>';
  // صفحات بسيطة
  const maps = {
    'about.html': () => { set('p1', t('hero.sub')); set('p2', t('trust.d')); },
    'platform.html': () => set('platformCards', t('human.f').concat(t('ai.f')).map(([a, b]) => card(a, b)).join('')),
    'ai-analysis.html': () => { set('aiD2', t('ai.d')); set('aiCards2', t('ai.f').map(([a, b]) => card(a, b)).join('')); set('aiNote', t('hero.note')); },
    'human-analyst.html': () => { set('huD2', t('human.d')); set('huCards2', t('human.f').map(([a, b]) => card(a, b)).join('')); },
    'security.html': () => { set('trD2', t('trust.d')); set('trCards2', t('trust.f').map(([a, b]) => card(a, b)).join('')); },
    'pricing.html': () => { set('prD2', t('pricing.d')); set('pricingGrid2', defaultPricing()); set('prNote2', t('pricing.loadErr')); },
    'contact.html': () => { set('lbN', t('contact.name')); set('lbE', t('contact.email')); set('lbM', t('contact.msg')); set('btnS', t('contact.send')); set('contactOk', t('contact.sent')); },
    'web-app.html': () => { set('loginP', t('login')); set('openWeb', t('nav.start')); set('dlBtn', t('foot.download')); set('webNote', t('hero.note')); },
    'status.html': () => { set('stT', t('status.t')); set('stAll', t('status.allOk')); set('statusCheck', t('status.check')); },
  };
  if (maps[page]) maps[page]();
  // قوائم CMS: articles/news/faq/changelog — hydration حي من المركزي مع fallback
  const listEl = document.getElementById('cmsList');
  if (listEl) {
    const kind = listEl.dataset.kind;
    const K = { articles: t('edu.t'), news: t('news.t'), faq: t('foot.faq'), changelog: t('foot.changelog') }[kind] || '';
    const h = document.querySelector('.page-hero h1') || document.createElement('h1');
    const kicker = document.querySelector('.page-hero .kicker');
    const ph = document.createElement('div');
    ph.className = 'page-hero';
    ph.innerHTML = '<div class="wrap"><div class="breadcrumbs"><a href="index.html">AYZR</a> / ' + esc(K) + '</div><div class="kicker">AYZR FX</div><h1>' + esc(K) + '</h1><p class="lead">' + esc(t('edu.d') || '') + '</p></div>';
    document.getElementById('pageBody').prepend(ph);
    if (kicker) kicker.remove();
    fetch((window.AYZR_API || '') + '/public/cms/' + (kind === 'changelog' ? 'summary' : kind) + '?lang=' + state.lang)
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((j) => {
        let items = [];
        if (kind === 'articles') items = (j.items || []).map((a) => '<div class="item reveal"><h3>' + esc(a.title) + '</h3><div class="meta">' + esc((a.publishedAt || '').slice(0, 10)) + (a.readMinutes ? ' · ' + a.readMinutes + ' min' : '') + '</div><p class="muted">' + esc(a.excerpt || '') + '</p></div>');
        else if (kind === 'news') items = (j.items || []).map((n) => '<div class="item reveal"><h3>' + esc(n.title) + '</h3><div class="meta">' + esc((n.publishedAt || '').slice(0, 10)) + (n.source ? ' · ' + esc(n.source) : '') + '</div>' + (n.url ? '<a class="btn sm" style="margin-top:8px" target="_blank" rel="noopener" href="' + esc(n.url) + '">↗</a>' : '') + '</div>');
        else if (kind === 'faq') items = (j.items || []).map((f) => '<div class="item reveal"><h3>' + esc(f.q) + '</h3><p class="muted">' + esc(f.a) + '</p></div>');
        listEl.innerHTML = items.join('') || fallbackList(kind);
      })
      .catch(() => { listEl.innerHTML = fallbackList(kind); });
  }
  function fallbackList(kind) {
    const fb = document.getElementById('cmsFallback');
    if (fb) fb.style.display = 'block';
    return '<div class="state">' + esc(t('edu.d')) + '</div>';
  }
  function defaultPricing() {
    return priceCard({ id: 'free', name: 'Free', price: 0, features: { ar: ['محتوى تعليمي مفتوح', 'توصيات أساسية محدودة'], en: ['Open educational content', 'Limited basic signals'], tr: ['Açık eğitim içeriği', 'Sınırlı temel öneriler'] }[state.lang] || [] }, false)
      + priceCard({ id: 'pro', name: 'Pro', price: null, features: { ar: ['توصيات كاملة', 'إشعارات لحظية'], en: ['Full signals', 'Live notifications'], tr: ['Tam öneriler', 'Canlı bildirimler'] }[state.lang] || [] }, true)
      + priceCard({ id: 'vip', name: 'VIP Gold', price: null, features: { ar: ['كل مزايا Pro', 'محادثة المحلل VIP'], en: ['All Pro features', 'VIP analyst chat'], tr: ['Tüm Pro özellikler', 'VIP analist sohbeti'] }[state.lang] || [] }, false);
  }
};
