# AYZR — المشروع الكامل

مجلدان متكاملان بنفس الهوية البصرية (كحلي داكن + ذهبي فاخر + RTL كامل):

| المجلد | المحتوى | التشغيل |
| --- | --- | --- |
| `ayzar-design-system/` | التطبيق الثابت الكامل — **14 صفحة** (مستخدم + لوحة محلل + لوحة إدارة) | افتح `ayzar-design-system/index.html` مباشرة |
| `ayzar-react/` | **قناة التوصيات بنمط Telegram + لوحة المحلل + لوحة الإدارة** — React 18 + Vite + TypeScript + Zustand + Web Audio | افتح `ayzar-react/dist/index.html` مباشرة، أو للتطوير `cd ayzar-react && npm install && npm run dev` |

## الأدوار التجريبية (نسخة React)
- المستخدم: `ayzar-react/dist/index.html`
- المحلل: أضف `?as=analyst` — نشر وتعديل وتثبيت + أزرار الأهداف + Boost
- الإدارة: أضف `?as=admin` — Boost لأي منشور + رسائل نظام + إخفاء + سجل تدقيق
- (محاكاة ديمو موسومة بشارة ظاهرة — التحقق الحقيقي Server-Side في الإنتاج)

## أسرع اختبار للمزامنة الفورية
1. افتح القناة في تبويب، و`?as=analyst#/analyst` في تبويب آخر.
2. اضغط «تحقق الهدف الأول» من اللوحة.
3. تبويب القناة يظهر بطاقة الاحتفال فوراً بالصوت والكونفيتي وشارة «جديد».

## الاختبارات
```bash
cd ayzar-react && npm install && npm test && npm run build
```

التفاصيل: `ayzar-design-system/README.md` (يشمل القسم 9 عن نسخة React) و`ayzar-react/README.md`.
