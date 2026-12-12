/* ============================================================
   AYZR Design System — طبقة البيانات المشتركة
   بيانات تجريبية واقعية (XAUUSD فقط) + مخزن حالة محلي
   كل الصفحات تقرأ من هنا، والتفاعلات تُحفظ في localStorage
   ============================================================ */
window.AYZR = window.AYZR || {};

/* ---------- 1. البيانات الثابتة (Seed) ---------- */
AYZR.DATA = (() => {
  const now = Date.now();
  const min = 60 * 1000, hour = 60 * min, day = 24 * hour;

  /* المستخدم الحالي */
  const currentUser = {
    id: 'u-me', name: 'أحمد محمد', avatar: 'assets/img/av-user.jpg',
    plan: 'pro', joinedAt: now - 420 * day, points: 2450,
    showProfit: true, netProfit: 3425.5, followers: 184, following: 96, friends: 42,
    country: 'السعودية', email: 'ahmed@example.com', phone: '+966 5X XXX XXXX',
  };

  /* المحللون */
  const analysts = [
    { id: 'a1', name: 'AYZR Analyst', title: 'محلل معتمد', avatar: 'assets/img/av-analyst.jpg', verified: true, winRate: 98, signals: 12.5, gain: 245, planBadge: 'gold', bio: 'رئيس فريق التحليل في AYZR، متخصص في تحليل حركة الذهب XAUUSD على المدى القصير والمتوسط بخبرة تتجاوز 12 عاماً.' },
    { id: 'a2', name: 'Gold Master', title: 'محلل أول', avatar: 'assets/img/av-rank2.jpg', verified: true, winRate: 94, signals: 8.2, gain: 196, planBadge: 'gold', bio: 'محلل فني يعتمد على البنية السعرية ومناطق العرض والطلب في تحديد فرص الذهب.' },
    { id: 'a3', name: 'Forex Pro', title: 'محللة أسواق', avatar: 'assets/img/av-rank3.jpg', verified: true, winRate: 91, signals: 7.4, gain: 176, planBadge: 'silver', bio: 'تركيز على الأخبار الاقتصادية المؤثرة على الذهب وربطها بالنوافذ الزمنية للتداول.' },
  ];

  /* الخطط — أسماء أولية قابلة للتعديل من لوحة الإدارة */
  const plans = [
    { id: 'free',    name: 'Free',    badge: 'Free',    price: 0,   period: 'شهرياً', color: 'gray',   desc: 'ابدأ بالتداول وتعرف على المنصة',        accent: '#8A93A8', icon: 'spark',    features: ['توصية واحدة أسبوعياً', 'آخر الأخبار العامة', 'مجتمع محدود (طلبان للصداقة)', 'الدعم الفني الأساسي'], off: ['التوصيات الحصرية', 'التواصل مع المحللين', 'التقرير اليومي الكامل'] },
    { id: 'basic',   name: 'Basic',   badge: 'Basic',   price: 19,  period: 'شهرياً', color: 'blue',   desc: 'للمتداولين المبتدئين الجديين',           accent: '#4E8CF7', icon: 'zap',      features: ['3 توصيات أسبوعياً', 'الأخبار المؤثرة كاملة', '5 طلبات صداقة', 'التقرير اليومي'], off: ['التوصيات الحصرية', 'أولوية الرد من المحلل'] },
    { id: 'silver',  name: 'Silver',  badge: 'Silver',  price: 39,  period: 'شهرياً', color: 'silver', desc: 'توازن ممتاز بين السعر والمزايا',        accent: '#9AA7BC', icon: 'shield',   features: ['توصيات يومية', 'توصيات حصرية جزئياً', 'محادثة مع المحللين', '10 طلبات صداقة', 'أغلفة فضية'], off: ['أولوية الرد من المحلل'] },
    { id: 'pro',     name: 'Pro',     badge: 'Pro+',    price: 69,  period: 'شهرياً', color: 'gold',   desc: 'الأكثر اختياراً بين المتداولين',        accent: '#D9A93F', icon: 'crown',    features: ['جميع التوصيات دون حدود', 'توصيات حصرية كاملة', 'أولوية التواصل مع المحلل', '20 طلب صداقة', 'أغلفة ذهبية حصرية', 'مكافآت ومسابقات'], off: [] },
    { id: 'premium', name: 'Premium', badge: 'Premium', price: 99,  period: 'شهرياً', color: 'purple', desc: 'مزايا متقدمة للمحترفين',                accent: '#8A5CF0', icon: 'diamond',  features: ['جميع مزايا Pro', 'تحليلات فيديو أسبوعية', 'غرفة ندوات خاصة', '30 طلب صداقة', 'دعم مباشر سريع'], off: [] },
    { id: 'vip',     name: 'VIP',     badge: 'VIP',     price: 199, period: 'شهرياً', color: 'vip',    desc: 'التجربة الكاملة بلا أي قيود',           accent: '#F1D488', icon: 'vip',      features: ['جميع المزايا بلا حدود', 'خط مباشر مع المحللين', 'ندوات خاصة شهرية', 'طلبات صداقة غير محدودة', 'غلاف VIP أسود', 'أولوية قصوى في الدعم'], off: [] },
  ];

  /* التوصيات — السوق XAUUSD فقط */
  const signals = [
    {
      id: 's-2418', no: 2418, analystId: 'a1', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
      entry: 4250.00, sl: 4230.00, tps: [4270.00, 4290.00], current: 4256.40,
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
      entry: 4268.50, sl: 4286.00, tps: [4248.00, 4232.00], current: 4256.40,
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
      id: 's-2416', no: 2416, analystId: 'a1', pair: 'XAUUSD', dir: 'BUY', entryType: 'pending', pendingType: 'Buy Limit', pendingPrice: 4238.00,
      entry: 4238.00, sl: 4218.00, tps: [4262.00, 4285.00, 4300.00], current: 4256.40,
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
      entry: 4212.00, sl: 4196.00, tps: [4240.00, 4262.00], current: 4256.40,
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
      id: 's-2414', no: 2414, analystId: 'a2', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
      entry: 4198.00, sl: 4184.00, tps: [4218.00, 4234.00], current: 4256.40,
      status: 'completed', createdAt: now - 50 * hour, closedAt: now - 26 * hour,
      likes: 158, registered: 366, views: 7120, gain: 96,
      audience: ['pro', 'premium', 'vip'],
      analysis: 'استمرار النمط الصاعد ضمن القناة اليومية. الدخول عند إعادة اختبار حد القناة السفلي مع وقف تحت الدعم النفسي 4,185.',
      updates: [
        { at: now - 50 * hour, type: 'info', text: 'بدء التوصية — التزام صارم بوقف الخسارة.' },
        { at: now - 32 * hour, type: 'info', text: 'تحريك وقف الخسارة إلى نقطة الدخول (برنين مجاني).' },
        { at: now - 26 * hour, type: 'success', text: 'إغلاق الصفقة عند الهدف الأول المعدّل.' },
      ],
      seed: 67,
    },
    {
      id: 's-2413', no: 2413, analystId: 'a1', pair: 'XAUUSD', dir: 'SELL', entryType: 'market',
      entry: 4288.00, sl: 4302.00, tps: [4262.00, 4250.00], current: 4256.40,
      status: 'cancelled', createdAt: now - 3 * day, closedAt: now - 2 * day,
      likes: 74, registered: 132, views: 2980, gain: -28,
      audience: ['silver', 'pro', 'premium', 'vip'],
      analysis: 'محاولة بيع من قمة مزدوجة عند 4,288. تم تفعيل الوقف المسبق بعد اختراق القمة بإغلاق قوي — التزام خسارة صغيرة ضمن خطة إدارة المخاطر.',
      updates: [
        { at: now - 3 * day, type: 'info', text: 'بدء التوصية البيعية.' },
        { at: now - 2 * day, type: 'danger', text: 'تفعيل وقف الخسارة — إغلاق الصفقة بخسارة محدودة سلفاً.' },
      ],
      seed: 83,
    },
    {
      id: 's-2412', no: 2412, analystId: 'a3', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
      entry: 4186.00, sl: 4170.00, tps: [4206.00, 4224.00], current: 4256.40,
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
    {
      id: 's-2411', no: 2411, analystId: 'a2', pair: 'XAUUSD', dir: 'BUY', entryType: 'pending', pendingType: 'Buy Stop', pendingPrice: 4302.00,
      entry: 4302.00, sl: 4284.00, tps: [4326.00, 4350.00], current: 4256.40,
      status: 'scheduled', createdAt: now - 40 * min, scheduledFor: now + 3 * hour,
      likes: 41, registered: 88, views: 960,
      audience: ['pro', 'premium', 'vip'],
      analysis: 'أمر معلق لاختراق قمة الأسبوع 4,300 مع الزخم. التفعيل فقط بإغلاق ساعة أعلى القمة — يُنشر رسمياً بعد جلسة نيويورك.',
      updates: [],
      seed: 97,
    },
    {
      id: 's-2409', no: 2409, analystId: 'a1', pair: 'XAUUSD', dir: 'BUY', entryType: 'market',
      entry: 4164.00, sl: 4148.00, tps: [4192.00, 4218.00], current: 4256.40,
      status: 'completed', createdAt: now - 4 * day, closedAt: now - 3 * day,
      likes: 312, registered: 640, views: 9800, gain: 175,
      audience: ['vip'],
      analysis: 'توصية VIP حصرية: دخول من منطقة السيولة الأسبوعية مع استهداف تمديدات فيبوناتشي الخارجية.',
      updates: [{ at: now - 4 * day, type: 'info', text: 'توصية حصرية لمشتركي VIP.' }, { at: now - 3 * day, type: 'success', text: 'إغلاق بربح +175% من المخاطرة.' }],
      seed: 103,
    },
  ];

  /* الأخبار — الذهب فقط، المصدر لا يظهر للمستخدم */
  const news = [
    { id: 'n1', title: 'الذهب يواصل الارتفاع وسط توقعات بتثبيت الفائدة', excerpt: 'يواصل الذهب صعوده للأسبوع الثالث على التوالي مدعوماً بتوقعات الاحتفاظ على أسعار الفائدة دون تغيير، مع تدفقات قوية إلى صناديق الاستثمار المرتبطة بالمعدن الأصفر.', impact: 'high', at: now - 1 * hour, img: 'assets/img/news-gold.jpg', comment: { analystId: 'a1', text: 'استمرار السيولة عالياً فوق 4,240 يؤكد الصعود، والمتاجرة مع الاتجاه أفضل من محاولة الصيد للقمة.', at: now - 50 * min } },
    { id: 'n2', title: 'تحليل فني: فرصة قوية على الذهب هذا الأسبوع', excerpt: 'تشكّل نموذج صاعد على الإطار اليومي مع اختراق مقاومة رئيسية، ما يفتح الباب أمام امتداد الحركة نحو مناطق أعلى خلال الجلسات المقبلة.', impact: 'medium', at: now - 2 * hour, img: 'assets/img/news-chart.jpg', comment: { analystId: 'a2', text: 'الهدف الفني الأول عند 4,300 ثم 4,340، شرط بقاء السعر فوق 4,235 في الإغلاقات.', at: now - 90 * min } },
    { id: 'n3', title: 'أهم المستجدات الاقتصادية المؤثرة على XAUUSD', excerpt: 'جدول أهم البيانات الاقتصادية المقرر إصدارها هذا الأسبوع وتأثيرها المتوقع على حركة الذهب، مع سيناريوهات واضحة لكل احتمال.', impact: 'high', at: now - 6 * hour, img: 'assets/img/news-bank.jpg' },
    { id: 'n4', title: 'طلب المصانع والبنوك المركزية يدعم الذهب', excerpt: 'استمرار مشتريات البنوك المركزية بمستويات قياسية يوفر أرضية دعم صلبة للذهب رغم تذبذب الدولار.', impact: 'medium', at: now - 9 * hour, img: 'assets/img/news-gold.jpg' },
    { id: 'n5', title: 'خبير: التصحيح الحالي فرصة شراء طويلة الأمد', excerpt: 'يرى محللون أن أي تصحيح نحو مناطق الطلب الرئيسية يمثل فرصة لتعزيز المراكز طويلة الأمد طالما بقي الاتجاه الأكبر صاعداً.', impact: 'low', at: now - 14 * hour, img: 'assets/img/news-chart.jpg' },
    { id: 'n6', title: 'الجلسة الآسيوية: الذهب يحافظ على مكاسبه', excerpt: 'أنهى الذهب الجلسة الآسيوية أعلى بنحو 0.4% بثبات نسبي في الدولار وتراجع عوائد السندات.', impact: 'low', at: now - 20 * hour, img: 'assets/img/news-bank.jpg' },
  ];

  /* التقرير اليومي */
  const dailyReport = {
    id: 'r-1211', title: 'التقرير اليومي لسوق الذهب — الأربعاء 11 ديسمبر',
    author: 'AYZR Analyst', authorId: 'a1', publishedAt: now - 3 * hour, expiresInHours: 24,
    extended: false,
    summary: 'اليوم يتداول الذهب في نطاق صاعد مع تحسن واضح في المعنويات. نستعرض سيناريوهات الجلسة الأمريكية والمستويات المهمة التي تحدد مسار الأسبوع.',
    sections: [
      { type: 'h', text: 'نظرة عامة على الجلسة' },
      { type: 'p', text: 'افتتح الذهب اليوم أعلى قليلاً مستنداً إلى إشارات من محادثات التجارة الدولية، مع بقاء النطاق العام محتوماً بين 4,238 و4,264. السيولة كانت أقل من المعتاد في الجلسة الآسيوية، لكن دخول الجلسة الأوروبية رفع التذبذب وأعاد اختبار منطقة 4,245 التي تتحول حالياً إلى دعم قصير المدى.' },
      { type: 'list', items: ['الدعم الأول: 4,245 ثم 4,230 (منطقة وقف الخسارة المرجعية)', 'المقاومة الأولى: 4,270 ثم 4,290 (هدف التوصية النشطة)', 'المستوى الحاسم أسبوعياً: 4,208 — أسفل منه تتغير البنية'] },
      { type: 'h', text: 'سيناريو الجلسة الأمريكية' },
      { type: 'p', text: 'السيناريو المفضل لدينا هو استمرار الصعود نحو 4,270 بشرط الإغلاق فوق 4,256 على الإطار لساعة. أما في حال الفشل تحت 4,245 فمن المتوقع اختبار 4,232 قبل استئناف الاتجاه. ننصح بتفادي فتح صفقات جديدة قبل إصدار بيانات التضخم المتوقع اليوم.' },
      { type: 'quote', text: 'الاتجاه صاعداً طالما بقي السعر فوق 4,230 — لا تغيير في الخطة قبل اختبار أي من الحدين.' },
      { type: 'h', text: 'خلاصة وتوصية التشغيل' },
      { type: 'p', text: 'نواصل العمل مع التوصيات النشطة المنشورة مع الالتزام الصارم بإدارة المخاطر. راقبوا قسم التحديثات في صفحة التوصية لنبع التحديثات الفورية، وسنرسل تنبيهاً فور أي تطور مهم.' },
    ],
  };

  const reportArchive = [
    { id: 'r-1210', title: 'التقرير اليومي — الثلاثاء 10 ديسمبر', at: now - 1 * day, gain: '+1.8%' },
    { id: 'r-1209', title: 'التقرير اليومي — الاثنين 9 ديسمبر', at: now - 2 * day, gain: '+0.9%' },
    { id: 'r-1208', title: 'التقرير اليومي — الأحد 8 ديسمبر', at: now - 3 * day, gain: '+2.4%' },
    { id: 'r-1207', title: 'التقرير اليومي — الجمعة 6 ديسمبر', at: now - 5 * day, gain: '-0.4%' },
  ];

  /* حساب التداول الشخصي (سجل — ليس وساطة حقيقية) */
  const contractSpec = { name: 'XAUUSD', contractSize: 100, pipValuePerLot: 100, currency: 'USD', note: 'قابلة للضبط من لوحة الإدارة' };
  const trades = [
    { id: 't1', signalId: 's-2418', dir: 'BUY', entry: 4250.0, sl: 4230.0, tps: [4270.0, 4290.0], current: 4256.4, lots: 0.5, status: 'open', openedAt: now - 10 * min, myNote: 'متابعة مع التوصية الرسمية' },
    { id: 't2', signalId: 's-2416', dir: 'BUY', entry: 4238.0, sl: 4218.0, tps: [4262.0, 4285.0], current: 4256.4, lots: 0.3, status: 'pending', openedAt: now - 4 * hour, myNote: 'أمر معلق بانتظار التفعيل' },
    { id: 't3', signalId: 's-2417', dir: 'SELL', entry: 4268.5, exit: 4248.0, sl: 4286.0, tps: [4248.0, 4232.0], lots: 0.4, status: 'closed', openedAt: now - 4 * hour, closedAt: now - 30 * min, targetsHit: 2 },
    { id: 't4', signalId: 's-2415', dir: 'BUY', entry: 4212.0, exit: 4262.0, sl: 4196.0, tps: [4240.0, 4262.0], lots: 0.5, status: 'closed', openedAt: now - 26 * hour, closedAt: now - 5 * hour, targetsHit: 2 },
    { id: 't5', signalId: 's-2414', dir: 'BUY', entry: 4198.0, exit: 4218.0, sl: 4198.0, tps: [4218.0, 4234.0], lots: 0.6, status: 'closed', openedAt: now - 50 * hour, closedAt: now - 26 * hour, targetsHit: 1, note: 'وقف على التعادل بعد تحريك الوقف' },
    { id: 't6', signalId: 's-2413', dir: 'SELL', entry: 4288.0, exit: 4302.0, sl: 4302.0, tps: [4262.0, 4250.0], lots: 0.3, status: 'closed', openedAt: now - 3 * day, closedAt: now - 2 * day, targetsHit: 0 },
    { id: 't7', signalId: 's-2412', dir: 'BUY', entry: 4186.0, exit: 4224.0, sl: 4170.0, tps: [4206.0, 4224.0], lots: 0.5, status: 'closed', openedAt: now - 3 * day, closedAt: now - 40 * hour, targetsHit: 2 },
  ];

  /* الأبطال — الترتيب الشهري حسب صافي الربح المحقق */
  const champions = [
    { rank: 1, userId: 'u-101', name: 'خالد العتيبي', avatar: null, profit: 24580, gainPct: 245, trades: 38, cover: 'gold' },
    { rank: 2, userId: 'u-102', name: 'نورة القحطاني', avatar: null, profit: 19640, gainPct: 196, trades: 29, cover: 'silver' },
    { rank: 3, userId: 'u-103', name: 'فيصل الدوسري', avatar: null, profit: 17610, gainPct: 176, trades: 31, cover: 'bronze' },
  ];
  const championsPrev = [
    { month: 'نوفمبر 2026', winners: [{ name: 'سعد المطيري', profit: 31200 }, { name: 'ريم الشهري', profit: 26800 }, { name: 'ماجد الحربي', profit: 22100 }] },
    { month: 'أكتوبر 2026', winners: [{ name: 'فهد العنزي', profit: 27400 }, { name: 'لمى الغامدي', profit: 24900 }, { name: 'ياسر السبيعي', profit: 19800 }] },
  ];

  /* المستخدمون — للمجتمع ولوحة الإدارة */
  const users = [
    { id: 'u-101', name: 'خالد العتيبي', plan: 'vip', joinedAt: now - 380 * day, trades: 214, winRate: 82, followers: 1240, showProfit: true, netProfit: 24580, status: 'active', lastActive: now - 12 * min, cover: 'gold' },
    { id: 'u-102', name: 'نورة القحطاني', plan: 'premium', joinedAt: now - 290 * day, trades: 186, winRate: 78, followers: 968, showProfit: true, netProfit: 19640, status: 'active', lastActive: now - 40 * min, cover: 'premium' },
    { id: 'u-103', name: 'فيصل الدوسري', plan: 'pro', joinedAt: now - 210 * day, trades: 171, winRate: 74, followers: 655, showProfit: true, netProfit: 17610, status: 'active', lastActive: now - 2 * hour, cover: 'gold' },
    { id: 'u-104', name: 'سارة العمري', plan: 'silver', joinedAt: now - 160 * day, trades: 98, winRate: 69, followers: 320, showProfit: false, netProfit: 0, status: 'active', lastActive: now - 5 * hour, cover: 'silver' },
    { id: 'u-105', name: 'عبدالله الشمري', plan: 'basic', joinedAt: now - 120 * day, trades: 76, winRate: 61, followers: 210, showProfit: true, netProfit: 6420, status: 'active', lastActive: now - 1 * day, cover: null },
    { id: 'u-106', name: 'هيا الزهراني', plan: 'free', joinedAt: now - 45 * day, trades: 12, winRate: 58, followers: 45, showProfit: false, netProfit: 0, status: 'active', lastActive: now - 3 * hour, cover: null },
    { id: 'u-107', name: 'طلال القحطاني', plan: 'pro', joinedAt: now - 95 * day, trades: 64, winRate: 71, followers: 189, showProfit: true, netProfit: 8310, status: 'suspended', lastActive: now - 7 * day, cover: 'gold' },
    { id: 'u-108', name: 'منى العسيري', plan: 'silver', joinedAt: now - 70 * day, trades: 41, winRate: 66, followers: 96, showProfit: true, netProfit: 3180, status: 'active', lastActive: now - 25 * min, cover: 'silver' },
    { id: 'u-109', name: 'راكان المالكي', plan: 'basic', joinedAt: now - 30 * day, trades: 22, winRate: 63, followers: 61, showProfit: true, netProfit: 1420, status: 'active', lastActive: now - 6 * hour, cover: null },
    { id: 'u-110', name: 'دانة الحربي', plan: 'premium', joinedAt: now - 55 * day, trades: 33, winRate: 72, followers: 140, showProfit: true, netProfit: 4890, status: 'active', lastActive: now - 90 * min, cover: 'premium' },
  ];

  /* المجتمع: أصدقاء / طلبات / متابعة */
  const community = {
    friends: ['u-101', 'u-104', 'u-108', 'u-110'],
    requests: [
      { from: 'u-105', at: now - 2 * hour },
      { from: 'u-109', at: now - 8 * hour },
    ],
    following: ['u-101', 'u-102', 'u-103'],
    followersOf: ['u-104', 'u-105', 'u-106', 'u-108', 'u-110', 'u-109'],
    suggestions: ['u-102', 'u-103', 'u-106', 'u-107', 'u-109'],
  };

  /* الرسائل */
  const conversations = [
    { id: 'c1', kind: 'analyst', withId: 'a1', title: 'AYZR Analyst', avatar: 'assets/img/av-analyst.jpg', verified: true, priority: true, unread: 1, updatedAt: now - 20 * min,
      messages: [
        { from: 'them', text: 'أهلاً أحمد، شكراً لاشتراكك في خطة Pro. أي استفسار عن التوصيات النشطة أنا جاهز.', at: now - 2 * hour },
        { from: 'me', text: 'شكراً لك! هل ينصح بتقليل الحجم مع التوصية الحالية قبل بيانات التضخم؟', at: now - 45 * min },
        { from: 'them', text: 'نعم، الحجم النصف غالباً الأنسب قبل الأخبار عالية التأثير. سنرسل تحديثاً فور صدور البيانات.', at: now - 20 * min },
      ] },
    { id: 'c2', kind: 'analyst', withId: 'a2', title: 'Gold Master', avatar: 'assets/img/av-rank2.jpg', verified: true, unread: 0, updatedAt: now - 4 * hour,
      messages: [
        { from: 'them', text: 'تم تحديث وقف الخسارة في التوصية رقم 2414 إلى نقطة التعادل — تحقق من صفحة التوصية.', at: now - 4 * hour },
        { from: 'me', text: 'تم، شكراً على التحديث السريع.', at: now - 3 * hour },
      ] },
    { id: 'c3', kind: 'user', withId: 'u-101', title: 'خالد العتيبي', avatar: null, unread: 2, updatedAt: now - 80 * min,
      messages: [
        { from: 'them', text: 'هل جربت التوصية رقم 2415؟ كانت من أجمل الفرص هذا الأسبوع.', at: now - 85 * min },
        { from: 'them', text: 'أنا حققت هدفين كاملين فيها.', at: now - 80 * min },
      ] },
    { id: 'c4', kind: 'user', withId: 'u-104', title: 'سارة العمري', avatar: null, unread: 0, updatedAt: now - 1 * day,
      messages: [
        { from: 'me', text: 'مساء الخير، هل لديك ملاحظات على التقرير اليومي؟', at: now - 1 * day },
        { from: 'them', text: 'ممتاز جداً، خصوصاً قسم سيناريو الجلسة.', at: now - 22 * hour },
      ] },
    { id: 'c5', kind: 'user', withId: 'u-110', title: 'دانة الحربي', avatar: null, unread: 0, updatedAt: now - 2 * day,
      messages: [
        { from: 'them', text: 'مبروك مقدماً على المركز في مسابقة هذا الشهر!', at: now - 2 * day },
      ] },
  ];

  /* الدعم الفني — بنية Tickets */
  const tickets = [
    { id: 'tk-1042', subject: 'استفسار عن تحديث التوصية', category: 'التوصيات', priority: 'high', status: 'in-progress', createdAt: now - 3 * hour, updatedAt: now - 30 * min, unread: 1,
      messages: [
        { from: 'me', text: 'لماذا لم يصلني إشعار تحديث التوصية رقم 2418؟', at: now - 3 * hour },
        { from: 'support', agent: 'فريق الدعم — نورة', text: 'أهلاً أحمد، تحققنا من حسابك. الإشعارات مفعّلة لديك، يبدو أن التنبيه الفوري كان متوقفاً من إعدادات المتصفح. جرّب إعادة تفعيل الإشعارات وأخبرنا.', at: now - 30 * min },
      ] },
    { id: 'tk-1039', subject: 'مشكلة في رفع صورة الغلاف', category: 'الحساب', priority: 'normal', status: 'resolved', createdAt: now - 2 * day, updatedAt: now - 40 * hour,
      messages: [
        { from: 'me', text: 'لا أستطيع رفع غلاف جديد للملف الشخصي.', at: now - 2 * day },
        { from: 'support', agent: 'فريق الدعم — سامي', text: 'تم حل المشكلة بعد تحديث الخادم، يمكنك الرفع الآن. شكراً لملاحظتك!', at: now - 40 * hour },
      ] },
    { id: 'tk-1035', subject: 'طلب تفعيل مزايا الخطة بعد الدفع', category: 'الاشتراكات', priority: 'urgent', status: 'open', createdAt: now - 6 * hour, updatedAt: now - 6 * hour,
      messages: [
        { from: 'me', text: 'قمت بالترقية إلى خطة Premium ولم تتحدث المزايا بعد.', at: now - 6 * hour },
      ] },
  ];
  const faqs = [
    { q: 'كيف أضيف توصية إلى حسابي؟', a: 'اضغط زر "إضافة إلى حسابي" في أي توصية مصرح لك بها، وستظهر في صفحة حساب التداول الشخصي حيث يمكنك تعديل وقف الخسارة والأهداف والحجم.' },
    { q: 'هل حساب التداول الشخصي ينفذ صفقات حقيقية؟', a: 'لا، الحساب الشخصي سجل لتوثيق التوصيات التي تتابعها وحساب أرباحك افتراضياً، ولا يرتبط بأي وسيط خارجي.' },
    { q: 'متى تتجدد مسابقة AYZR Champions؟', a: 'الترتيب الشهري يبدأ من جديد كل شهر، ويحصل أصحاب المراكز الثلاثة الأولى على أغلفة خاصة لمدة 30 يوماً.' },
    { q: 'كيف أغيّر خطتي؟', a: 'من صفحة الاشتراكات اختر الخطة الجديدة؛ في الوضع التجريبي يتم التبديل فوراً دون أي دفع حقيقي.' },
  ];

  /* الإشعارات */
  const notifications = [
    { id: 'nt1', type: 'target', title: 'تحقيق هدف', body: 'تحقق الهدف الأول من التوصية رقم 2417 بنجاح.', at: now - 12 * min, read: false, link: 'signal-details.html?id=s-2417' },
    { id: 'nt2', type: 'signal', title: 'توصية جديدة', body: 'AYZR Analyst نشر توصية جديدة على XAUUSD — BUY.', at: now - 12 * min, read: false, link: 'signal-details.html?id=s-2418' },
    { id: 'nt3', type: 'support', title: 'رد من الدعم الفني', body: 'تم الرد على تذكرة "استفسار عن تحديث التوصية".', at: now - 30 * min, read: false, link: 'support.html' },
    { id: 'nt4', type: 'report', title: 'تقرير يومي جديد', body: 'نشر تقرير اليوم لسوق الذهب — 11 ديسمبر.', at: now - 3 * hour, read: true, link: 'daily-report.html' },
    { id: 'nt5', type: 'news', title: 'خبر مهم', body: 'الذهب يواصل الارتفاع وسط توقعات بتثبيت الفائدة.', at: now - 4 * hour, read: true, link: 'news.html' },
    { id: 'nt6', type: 'friend', title: 'طلب صداقة جديد', body: 'عبدالله الشمري أرسل إليك طلب صداقة.', at: now - 2 * hour, read: true, link: 'community.html' },
    { id: 'nt7', type: 'sl', title: 'تغيير وقف الخسارة', body: 'تم تحريك وقف الخسارة في التوصية 2414 إلى نقطة الدخول.', at: now - 32 * hour, read: true, link: 'signal-details.html?id=s-2414' },
    { id: 'nt8', type: 'reward', title: 'مكافأة جديدة', body: 'حصلت على 150 نقطة بسبب تسجيل 10 توصيات هذا الأسبوع.', at: now - 40 * hour, read: true, link: 'profile.html' },
  ];

  /* لوحة الإدارة */
  const admin = {
    overview: { totalUsers: 248000, activeNow: 12540, newToday: 386, activeSubs: 18620, expiredSubs: 4210, signalsCount: 12500, registeredTrades: 341200, openTickets: 23 },
    planDistribution: [
      { plan: 'Free', value: 121400, color: '#66718B' },
      { plan: 'Basic', value: 42300, color: '#4E8CF7' },
      { plan: 'Silver', value: 38600, color: '#9AA7BC' },
      { plan: 'Pro', value: 27800, color: '#D9A93F' },
      { plan: 'Premium', value: 12400, color: '#8A5CF0' },
      { plan: 'VIP', value: 5500, color: '#F1D488' },
    ],
    revenueSeries: [182, 196, 214, 232, 241, 258, 263, 289, 302, 318, 334, 361],
    months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    audit: [
      { id: 'al1', actor: 'Super Admin', action: 'اعتماد النتيجة الرسمية للتوصية 2417', target: 'signal #2417', at: now - 26 * min, type: 'result' },
      { id: 'al2', actor: 'Admin — سامي', action: 'تعليق حساب مستخدم', target: 'user u-107', at: now - 2 * hour, type: 'user' },
      { id: 'al3', actor: 'Analyst — AYZR', action: 'نشر توصية جديدة', target: 'signal #2418', at: now - 12 * min, type: 'signal' },
      { id: 'al4', actor: 'Super Admin', action: 'تعديل سعر خطة Pro', target: 'plan pro', at: now - 5 * hour, type: 'plan' },
      { id: 'al5', actor: 'Admin — نورة', action: 'إغلاق تذكرة دعم', target: 'ticket tk-1039', at: now - 40 * hour, type: 'ticket' },
      { id: 'al6', actor: 'System', action: 'أرشفة تقرير يومي منتهي', target: 'report r-1207', at: now - 5 * day, type: 'report' },
    ],
    officialResults: [
      { signalId: 's-2417', no: 2417, dir: 'SELL', entry: 4268.5, exit: 4248.0, result: 'win', pnlPct: 72, approved: true, analyst: 'Gold Master' },
      { signalId: 's-2415', no: 2415, dir: 'BUY', entry: 4212.0, exit: 4262.0, result: 'win', pnlPct: 128, approved: true, analyst: 'Forex Pro' },
      { signalId: 's-2413', no: 2413, dir: 'SELL', entry: 4288.0, exit: 4302.0, result: 'loss', pnlPct: -28, approved: true, analyst: 'AYZR Analyst' },
      { signalId: 's-2412', no: 2412, dir: 'BUY', entry: 4186.0, exit: 4224.0, result: 'partial', pnlPct: 65, approved: false, analyst: 'Forex Pro' },
    ],
  };

  return { currentUser, analysts, plans, signals, news, dailyReport, reportArchive, contractSpec, trades, champions, championsPrev, users, community, conversations, tickets, faqs, notifications, admin };
})();

/* ---------- 2. المخزن المحلي (تفاعلات المستخدم) ---------- */
AYZR.store = (() => {
  const KEY = 'ayzar_state_v1';
  const defaults = {
    likes: {}, saved: {}, registered: {}, follows: {}, friendAccepts: {}, friendDeclines: {},
    notifRead: {}, allReadAt: 0, plan: 'pro', theme: 'dark', createdSignals: [],
    sentMessages: {}, createdTickets: [], privacyShowProfit: true, notifPrefs: { signals: true, news: true, report: true, social: true, support: true, rewards: true },
    friendRequestsSent: 1, userSettings: { name: 'أحمد محمد', email: 'ahmed@example.com' }, demoLab: {},
  };
  let state;
  try { state = Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch (e) { state = Object.assign({}, defaults); }
  let timer = null;
  const persist = () => { clearTimeout(timer); timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }, 120); };
  return {
    get: (k, d) => (k in state ? state[k] : d),
    set: (k, v) => { state[k] = v; persist(); return v; },
    toggle: (k, id) => { const o = Object.assign({}, state[k]); o[id] = !o[id]; state[k] = o; persist(); return o[id]; },
    push: (k, item) => { const arr = (state[k] || []).slice(); arr.push(item); state[k] = arr; persist(); return arr; },
    update: (k, id, patch) => { const arr = (state[k] || []).slice(); const i = arr.findIndex(x => x.id === id); if (i >= 0) arr[i] = Object.assign({}, arr[i], patch); state[k] = arr; persist(); return arr; },
    reset: () => { state = Object.assign({}, defaults); persist(); },
  };
})();

