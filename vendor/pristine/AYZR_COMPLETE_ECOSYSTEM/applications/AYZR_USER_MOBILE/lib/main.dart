import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app.dart';
import 'core/notifications/push_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Push background handler — must be registered before runApp (FCM contract).
  try {
    registerBackgroundHandler(); // توافق المنصات: يُسجَّل على IO — بلا عمليات Firebase على الويب
  } catch (_) {
    // Firebase config غير متاح (google-services.json) — الوضع الرشيق: الوب
    // يعمل كاملاً دون Push، وسجل الحالة يبقى "unavailable".
  }
  // Portrait-first mobile experience as approved; layouts stay responsive
  // across device sizes (brief section on responsiveness).
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(statusBarColor: Colors.transparent),
  );
  runApp(const AyzrAppScope());
}
