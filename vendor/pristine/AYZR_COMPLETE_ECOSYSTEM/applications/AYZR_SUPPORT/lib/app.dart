import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/config/app_config.dart';
import 'core/l10n/app_strings.dart';
import 'core/l10n/localization_controller.dart';
import 'core/network/api_client.dart';
import 'core/network/socket_service.dart';
import 'core/permissions/permissions.dart';
import 'data/repositories/support_repository.dart';
import 'core/storage/staff_session_store.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/design_tokens.dart';
import 'core/theme/theme_controller.dart';
import 'features/auth/login_screen.dart';
import 'features/shell/support_shell.dart';

/// Session controller — auth state, MFA flow, idle-timeout enforcement.
class SessionController extends ChangeNotifier {
  SessionController(this._store, this._repo);

  final StaffSessionStore _store;
  final SupportRepository _repo;
  Timer? _idleTimer;

  bool _booted = false;
  bool get booted => _booted;
  bool get hasSession => _store.hasSession && !_idleExpired;
  bool _idleExpired = false;
  bool get idleExpired => _idleExpired;

  EmployeeAccount? get employee => _store.employee;
  String? get token => _store.token;

  Future<void> boot() async {
    debugPrint('[session] boot start');
    try {
      await _store.load();
      debugPrint('[session] loaded: tok=${_store.token} emp=${_store.employee?.id} perms=${_store.employee?.permissions.length}');
    } catch (e, st) {
      debugPrint('[session] load error: $e\n$st');
    }
    _booted = true;
    if (hasSession) _startIdleTimer();
    debugPrint('[session] boot done, hasSession=$hasSession');
    notifyListeners();
  }

  /// Called after any user interaction; refreshes idle-expiry checkpoint.
  void touch() {
    if (!hasSession) return;
    _store.touchActivity();
    _idleExpired = false;
    _restartIdleTimer();
  }

  void _startIdleTimer() => _restartIdleTimer();

  void _restartIdleTimer() {
    _idleTimer?.cancel();
    _idleTimer = Timer.periodic(const Duration(seconds: 30), (_) async {
      final last = _store.lastActivityMs;
      final idleMin =
          (DateTime.now().millisecondsSinceEpoch - last) / 60000.0;
      if (idleMin >= AppConfig.idleTimeoutMinutes) {
        _idleExpired = true;
        await endSession(notify: false);
        notifyListeners();
      }
    });
  }

  Future<void> completeLogin(String token, EmployeeAccount employee) async {
    await _store.save(token, employee);
    _idleExpired = false;
    _startIdleTimer();
    SupportSocket.instance.connect(token: token);
    notifyListeners();
  }

  Future<void> endSession({bool notify = true}) async {
    _idleTimer?.cancel();
    try {
      await _apiLogout();
    } catch (_) {
      // Local teardown proceeds even if the server is unreachable.
    }
    SupportSocket.instance.disconnect();
    await _store.clear();
    if (notify) notifyListeners();
  }

  Future<void> _apiLogout() => _repo.logout();

  void registerUnauthorizedHandler(ApiClient api) {
    api.onUnauthorized = (_) async {
      _idleExpired = false;
      await endSession(notify: false);
      notifyListeners();
    };
  }
}

/// Application root widget.
class SupportApp extends StatelessWidget {
  const SupportApp({super.key});

  @override
  Widget build(BuildContext context) {
    final session = context.watch<SessionController>();
    final l = LocalizationController.instance;
    final themeMode = context.watch<ThemeController>().mode;

    return EmployeeScope(
      employee: session.employee,
      child: MaterialApp(
        title: 'AYZR Support',
        debugShowCheckedModeBanner: false,
        locale: l.locale,
        builder: (context, child) {
          // RTL for Arabic, LTR otherwise. Any pointer interaction refreshes
          // the idle-session checkpoint without triggering widget rebuilds.
          return Directionality(
            textDirection: l.isRtl ? TextDirection.rtl : TextDirection.ltr,
            child: Listener(
              onPointerDown: (_) => session.touch(),
              child: child ?? const SizedBox.shrink(),
            ),
          );
        },
        supportedLocales: const [Locale('ar'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: AppTheme.dark(),
        darkTheme: AppTheme.dark(),
        themeMode: themeMode,
        home: AnimatedSwitcher(
          duration: const Duration(milliseconds: 280),
          child: !session.booted
              ? _Splash(key: const ValueKey('splash'))
              : session.hasSession
                  ? const SupportShell(key: ValueKey('shell'))
                  : LoginScreen(key: const ValueKey('login')),
        ),
      ),
    );
  }
}

class _Splash extends StatelessWidget {
  const _Splash({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: context.colors.bgBase,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 84,
              height: 84,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(24),
                gradient: context.colors.primaryGradient,
                boxShadow: [
                  BoxShadow(
                    color: context.colors.primary.withValues(alpha: 0.4),
                    blurRadius: 30,
                  ),
                ],
              ),
              child: const Icon(Icons.support_agent_rounded,
                  size: 42, color: Colors.white),
            ),
            const SizedBox(height: AyzrSpacing.lg),
            Text('AYZR Support',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.screenTitle,
                    fontWeight: FontWeight.w800,
                    color: context.colors.textPrimary)),
            const SizedBox(height: AyzrSpacing.lg),
            Text(context.t(S.loading),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    color: context.colors.textMuted)),
          ],
        ),
      ),
    );
  }
}