/* ---------- 3. مساعدات العرض ---------- */
AYZR.fmt = {
  num(n, d = 0) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); },
  money(n, d = 2) { const s = Number(Math.abs(n)).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); return '\u2066' + (n < 0 ? '-' : '') + '$' + s + '\u2069'; },
  price(n) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); },
  pct(n) { return '\u2066' + (n > 0 ? '+' : '') + n.toFixed(Number.isInteger(n) ? 0 : 2) + '%\u2069'; },
  ago(t) {
    const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
    if (s < 60) return 'الآن';
    const m = Math.floor(s / 60); if (m < 60) return `منذ ${m} دقيقة`;
    const h = Math.floor(m / 60); if (h < 24) return `منذ ${h} ساعة`;
    const d = Math.floor(h / 24); if (d < 30) return `منذ ${d} يوم`;
    const mo = Math.floor(d / 30); if (mo < 12) return `منذ ${mo} شهر`;
    return `منذ ${Math.floor(mo / 12)} سنة`;
  },
  date(t) { return new Date(t).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); },
  dateShort(t) { return new Date(t).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' }); },
  clock(t) { return new Date(t).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }); },
  clockFull(t) { return new Date(t).toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); },
  durationH(ms) { return Math.max(0, Math.round(ms / 3600000)); },
};

