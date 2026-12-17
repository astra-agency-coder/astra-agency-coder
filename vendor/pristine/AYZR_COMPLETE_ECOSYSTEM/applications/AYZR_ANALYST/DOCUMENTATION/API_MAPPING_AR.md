# خريطة الـAPI — AYZR Analyst

> **مهم:** المشروع الخلفي الأصلي لم يكن ضمن مدخلات المهمة، لذا **المسارات**
> أدناه نقاط ربط معلنة في `lib/core/config/app_config.dart` يجب تأكيدها/تعديلها
> من الملف الوحيد نفسه. العقود (الحقول) موثقة هنا، وكل `fromJson` يقبل أسماء
> حقول بديلة شائعة. تعديل المسارات لا يتطلب أي تغيير في الكود الآخر.

## المصادقة والصلاحية

| الشاشة/الوظيفة | Repository | Endpoint (للتأكيد) | Method | الحقول | الحالات |
|---|---|---|---|---|---|
| Splash (استعادة) | `AnalystAuthRepository.restoreSession` | `/auth/me` | GET | `id,name,email,role,channel_name,channel_subtitle,can_boost_counters` | 200→تحديث، 401→مسح، فشل شبكة→بقاء الجلسة (مهلة 10s قصوى) |
| Login | `login` | `/auth/login` | POST | يرسل `{email,password}` ويتوقع `{token, user:{role:'analyst',...}}` | 200→workspace، 401→صندوق خطأ، role≠analyst→Wrong-App |
| Logout | `logout` | `/auth/logout` | POST | — | الفشل لا يمنع الخروج المحلي |

## القناة والنشر (A01–A03)

| الوظيفة | Repository | Endpoint | Method | الحقول | الحالات |
|---|---|---|---|---|---|
| بث القناة | `ChannelRepository.feed` | `/analyst/channel` | GET | `[{type:'message',id,text,audiences[],created_at}` أو `{type:'recommendation', ...حقول التوصية}]` | فراغ→EmptyState، خطأ→ErrorState، البطاقة تبقى ظاهرة دائماً |
| نشر رسالة | `publishMessage` | `/analyst/channel/message` | POST | `{text}` (≤4000) → عنصر البث | منع الإرسال بدون جمهور؛ متفائل عبر الخادم أولاً هنا |
| الجمهور الحالي | `currentAudience` | `/analyst/audience` | GET | `{audiences:['FREE','PRO','VIP_GOLD']}` | فراغ→تحذير «لا جمهور» |
| حفظ الجمهور | `saveAudience` | `/analyst/audience` | PUT | `{audiences:[...]}` | متفائل + تراجع عند الفشل |
| نشر توصية | `publishRecommendation` | `/analyst/recommendations` | POST | `{symbol,direction,entry,tp1,tp2?,tp3?,sl,secured_at?,note?,audiences[]}` → التوصية | تحقق A02 أولاً (SignalValidator) |

## أدوات التوصية (A06–A10)

| الأداة | Endpoint | Method | يرسل | يستبدل الحالة بـ |
|---|---|---|---|---|
| ضرب TP1/TP2/TP3 | `/analyst/recommendations/{id}/hit-target` | POST | `{target:1\|2\|3}` | tp1_hit/tp2_hit/tp3_completed |
| تأمين الصفقة | `.../secure` | POST | `{price}` (مبدئياً = entry) | be_secured |
| تعديل الأهداف | `.../targets` | PUT | `{tp1,tp2?,tp3?,sl}` | نفس الحالة + أسعار جديدة |
| ضرب SL | `.../hit-sl` | POST | — | sl_hit |
| إغلاق يدوي | `.../close` | POST | — | closed_manual |
| تعزيز العدادات | `.../boost` | POST | `{likes,registrations}` | نفس الحالة + عدادات جديدة |

الاستجابة المتوقعة لكل أداة: كائن التوصية المحدّث كاملاً (يستبدل النموذج المحلي).
401/403 → فشل صلاحية، ≥400 → فشل مع رسالة، فشل شبكة → SnackBar إعادة.

## صندوق VIP (A04/A05)

| الوظيفة | Endpoint | Method | الحقول | الحالات |
|---|---|---|---|---|
| المحادثات | `/analyst/vip/conversations` | GET | `[{id,subscriber_name,unread,last_message,last_message_at,avatar_url?}]` | Loading/Empty/Error |
| رسائل محادثة | `/analyst/vip/conversations/{id}/messages` | GET | `[{id,text,sender:'analyst'\|'subscriber',created_at}]` | تحميل ثم قائمة |
| إرسال رسالة | نفس المسار | POST | `{text}` → الرسالة | متفائل sending→sent/failed+Retry |

## أحداث Socket.IO (للتأكيد)

| الحدث | الاتجاه | المستهلك | الأثر |
|---|---|---|---|
| `channel:update` | S→C | ChannelController | إضافة/تحديث عنصر بث |
| `recommendation:update` | S→C | ChannelController | استبدال التوصية → تبديل البطاقة/الأدوات لحالتها |
| `vip:message` | S→C | InboxController | `{conversation_id, message}` → إدراج + تصفير غير المقروء |
| `join` | C→S | SocketService | `emit('join','analyst')` بعد كل اتصال (بدون تكرار معالجات) |

## حدود النصوص المعتمدة

- رسالة القناة: **4000 حرف** (`AppConfig.channelMessageMaxLength` + maxLength في الحقل).
- ملاحظة المحلل: **2000 حرف** (`AppConfig.analystNoteMaxLength`).

## الرموز المدعومة

`kSupportedSymbols = ['XAUUSD']` في `features/create/create_sheets.dart` —
القائمة الحقيقية من المشروع الفعلي تُضاف هنا (مكان واحد).
