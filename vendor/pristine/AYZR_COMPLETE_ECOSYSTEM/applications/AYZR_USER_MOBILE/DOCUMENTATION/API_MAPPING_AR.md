# خريطة الـAPI — شاشة ↔ خدمة ↔ نقطة اتصال

> **قراءة إلزامية أولاً:** كود المشروع الأصلي (الـBackend) لم يكن ضمن مدخلات
> هذه المهمة، لذا **المسارات** في العمود الثالث هي نقاط ربط معلنة في
> `lib/core/config/app_config.dart` (class `Endpoints`) يجب تأكيدها أو تعديلها
> من هذا الملف الوحيد. **العقود** (الحقول المتوقعة) مكتوبة أدناه بالتفصيل،
> وكل Model يقبل أسماء حقول بديلة شائعة كما هو موثق في عمود "الحقول".
> بعد تعديل المسارات لا حاجة لتغيير أي كود آخر.

| الشاشة | الـRepository/الدالة | Endpoint (للتأكيد) | Method | الحقول المتوقعة | حالات الاستجابة |
|---|---|---|---|---|---|
| Splash (G01) | `AuthRepository.restoreSession` | `/auth/me` | GET | `id,name,email,tier,role,public_id,renewal_date` | 200→استكمال، 401→مسح الجلسة، شبكة→بقاء الجلسة المخزنة |
| Login (G02) | `AuthRepository.login` | `/auth/login` | POST | يرسل `{email,password}` ويتوقع `{token\|access_token, user:{...}}` | 200→Shell، 401→صندوق «بيانات غير صحيحة»، شبكة→رسالة اتصال |
| Register (G03) | `AuthRepository.register` | `/auth/register` | POST | `{name,email,password}` → `{token, user}` | 200→Shell، 4xx→SnackBar خطأ |
| Google (G02) | رابط خارجي | `/auth/google` | GET | OAuth مملوك للخادم | يفتح من زر Google |
| Logout (G04/U16) | `AuthRepository.logout` | `/auth/logout` | POST | — | فشله لا يمنع تسجيل الخروج المحلي |
| الرئيسية U01 | `HomeRepository.banners` | `/banners` | GET | `[{id,title,subtitle,image?,cta_label?,cta_route?,order}]` | فراغ→بانر افتراضي معتمد، خطأ→حالة خطأ |
| نبض الجلسة U01 | `HomeRepository.session` | `/market/session` | GET | `{session,phase,active}` | closed→«السوق مغلق» |
| شريط الخبر U01 | `HomeRepository.upcomingNews` | `/news/upcoming` | GET | `{title,published_at}` | فراغ→إخفاء الشريط |
| أرقام المنصة U01 | `HomeRepository.stats` | `/stats/platform` | GET | `{users,total_profits,avg_vip_profit}` | تحميل ثم خطأ إن فشل |
| التوصيات U03 | `RecommendationsRepository.list` | `/recommendations?page&limit` | GET | `[{id,symbol,direction,status,created_at,watermark,likes,registrations,entry,tp1,tp2,tp3,sl,secured_at,result_pips,audience,note,timeline[],liked,registered,locked}]` | فراغ→EmptyState، خطأ→ErrorState + Retry |
| التفاعل (Like) | `toggleLike` | `/recommendations/{id}/like` | POST | يرسل `{like:bool}` → `{likes,liked}` | متفائل ثم تأكيد؛ فشل→تراجع |
| التفاعل (Register) | `toggleRegister` | `/recommendations/{id}/register` | POST | `{register:bool}` → `{registrations,registered}` | متفائل ثم تأكيد؛ فشل→تراجع |
| تفاصيل U11 | `RecommendationsRepository.details` | `/recommendations/{id}` | GET | نفس حقول القائمة + `note,timeline` | خطأ→ErrorState |
| المجتمع U15 | `CommunityRepository.mySummary` | `/community/me` | GET | `{public_id,net_points,win_rate,streak,trades}` | خطأ→ErrorState |
| أفضل المتداولين U15 | `CommunityRepository.topTraders` | `/community/top` | GET | `[{id,name,public_id,tier,pips,trades,win_rate,rank}]` | فراغ→EmptyState |
| أداء الحساب U16/U17 | `ProfileRepository.performance` | `/profile/performance` | GET | `{net_points,win_rate,streak,trades,last_trades:[{symbol,direction,pips}]}` | فراغ→قسم فارغ بدون اختراع أرقام |
| الإعدادات U18 | `SettingsRepository.load/save` | `/settings` | GET/PUT | `{new_rec,tp_hit,be_secured,analyst_updates}` (bool) | فشل→بقاء الحالة المحلية |
| التذاكر U19 | `SupportRepository.tickets` | `/support/tickets` | GET | `[{id,subject,status:last_message,created_at}]`، status ∈ open/answered/closed | فراغ→EmptyState |
| تذكرة جديدة U20 | `SupportRepository.create` | `/support/tickets` | POST | `{subject,message}` → TicketModel | نجاح→SnackBar + إدراج أعلى القائمة |
| محادثة تذكرة U21 | `messages / sendMessage` | `/support/tickets/{id}/messages` | GET/POST | `[{id,text,sender,created_at}]`، إرسال `{text}` | متفائل sending→sent/failed+Retry |
| محادثة المحلل U22/U23 | `VipChatRepository.messages/send` | `/analyst/chat/messages` | GET/POST | `[{id,text,sender:user\|analyst,created_at}]` | VIP فقط؛ متفائل مع failed+Retry |

