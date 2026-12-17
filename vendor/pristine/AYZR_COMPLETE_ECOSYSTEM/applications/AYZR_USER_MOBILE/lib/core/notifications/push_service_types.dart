/// أنواع مشتركة بين منصة الإشعارات الفعلية (IO) وبديل الويب.
/// الفصل ضروري لبناء الويب دون dart:io/firebase غير المهيأ — سلوك أندرويد كما هو.
library push_service_types;

enum PushStatus { uninitialized, initialized, unavailable }

enum PermissionOutcome {
  grantedRegistered,
  grantedRegisterFailed,
  denied,
  unavailable,
}