/* اسم العرض للخطة */
AYZR.planOf = (id) => AYZR.DATA.plans.find(p => p.id === id) || AYZR.DATA.plans[0];
AYZR.analystOf = (id) => AYZR.DATA.analysts.find(a => a.id === id) || AYZR.DATA.analysts[0];
AYZR.userOf = (id) => AYZR.DATA.users.find(u => u.id === id);
AYZR.signalOf = (id) => AYZR.DATA.signals.find(s => s.id === id);

/* حالات التوصية */
AYZR.STATUS = {
  active:    { label: 'توصية نشطة', badge: 'badge-green' },
  completed: { label: 'مكتملة', badge: 'badge-blue' },
  partially: { label: 'تحقق جزئي', badge: 'badge-amber' },
  cancelled: { label: 'ملغاة', badge: 'badge-red' },
  scheduled: { label: 'مجدولة', badge: 'badge-gold' },
  draft:     { label: 'مسودة', badge: 'badge-gray' },
  expired:   { label: 'منتهية', badge: 'badge-gray' },
};

/* حساب نتائج الصفقات الشخصية (محرك الحسابات) */
AYZR.pnl = (() => {
  const spec = AYZR.DATA.contractSpec; // 1 لوت = 100 أونصة → 1$ حركة = 100$ للوت
  const open = (t) => (t.dir === 'BUY' ? (t.current - t.entry) : (t.entry - t.current)) * t.lots * spec.pipValuePerLot;
  const closed = (t) => (t.dir === 'BUY' ? (t.exit - t.entry) : (t.entry - t.exit)) * t.lots * spec.pipValuePerLot;
  const riskPct = (t) => { const rr = Math.abs(t.entry - t.sl); const moved = ((t.current ?? t.exit) - t.entry) * (t.dir === 'BUY' ? 1 : -1); return rr ? (moved / rr) * 100 : 0; };
  return { open, closed, riskPct, spec };
})();

/* حساب ملخص الحساب الشخصي */
AYZR.accountSummary = () => {
  const all = AYZR.DATA.trades;
  const closed = all.filter(t => t.status === 'closed');
  const open = all.filter(t => t.status === 'open' || t.status === 'pending');
  const wins = closed.filter(t => AYZR.pnl.closed(t) > 0);
  const losses = closed.filter(t => AYZR.pnl.closed(t) < 0);
  const net = closed.reduce((s, t) => s + AYZR.pnl.closed(t), 0);
  const grossWin = wins.reduce((s, t) => s + AYZR.pnl.closed(t), 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + AYZR.pnl.closed(t), 0));
  const floating = open.filter(t => t.status === 'open').reduce((s, t) => s + AYZR.pnl.open(t), 0);
  return { total: all.length, closed: closed.length, open: open.length, wins: wins.length, losses: losses.length, net, grossWin, grossLoss, floating, winRate: closed.length ? Math.round(wins.length / closed.length * 100) : 0 };
};
