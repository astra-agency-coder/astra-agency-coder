import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/widgets/common_widgets.dart';
import 'auth_controller.dart';

/// Wrong-App (G04): an analyst account opened the trader app (or vice versa).
/// Clean screen, swap icon, explanation, logout only. No analyst features.
class WrongAppScreen extends StatelessWidget {
  const WrongAppScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final auth = context.watch<AuthController>();
    final isAnalystHere = auth.isWrongApp; // analyst account in user app

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(AyzrSpacing.xxl),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 92,
                    height: 92,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: c.primary.withValues(alpha: 0.10),
                      border: Border.all(
                          color: c.primary.withValues(alpha: 0.6)),
                      boxShadow: [
                        BoxShadow(color: c.glowSoft, blurRadius: 24),
                      ],
                    ),
                    child: Icon(Icons.swap_horiz_rounded,
                        size: 44, color: c.cyan),
                  ),
                ),
                const SizedBox(height: AyzrSpacing.xxl),
                Text(
                  l.t(S.wrongAppTitle),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.screenTitle,
                      fontWeight: FontWeight.w800,
                      color: c.textPrimary),
                ),
                const SizedBox(height: AyzrSpacing.lg),
                Text(
                  isAnalystHere
                      ? l.t(S.wrongAppTraderMsg)
                      : l.t(S.wrongAppAnalystMsg),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.body,
                      height: 1.7,
                      color: c.textSecondary),
                ),
                const SizedBox(height: AyzrSpacing.xxxl),
                PrimaryButton(
                  label: l.t(S.logout),
                  icon: Icons.logout_rounded,
                  onPressed: () async {
                    await auth.logout();
                    if (context.mounted) {
                      Navigator.of(context, rootNavigator: true)
                          .pushNamedAndRemoveUntil('/login', (_) => false);
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
