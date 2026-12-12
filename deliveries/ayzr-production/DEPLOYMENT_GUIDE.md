# AYZR — دليل التشغيل الكامل على سيرفر VPS (24/7)

> **الهدف:** تشغيل منصة AYZR بالكامل (تطبيق الموبايل + السيرفر الخلفي + لوحة الإدارة + قاعدة البيانات + البث المباشر) على سيرفر Linux خاص خلال أقل من 10 دقائق بعد تجهيز المتطلبات.

---

## 1) هيكل المشروع

```
AYZR_Full_Production_Codebase.zip
├── mobile_app/            تطبيق Flutter (Android + iOS، عربي RTL افتراضي + إنجليزي LTR)
├── backend/               NestJS + Prisma + Socket.IO + BullMQ + PDF مولّد التقارير
├── admin_dashboard/       Next.js 14 — لوحة الإدارة والمحلل (ثيم ذهبي داكن معتمد)
├── infrastructure/        docker-compose.yml + nginx.conf + deploy.sh + backup.sh + .env.example
├── docs/                  هذا الدليل + توثيق الأفكار الذكية
└── design_references/     التصاميم البصرية المعتمدة الخمسة (نفسها من الحزمة الأصلية)
```

---

## 2) متطلبات الـ VPS

| المتطلب | الحد الأدنى | موصى به |
|---|---|---|
| نظام التشغيل | Ubuntu 22.04 / Debian 12 | Ubuntu 24.04 |
| المعالج/الذاكرة | 2 vCPU / 2 GB | 4 vCPU / 4 GB |
| القرص | 20 GB | 40 GB SSD |
| البرامج | Docker Engine + Compose v2 | + UFW جدار حماية |

تثبيت Docker على أوبونتو (إن لم يكن مثبتًا):

```bash
curl -fsSL https://get.docker.com | sh
docker compose version   # يجب أن يعمل
```

---

## 3) النطاقات و DNS (قبل التشغيل)

1. اشترِ/وجّه نطاقين فرعيين إلى IP الـ VPS:
   - `api.yourdomain.com` ← السيرفر الخلفي + WebSocket
   - `admin.yourdomain.com` ← لوحة الإدارة
2. حدّث القيم في `infrastructure/nginx/nginx.conf` (استبدل `yourdomain.com` بنطاقك) وقيمة `API_DOMAIN`/`ADMIN_DOMAIN` في `infrastructure/.env`.

---

## 4) الشهادات SSL (Let's Encrypt — مجانية)

```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d api.yourdomain.com -d admin.yourdomain.com
mkdir -p infrastructure/nginx/certs
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem infrastructure/nginx/certs/
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem  infrastructure/nginx/certs/
sudo chown -R $USER:$USER infrastructure/nginx/certs
```

> ⚠️ شغّل certbot **قبل** `deploy.sh` لأن Nginx سيحتله فورًا، وأعِد إصدار الشهادة كل 90 يومًا أو استخدم cron: `certbot renew --pre-hook "docker compose -f <path>/docker-compose.yml stop nginx" --post-hook "docker compose -f <path>/docker-compose.yml start nginx"`.

---

## 5) التشغيل بأمر واحد

```bash
cd AYZR_Full_Production_Codebase
cp infrastructure/.env.example infrastructure/.env
nano infrastructure/.env        # ← عبّئ كل القيم (كلها إلزامية عدا Google/FCM)
bash infrastructure/deploy.sh
```

ماذا يفعل `deploy.sh` تلقائيًا؟
1. يتحقق من Docker و Compose وملف `.env` وشهادات SSL.
2. يبني صور الـ backend ولوحة الإدارة.
3. يشغّل PostgreSQL 16 و Redis 7 مع healthchecks.
4. يطبّق **migrations** قاعدة البيانات (نفس مخطط `01_schema.sql` المعتمد).
5. يشغّل **Seed** آمن: حسابات الفريق (مدير/محلل/دعم) + بانرات وتوصيات وتقرير تجريبي + أحداث CPI/NFP/FOMC القادمة (لا يعمل إلا إذا كانت القاعدة فارغة).
6. يشغّل الـ API + لوحة الإدارة + Nginx (مع ترويسات ترقية WebSocket للبث المباشر).
7. يفحص صحة الـ API ويثبّت **cron نسخ احتياطي يومي 03:00** مع احتفاظ 14 يومًا.