## أحداث Socket.IO (للتأكيد بالمثل)

| الحدث | الاتجاه | المستهلك | الأثر |
|---|---|---|---|
| `recommendation:new` | S→C | SignalsController | إدراج توصية جديدة أعلى التغذية |
| `recommendation:update` | S→C | SignalsController | استبدال النموذج → تبديل البطاقة لحالتها (320ms) |
| `market:session` | S→C | HomeController | تحديث نبض الجلسة |
| `news:upcoming` | S→C | HomeController | إظهار/إخفاء شريط الخبر + العد التنازلي |
| `stats:platform` | S→C | HomeController | تحديث أرقام المنصة |
| `chat:vip:message` | S→C | VipChatController | رسالة لحظية |
| `chat:ticket:message` | S→C | SupportController | رسالة تذكرة لحظية |
| `community:update` | S→C | (مُعلن — يُربط عند الحاجة) | تحديث لوحة المجتمع |
| `join` | C→S | SocketService | الانضمام لغرفة `user` بعد كل اتصال |

ملاحظة: بعد كل إعادة اتصال لا يُعاد تسجيل المعالجات (لا تكرار أحداث)، ويُعاد
الانضمام للغرفة فقط؛ يُتوقع من الخادم إرسال لقطة حالة (Snapshot) عند الـjoin.


## ملاحق جولة التعديلات الثانية

| الوظيفة | Endpoint (TO-CONFIRM) | Method | الحقول |
|---|---|---|---|
| إرفاق صورة بتذكرة | `/support/tickets/{id}/attachments` | POST | multipart: `image` + `text` اختياري → `{id,text,image,created_at}` |
| صورة في محادثة المحلل | `/vip/chat/attachments` | POST | multipart: `image` + `text` اختياري → رسالة بعنوان الصورة |

- رسالة تحتوي صورة: `image` أو `image_url` أو `attachment_url` (يُقبل أي اسم منها).
- المعاينة المحلية أثناء الإرسال تُعرض من الملف المُختار ثم تستبدل برابط الخادم.
- تنزيل الصورة يتم من الجهاز (معرض/متصفح) — لا يحتاج endpoint.
- «منحنى أرباحك» يُشتق من `last_trades` الموجودة في `/users/performance` — لا endpoint جديد.
