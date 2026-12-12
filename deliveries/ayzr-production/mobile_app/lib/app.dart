import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/api/api_client.dart';
import 'core/api/socket_service.dart';
import 'core/l10n/app_localizations.dart';
import 'core/theme/ayzr_theme.dart';
import 'main.dart';
import 'providers/auth_provider.dart';
import 'screens/auth/login_screen.dart';
import 'screens/shell/home_shell.dart';

/// Boot gate: shows the branded splash while auth bootstrap + FCM + realtime
/// connect, then routes to Login or the 5-tab home shell.
class AppBootGate extends ConsumerStatefulWidget {
  const AppBootGate({super.key});

  @override
  ConsumerState<AppBootGate> createState() => _AppBootGateState();
}

class _AppBootGateState extends ConsumerState<AppBootGate> {
  bool _booted = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _boot());
  }

  Future<void> _boot() async {
    // Anti-leak screen protection (Android FLAG_SECURE).
    await enableSecureScreens();

    final auth = ref.read(authProvider);
    if (auth.isAuthenticated) {
      final token = await ApiClient.instance.tokens.access;
      if (token != null && token.isNotEmpty) {
        SocketService.instance.connect(token);
      }
      await bootstrapPushNotifications(ref);
    }

    if (mounted) setState(() => _booted = true);
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final l = context.l10n;

    if (!_booted || !auth.initialized) return const _Splash(l: l);

    if (!auth.isAuthenticated) return const LoginScreen();

    return const HomeShell();
  }
}

/// Convenience hook used after login/register to open the realtime channel.
Future<void> connectRealtime() async {
  final token = await ApiClient.instance.tokens.access;
  if (token != null && token.isNotEmpty) {
    SocketService.instance.connect(token);
  }
}

class _Splash extends StatelessWidget {
  const _Splash({required this.l});

  final AppLocalizations l;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AyzrColors.obsidian,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 92,
              height: 92,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: AyzrColors.gold, width: 2),
                boxShadow: [
                  BoxShadow(color: AyzrColors.gold.withValues(alpha: 0.35), blurRadius: 42),
                ],
              ),
              child: const Center(
                child: Text(
                  'AYZR',
                  style: TextStyle(
                    color: AyzrColors.goldBright,
                    fontSize: 22,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 3,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 18),
            Text(l.tagline, style: const TextStyle(color: AyzrColors.textMutedDark)),
            const SizedBox(height: 26),
            const SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(strokeWidth: 2.4, color: AyzrColors.gold),
            ),
          ],
        ),
      ),
    );
  }
}