عند النجاح سترى:

```
✔ API is healthy.
✔ AYZR is live:
   • Admin dashboard : https://admin.yourdomain.com
   • API health      : https://api.yourdomain.com/api/health
```

---

## 6) أول دخول للوحة الإدارة

1. افتح `https://admin.yourdomain.com` وسجّل دخول بحساب `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` من ملف `.env` — **غيّر كلمة المرور فورًا** (حقل إنشاء حسابات الفريق موجود في صفحة الإعدادات؛ استبدل حساب المدير بكلمة مرور قوية).
2. **التوصيات:** أنشئ توصية من زر «+ توصية جديدة» (Entry/TP1-3/SL/BE + الحد الأدنى للاشتراك).
3. **أزرار المحلل الذكية:** داخل لوحة أي توصية: `[تحقيق TP1]` `[تحقيق TP2]` `[تحقيق TP3]` `[تأمين الدخول]` `[ضرب التأمين BE]` `[ضرب وقف الخسارة]` `[إغلاق يدوي]` — الضغطة الواحدة تنفّذ الأربع مهام في أقل من ثانية: تحديث حالة البطاقة + سطر في الشريط الزمني + بث Socket.IO حي + إشعارات Push ثنائية اللغة بإرشادات إدارة المخاطر.
4. **محرك النمو التدريجي:** في نفس اللوحة — «⚡ تعزيز فوري» (+N فورًا) أو «🌱 منحنى النمو الطبيعي» (يحدد هدف الإعجابات/التسجيلات والمدة، ويقوم Worker عبر BullMQ بزيادة الأرقام كل 8–25 ثانية بمنحنى Ease-out حتى يصل للهدف تمامًا؛ العدادات تتزايد حيًا أمام المستخدمين).

---

## 7) تطبيق الموبايل (Flutter)

```bash
cd mobile_app
flutter create --org com.ayzr --project-name ayzr .   # يولّد الهيكل الأصيل الناقص (Xcode project، الأيقونات) دون تعديل الكود الموجود
flutter pub get

# أندرويد (ريليز):
flutter build apk --release \
  --dart-define=AYZR_API_URL=https://api.yourdomain.com \
  --dart-define=AYZR_SOCKET_URL=wss://api.yourdomain.com \
  --dart-define=AYZR_GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com
# الناتج: build/app/outputs/flutter-apk/app-release.apk
```

### حماية منع لقطات الشاشة والنسخ (مفعّلة تلقائيًا)
- **Android:** `FLAG_SECURE` مثبّت في `MainActivity.kt` (يمنع لقطات الشاشة، التسجيل، و miniature قائمة المهام) + قناة `com.ayzr.app/secure` للتحكم.
- **iOS:** لا توفر Apple بديلًا عامًا لـ FLAG_SECURE؛ الحماية هناك عبر **العلامة المائية** أدناه (وهذا ما تنص عليه الحزمة نفسها).

### العلامة المائية المضادة للتسريب
- كل بطاقة توصية VIP تعرض hash مختصر مشتق من `userId` في زاويتها، وكل تقرير PDF يُولَّد **خاصًا لكل مستخدم** مع hash مكرر كعلامة خفيفة عبر الصفحة + باج علوي، لردع التسريب وتحديد مصدره. عدّل `WATERMARK_SALT` في `.env` (نفس القيمة عندك فقط).

### إشعارات FCM (اختياري لكن مستحسن)
1. أنشئ مشروعًا في Firebase Console، أضف تطبيق أندرويد بمعرّف `com.ayzr.app` وتطبيق iOS.
2. انسخ `google-services.json` إلى `android/app/` و`GoogleService-Info.plist` إلى `ios/Runner/` (يوجد ملفان `.example`).
3. ألغِ التعليق عن سطري `com.google.gms.google-services` في `android/settings.gradle.kts` و`android/app/build.gradle.kts`.
4. ضع **Service Account JSON** كاملًا (سطر واحد) في `FIREBASE_SERVICE_ACCOUNT_JSON` داخل `infrastructure/.env` ثم `docker compose up -d --force-recreate api`.

