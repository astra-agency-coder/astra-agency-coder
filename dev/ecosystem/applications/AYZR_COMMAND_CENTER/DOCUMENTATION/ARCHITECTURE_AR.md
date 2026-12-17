# معمارية AYZR Command Center

## المبدأ الحاكم

Command Center **طبقة قيادة فوق منظومة AYZR، ليست قاعدة بيانات موازية**. كل كيان (مستخدم `u-xxxx` / `AYZ-xxxxx`، اشتراك `sub-xxx`، معاملة `tx-xxxx`، تذكرة `tk-xxxx`) يحمل نفس عقد الحقول المعتمد في منظومة AYZR، وكل ما هو غير متوفر في Backend الحالي يُوثق صراحة بدل اختلاقه (انظر API_INTEGRATION_AR.md).

## الطبقات

```
المتصفح (SPA خالص — لا خطوة بناء)
   │  web/index.html + assets/js/{api,ui,charts,app,views/*}
   │  fetch بنفس الأصل + كوكي جلسة + توكن CSRF
   ▼
طبقة HTTP (server/server.js)
   │  رؤوس أمان (CSP/X-Frame-Options/Referrer-Policy) • حماية CSRF عالمية للطلبات المغيّرة
   │  حلّ الجلسة ← بناء ctx (حارس الصلاحيات + حارس العمليات الحساسة + دالة التدقيق)
   ▼
وحدات المسارات (server/routes/) — مفصولة بالمجال
   │  auth.js      المصادقة والجلسات وإعادة التحقق
   │  overview.js  اللوحة، التحليلات، النشاط، البحث الشامل، الإجراءات السريعة
   │  users.js     المستخدمون (قراءة/تعديل موثق/تعليق/استعادة/إنهاء جلسات)
   │  staff.js     الموظفون والأدوار + قاعدة «لا تمنح ما لا تملكه»
   │  analysts.js  المحللون والتوصيات وسجل الأحداث
   │  commerce.js  الخطط، الاشتراكات، المالية، المزودون، السجل الثابت
   │  support.js   الدعم والتذاكر والقوالب والأداء
   │  mcp.js       عملاء وتوكنات وحدود وسجلات MCP
   │  market.js    مراقبة بيانات الذهب (قراءة فقط)
   │  notifications.js القوالب، المعاينة، الإرسال المؤكد، الحملات
   │  operations.js صحة الخدمات، النسخ الاحتياطي الحقيقي، وضع الصيانة
   │  platform.js  CMS، التطبيقات والFlags، الإعدادات، الأمان والتدقيق
   ▼
المكتبات (server/lib/)
   │  store.js    مخزن JSON ذري الكتابة (tmp+rename) — نفس عقد منظومة AYZR
   │  security.js scrypt + TOTP RFC-6238 + جلسات + CSRF + Rate Limit
   │  rbac.js     كتالوج الصلاحيات والأدوار + قواعد حماية المالك
   │  audit.js    سجل تدقيق Append-Only بسلسلة SHA-256
   │  ledger.js   سجل مالي Append-Only بسلسلة SHA-256
   │  http.js     استجابات موحدة + paginate + guard + CSV
   │  upstream.js ربط اختياري بالـBackend الحالي (Support Staff API)
```

## قرارات معمارية معتمدة

1. **صفر اعتماديات خارجية**: لا npm install، لا ثغرات سلسلة توريد، Node >= 18 فقط.
2. **SPA بدون بناء**: وحدات ES أصلية تخدمها نفس الخدمة — نشر مجلد واحد.
3. **المصدران للبيانات**: المخزن المرجعي المحلي (بيئة تشغيل/اختبار) أو الـBackend الحي عبر `upstream.js` عند ضبط `AYZR_SUPPORT_API_URL`؛ الواجهة تعرض شارة المصدر ولا تُختلق بيانات.
4. **السلطة على الخادم**: كل مسار يعلن صلاحيته عبر `requirePerms()` وأي عملية حساسة عبر `requireSensitive()` (جلسة مرتفعة + سبب) — الحماية ليست في الواجهة.
5. **سجلات خارج المخزن**: audit.log وledger.log ملفات Append-Only بسلاسل hash — لا مسار API يعدلها أو يحذفها، والتحقق من السلسلة متاح للمالك.
6. **العملات منفصلة أبداً**: لا تجميع بين USDT/BTC/ETH في أي ملخص.
7. **حماية المالك بنيوية**: `owner-root` خارج مصفوفة الموظفين؛ المسارات ترفض تعديله/تعطيله/تغيير دوره، وMFA الخاص به لا يُعطَّل، ومفتاح الإعداد `security.mfa_required_owner` محمي.

## نموذج البيانات (مقتطفات العقد)

- `users`: id, name, email, publicId(AYZ-xxxxx), state(active/suspended/banned/inactive), tier(free/pro/vip), expiry, method(paid/manual/comp), activatedBy.
- `subscriptions`: id, userId, plan, state(active/suspended/expired/cancelled), start, expiry, activationType, paymentTxId, autoRenew.
- `transactions`: id, userId, type(payment/recharge), currency(USDT/BTC/ETH), network(TRC20/BEP20/ERC20/BTC), amount, txid, walletAddress, status, verification, timeline[], provider, subscriptionId.
- `plans`: ثلاث خطط فقط FREE/PRO/VIP GOLD مع price/duration/featuresAr/limits/supportPriority/history.
- `audit.log`: seq, at, actor, action, target, reason, before, after, result, ip, ua, correlationId, prevHash, hash.
- `ledger.log`: seq, at, type(payment_confirmed/recharge_confirmed/adjustment/reversal), direction(in/out), currency, amount, refTransactionId, refLedgerSeq, prevHash, hash.

## تدفق عملية حساسة (مثال: تعليق اشتراك)

```
الواجهة: زر «تعليق» → confirmSensitive → إعادة تحقق (كلمة مرور+TOTP) → POST /api/subscriptions/:id/state {mode, reason}
الخادم: CSRF ✓ → الجلسة مرتفعة ✓ → السبب ≥ 10 أحرف ✓ → الصلاحية subscriptions.suspend ✓
      → تنفيذ التحويل + تحديث tier المستخدم المتسق → store.save() ذري
      → قيد تدقيق: before/after + السبب + IP + الجهاز + correlationId
الواجهة: toast تأكيد — والمسار ظاهر في سجل التدقيق فوراً
```
