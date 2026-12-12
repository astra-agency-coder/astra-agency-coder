import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';

import 'app.dart';
import 'core/l10n/app_localizations.dart';
import 'core/theme/ayzr_theme.dart';
import 'providers/auth_provider.dart';

/// FCM background handler must be a top-level function.
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  debugPrint('AYZR background push: ${message.notification?.title ?? message.data['type']}');
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Portrait-only, premium app feel.
  await SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(statusBarBrightness: Brightness.dark),
  );

  // Push notifications (FCM) — a safe no-op until the operator installs their
  // own google-services.json / GoogleService-Info.plist (see DEPLOYMENT_GUIDE).
  await _initFcm();

  runApp(const ProviderScope(child: AyzrApp()));
}

Future<void> _initFcm() async {
  if (kIsWeb) return;
  try {
    await Firebase.initializeApp();
  } on Exception catch (_) {
    // Firebase config not installed yet — app still runs without pushes.
    return;
  }
  FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);
}

/// FLAG_SECURE on Android: blocks screenshots, screen recording and the
/// recents-thumbnail ("حظر لقطات الشاشة والنسخ مفعل"). Applied through the
/// AYZR MainActivity method channel; the flutter_windowmanager package calls
/// the same system flag and is used by the screens layer as the public API.
Future<void> enableSecureScreens() async {
  if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
  const channel = MethodChannel('com.ayzr.app/secure');
  try {
    await channel.invokeMethod<void>('enableFlagSecure');
  } on PlatformException {
    // Emulators without WindowManager support — watermark stays as mitigation.
  }
}

class AyzrApp extends StatelessWidget {
  const AyzrApp({super.key});

  @override
  Widget build(BuildContext context) {
    return Consumer(
      builder: (context, ref, _) {
        final settings = ref.watch(settingsProvider);
        return MaterialApp(
          title: 'AYZR',
          debugShowCheckedModeBanner: false,
          theme: AyzrTheme.light(),
          darkTheme: AyzrTheme.dark(),
          themeMode: settings.themeMode == 'light' ? ThemeMode.light : ThemeMode.dark,
          locale: Locale(settings.localeCode),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
            AppLocalizations.delegate,
          ],
          home: const AppBootGate(),
          builder: (context, child) {
            // Cairo across the whole app — Arabic-first typography.
            return DefaultTextStyle(
              style: GoogleFonts.cairo(textStyle: Theme.of(context).textTheme.bodyMedium),
              child: child ?? const SizedBox.shrink(),
            );
          },
        );
      },
    );
  }
}

/// Called once after first frame to publish the FCM token to the backend.
Future<void> bootstrapPushNotifications(WidgetRef ref) async {
  try {
    final messaging = FirebaseMessaging.instance;
    await messaging.requestPermission(alert: true, badge: true, sound: true);
    final token = await messaging.getToken();
    if (token != null && token.isNotEmpty) {
      secureFcmTokenProvider = token;
      await ref.read(authProvider.notifier).registerDeviceToken();
    }
    FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      // Foreground pushes are surfaced as in-app snackbars by the shell.
    });
  } on Exception {
    // Firebase not configured — continue without pushes.
  }
}