---

## 8) الخطة والاشتراكات (Crypto فقط)

- الدفع عبر USDT (TRC20/ERC20) — تُدار الخطط (Free / Pro / VIP Gold) وتواريخ الانتهاء من صفحة «المتداولون» في اللوحة.
- البانر الترويجي في تطبيق المستخدم يُدار من صفحة «البانرات الترويجية» (Deep link: `ayzr://subscribe/vip`).

## 9) قاعدة البيانات والنسخ الاحتياطي

- المخطط الكامل: `backend/prisma/schema.prisma` + `backend/prisma/migrations/20250101000000_init/migration.sql` (مطابق لملف `01_schema.sql` المعتمد + جدول `economic_events` لعدّادات الأخبار).
- نسخة يومية تلقائية: `infrastructure/backups/ayzr_prod_*.sql.gz` (سجل `backup.log`).
- استرجاع يدوي:
```bash
gunzip -c infrastructure/backups/ayzr_prod_XXXX.sql.gz | \
  docker exec -i ayzr_postgres psql -U ayzr_admin -d ayzr_prod
```

## 10) استكشاف الأخطاء

| المشكلة | الحل |
|---|---|
| `API failed to become healthy` | `docker logs --tail 80 ayzr_api` — غالبًا قيم `.env` ناقصة |
| WebSocket لا يتصل | تأكد أن Nginx يحتوي بلوك `/socket.io/` بترويسات Upgrade وأن `AYZR_SOCKET_URL=wss://...` في بناء التطبيق |
| لا تصل الإشعارات | `FIREBASE_SERVICE_ACCOUNT_JSON` فارغ (يظهر تحذير في لوج الـ API) — أضفه وأعد إنشاء الحاوية |
| `TIER_REQUIRED` في التطبيق | التوصية `min_tier = VIP_GOLD` والمستخدم Free/Pro — ارفع خطة المستخدم من اللوحة |
| الشهادة منتهية | أعد `certbot renew` وانسخ الشهادات ثم `docker compose restart nginx` |
| نسيت كلمة مرور المدير | من داخل الحاوية: `docker exec -it ayzr_postgres psql -U ayzr_admin -d ayzr_prod` لتحديث `password_hash` (bcrypt)، أو أعد تشغيل الـ Seed بعد تفريغ جدول users المتأثر |

## 11) ما تم تنفيذه من الأفكار الذكية (قائمة تحقق)

1. ✅ دفتر أداء المتداول الشخصي — `GET /api/stats/me/ledger` (صافي النقاط، نسبة النجاح، السلسلة، أفضل صفقة) يتحدث تلقائيًا من أزرار المحلل.
2. ✅ حاسبة اللوت والمخاطرة داخل البطاقة — أيقونة بجانب Entry/SL تفتح Bottom Sheet محشوة بنقاط الستوب؛ النتيجة XAUUSD Lot Size فوريًا (نفس معادلة السيرفر، مختبرة 10,000$ / 1% / SL 12.50$ = 0.08 لوت).
3. ✅ محاكي النمو التدريجي — Instant + Organic Drip (BullMQ، 8–25 ثانية، Ease-out، بث حي).
4. ✅ أزرار المحلل الذكية 24/7 — كما في §6-3.
5. ✅ نبض جلسات الذهب والأخبار — جلسة لندن/تداخل نيويورك/آسيوية/سيدني/إغلاق أسبوعي + عدّاد تنازلي CPI/NFP/FOMC.
6. ✅ العلامة المائية المضادة للتسريب — بطاقات VIP + تقرير PDF المولّد لكل مستخدم.

**نطاق مقصود وفق الحزمة:** لا يوجد شاشة شارت مباشر للشموع — التركيز حصريًا على التوصيات المهيكلة، بث المحلل، والتقرير اليومي.
