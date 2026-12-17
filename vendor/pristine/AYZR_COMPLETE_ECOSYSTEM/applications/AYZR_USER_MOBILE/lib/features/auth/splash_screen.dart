import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import 'auth_controller.dart';

/// Splash (G01): logo + tagline + brand loader while restoring the session
/// and connecting. No buttons, no bottom nav.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _glow =
      AnimationController(vsync: this, duration: const Duration(seconds: 2))
        ..repeat(reverse: true);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final auth = context.read<AuthController>();
      await auth.restoreSession();
      if (!mounted) return;
      final user = auth.user;
      if (user == null) {
        Navigator.of(context, rootNavigator: true)
            .pushReplacementNamed('/login');
      } else if (auth.isWrongApp) {
        Navigator.of(context, rootNavigator: true)
            .pushReplacementNamed('/wrong-app');
      } else {
        Navigator.of(context, rootNavigator: true)
            .pushReplacementNamed('/shell');
      }
    });
  }

  @override
  void dispose() {
    _glow.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Scaffold(
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AnimatedBuilder(
                animation: _glow,
                builder: (context, _) => Container(
                  width: 120,
                  height: 120,
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: c.glow.withValues(
                            alpha: 0.35 + 0.3 * _glow.value),
                        blurRadius: 40,
                        spreadRadius: 4,
                      ),
                    ],
                  ),
                  child:
                      Image.asset('assets/brand/AYZR_Logo_Symbol_Only.png'),
                ),
              ),
              const SizedBox(height: AyzrSpacing.lg),
              Text(
                'AYZR FX',
                style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.heroNumber,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 6,
                  color: c.textPrimary,
                ),
              ),
              const SizedBox(height: AyzrSpacing.sm),
              Text(
                l.t(S.tagline),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    color: c.textSecondary),
              ),
              const SizedBox(height: AyzrSpacing.xxl),
              SizedBox(
                width: 30,
                height: 30,
                child: CircularProgressIndicator(
                  strokeWidth: 2.6,
                  color: c.cyan,
                  backgroundColor: c.border,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
