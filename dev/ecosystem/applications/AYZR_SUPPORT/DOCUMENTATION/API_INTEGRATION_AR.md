# التكامل مع Backend الحالي — عقد الـAPI الكامل

## الوضع الفعلي المفحوص

- المصدر الخلفي الحقيقي لم يكن ضمن مدخلات المهمة، وتمت مراجعة منظومة AYZR المعروفة عبر كاتالوج تطبيق AYZR User المعتمد: فيه مسارات المستخدم (`/auth/*`, `/support/tickets*`, `/stats/*`) وأدوار (`user`/`analyst`) — **لا توجد مسارات موظفين إدارية** (`/staff/*`) ولا سجلات مالية إدارية حالياً.
- لذلك بنيت كل واجهات التطبيق على **عقد `/staff/*` موثق أدناه** بنفس أسلوب كاتالوج المنظومة، وأرفقت `reference_server/server.js` خادم تطوير مرجعي ينفذه فعلياً كاملاً (بما فيه فرض الصلاحيات وMFA وIdempotency والتدقيق) — ليجرى الاختبار والمعاينة الحية الآن، ولتحديد ما يجب إضافته في الخادم الإنتاجي بدقة.
- **مبدأ حاكم**: كل المسارات تُقرأ من `lib/core/config/app_config.dart` فقط (ملف واحد) — ضبط المسارات الحقيقية لاحقاً لا يمس أي شاشة أو مستودع.

## العقد الكامل

### المصادقة والجلسة
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/auth/login` | POST | `{email,password}` → `{mfaRequired:true, mfaTicket}` أو `{token,employee}` |
| `/staff/auth/mfa/verify` | POST | `{mfaTicket,code}` → `{token,employee}` (الرمز ست-أرقام؛ TOTP لاحقاً) |
| `/staff/auth/me` | GET | الموظف الحالي + roles + permissions (مصدر الصلاحيات) |
| `/staff/auth/logout` | POST | إبطال الجلسة خادمياً أيضاً |
| `/staff/auth/password` | POST | تغيير كلمة المرور (تدقيق) |

### لوحة الدعم
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/dashboard` | GET | عدادات: مستخدمون، تذاكر (4 حالات)، اشتراكات (نشطة/Pro/VIP/موقوفة)، طلبات مراجعة |
| `/staff/activity` | GET | آخر العمليات (نوعها/وقتها/الموظف) |

### المستخدمون
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/users?q&page&pageSize&tier&status` | GET | بحث مُصفّح (ID/اسم/بريد/Public ID/مرجع معاملة) |
| `/staff/users/:id` | GET | ملف متكامل + اشتراك حالي + ملخص مالي حسب الصلاحية (فتحه يسجل بالتدقيق) |

### الاشتراكات
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/subscriptions?userId&q&plan&status&operator&from&to&page` | GET | سجل الاشتراكات الكامل |
| `/staff/subscriptions/activate` | POST + Idempotency-Key | `{userId,plan,months,activationType,paymentTxId?,reason,notes,startAt?}` — الخادم يتحقق من الدفع بنفسه ويرفض غير المؤكد (409)، ويرفض manual/comp دون صلاحية أعلى (403) |
| `/staff/subscriptions/suspend` | POST + Idempotency-Key | `{subscriptionId,mode:suspend\|cancelAtEnd\|fix,reason,notes?}` |

### السجلات المالية (قراءة فقط)
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/financial/transactions?userId&type&currency&network&status&q&from&to&minAmount&maxAmount&page` | GET | القائمة المفلترة (فتحها يسجل بالتدقيق) |
| `/staff/financial/transactions/:id` | GET | التفاصيل + عنوان المحفظة وفق الصلاحية + timeline |
| `/staff/financial/summary` | GET | إجماليات **حسب العملة منفصلة** |

### الدعم
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/tickets?status&q&assignedTo&page` | GET | قائمة التذاكر بنطاق الموظف |
| `/staff/tickets/:id` | GET | `{ticket, messages}` (الملاحظات الداخلية بعلامة note) |
| `/staff/tickets/:id/messages` | POST + Idempotency-Key | `{body}` → رسالة موظف |
| `/staff/tickets/:id/notes` | POST + Idempotency-Key | `{body}` → ملاحظة داخلية (لا تُسلَّم للمستخدم) |
| `/staff/tickets/:id/assign` | POST | `{assigneeId}` |
| `/staff/tickets/:id/status` | POST | `{status, reason}` (تدقيق) |
| `/staff/reply-templates` | GET | قوالب الردود المركزية |

### الإشعارات والتدقيق والتقارير
| المسار | الطريقة | العقد |
|---|---|---|
| `/staff/notifications?page` | GET | إشعارات الموظف المرتبطة بصلاحياته |
| `/staff/notifications/read` | POST | `{all:true}` أو `{ids}` |
| `/staff/audit?operator&affectedUser&action&from&to&page` | GET | سجل التدقيق (قراءة فقط) |
| `/staff/reports?range` | GET | ملخص الفترة (تذاكر/زمن استجابة/أداء/اشتراكات/أحجام بالعملة) |
| `/staff/reports/export` | POST + Idempotency-Key | `{report,range,format:csv\|pdf}` (تدقيق بنطاق التصدير) |

### Socket.IO (أسماء موثقة في `SocketEvents`)
Server→Client: `staff:ticket:new`, `staff:ticket:message`, `staff:ticket:updated`, `staff:notification`, `staff:dashboard:updated` — Client→Server: `join` بغرف `staff` و`ticket:<id>`.

## قواعد الربط المطبقة

1. لم يخترع التطبيق endpoints خارج هذا العقد الموثق، ولم يكرر منطق الاشتراكات داخله.
2. الهاتف ليس مصدر الحقيقة المالية — كل شيء من الخادم، والعمليات الحساسة خادمية.
3. Pagination في كل البيانات الكثيفة (مستخدمون/تذاكر/مالية/اشتراكات/تدقيق/إشعارات).
4. أخطاء الشبكة موحدة (`ApiException` + رسائل عربية مناسبة) + معالجة الضعف.
5. منع تكرار العمليات الحساسة عبر `Idempotency-Key` في كل POST مؤثر.
6. نتائج العمليات تُسجل (وبرفض الصلاحيات أيضاً).

## ما يجب إضافته في الخادم الإنتاجي (قائمة تنفيذ محددة)

1. سطح `/staff/*` بأكمله أعلاه (المصادقة منفصلة عن مستخدمي المنصة + MFA إلزامي).
2. جدول موظفين وأدوار وصلاحيات (قابل للتوسع) — المصفوفة الافتراضية موثقة في `PERMISSIONS_MATRIX_AR.md`.
3. جدول تدقيق append-only + حفظ IP/الجهاز + منع موظفي الدعم من التعديل/الحذف.
4. مسارات قراءة مالية بنطاقات حقول (حجب عنوان المحفظة عن نطاقات أدنى).
5. أحداث Socket بمسميات `staff:*` أعلاه + غرف.
6. قوالب ردود مركزية قابلة للإدارة.
7. تأكيد التطابق النهائي للمسارات في ملف واحد `app_config.dart` ثم حذف الخادم المرجعي من بيئة الإنتاج (للتطوير فقط).
