import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'app.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // SocketService is exposed read-only (context.read) — never listened to
  // through Provider. This disables provider's debug-only type assert for
  // that read-only dependency, per provider package documentation.
  Provider.debugCheckInvalidValueType = null;
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(statusBarColor: Colors.transparent),
  );
  runApp(const AyzrAnalystScope());
}
