import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'core/l10n/localization_controller.dart';
import 'core/config/app_config.dart';
import 'core/network/api_client.dart';
import 'core/storage/staff_session_store.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'data/repositories/support_repository.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  final store = StaffSessionStore();
  final themeCtrl = ThemeController()..load();
  LocalizationController.instance.load();
  final api = ApiClient(tokenProvider: () => store.token);
  final repo = SupportRepository(api);
  final session = SessionController(store, repo)
    ..registerUnauthorizedHandler(api);
  // Reference-flavor preview bootstrap: performs the REAL staff login+MFA
  // against the local reference server before the UI mounts (?demo=1).
  if (AppConfig.flavor == 'local-reference' &&
      Uri.base.queryParameters['demo'] == '1') {
    try {
      final r = await repo.completeDemoLogin();
      await session.completeLogin(r.token, r.employee);
    } catch (_) {
      // Preview falls back to the normal login screen on failure.
    }
  }

  runApp(
    MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: api),
        Provider<SupportRepository>.value(value: repo),
        ChangeNotifierProvider<SessionController>.value(value: session),
        ChangeNotifierProvider<ThemeController>.value(value: themeCtrl),
        ChangeNotifierProvider<LocalizationController>.value(
            value: LocalizationController.instance),
      ],
      child: Builder(
        builder: (context) {
          // Warm the theme before first frame so the splash reads correctly.
          AppTheme.dark();
          context.read<SessionController>().boot();
          return const SupportApp();
        },
      ),
    ),
  );
}
