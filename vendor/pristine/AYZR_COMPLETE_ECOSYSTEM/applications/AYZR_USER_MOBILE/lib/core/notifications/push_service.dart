/// واجهة خدمة الإشعارات: التنفيذ الفعلي على المنصات المدعومة (Android/iOS) عبر
/// push_service_io_impl.dart، وبديل صادق لا يُعطّل التطبيق على الويب (صندوق الوصول REST يعمل).
/// (تحقيق التوافق لبناء الويب للجولات البصرية — سلوك الإنتاج على أندرويد كما هو تماماً.)
library push_service;

import 'push_service_types.dart';
import 'push_service_stub.dart' if (dart.library.io) 'push_service_io_impl.dart' as impl;

export 'push_service_types.dart';
export 'push_service_stub.dart' if (dart.library.io) 'push_service_io_impl.dart';

/// تسجيل معالج الرسائل الخلفية — لا عمليات Firebase على الويب دون تهيئة.
void registerBackgroundHandler() => impl.pushRegisterBackgroundHandler();
