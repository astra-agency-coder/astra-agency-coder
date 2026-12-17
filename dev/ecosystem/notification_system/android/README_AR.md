# Android FCM — ما دُمج فعلياً في AYZR_USER_MOBILE
- pubspec: firebase_core + firebase_messaging + flutter_local_notifications + flutter_secure_storage ✓
- lib/core/notifications/push_service.dart: تهيئة/إذن/توكن/تسجيل /api/v1/devices/Foreground/Background/Deep links ✓
- lib/features/notifications/notification_journey_sheet.dart: شاشة الشرح والإذن ومسار إعادة التفعيل ✓
- Manifest: POST_NOTIFICATIONS ✓ · Gradle: google-services مشروط بوجود الملف ✓ · settings: تعريف الإضافة 4.4.2 ✓
- المتبقي على المالك: google-services.json لحزمة com.ayzr.ayzr_user_app → android/app/ (08) ثم flutter build — البناء النهائي يتطلب Flutter SDK (غير متاح في بيئة التأسيس؛ الخطوات قياسية).
