import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../app.dart';
import '../../core/config.dart';
import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/tier_badge.dart';
import '../shell/home_shell.dart';

/// Fast Authentication & Onboarding (04 reference, screen 1):
/// AYZR logo, quick Google account, email/password login & registration.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _googleSignIn = GoogleSignIn(serverClientId: AppConfig.googleClientId);
  bool _isRegisterMode = false;
  String _fullName = '';

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final auth = ref.read(authProvider.notifier);
    final ok = _isRegisterMode
        ? await auth.register(_fullName.trim(), _emailCtrl.text.trim(), _passwordCtrl.text)
        : await auth.login(_emailCtrl.text.trim(), _passwordCtrl.text);
    if (!mounted) return;
    if (ok) {
      await connectRealtime();
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const HomeShell()),
      );
    }
  }

  Future<void> _googleSignInFlow() async {
    if (AppConfig.googleClientId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(context.l10n.authError)),
      );
      return;
    }
    try {
      final account = await _googleSignIn.signIn();
      if (account == null) return; // user cancelled
      final authn = await account.authentication;
      if (authn.idToken == null || authn.idToken!.isEmpty) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(context.l10n.authError)),
        );
        return;
      }
      final ok = await ref.read(authProvider.notifier).googleSignIn(authn.idToken!);
      if (!mounted) return;
      if (ok) {
        await connectRealtime();
        if (!mounted) return;
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const HomeShell()),
        );
      }
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(context.l10n.authError)),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final auth = ref.watch(authProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: 12),
                Center(
                  child: Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: AyzrColors.gold, width: 2),
                      boxShadow: [
                        BoxShadow(
                          color: AyzrColors.gold.withValues(alpha: 0.3),
                          blurRadius: 36,
                        ),
                      ],
                    ),
                    child: const Center(
                      child: Text(
                        'AYZR',
                        style: TextStyle(
                          color: AyzrColors.goldBright,
                          fontSize: 19,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 2.4,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 22),
                Center(
                  child: Text(
                    _isRegisterMode ? l.register : l.welcomeBack,
                    style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w900),
                  ),
                ),
                const SizedBox(height: 4),
                Center(
                  child: Text(
                    l.loginSubtitle,
                    style: TextStyle(fontSize: 12, color: muted),
                  ),
                ),
                const SizedBox(height: 22),

                // Google quick sign-in — dark glass with gold border.
                Container(
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    color: AyzrColors.gold.withValues(alpha: 0.08),
                    border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.5)),
                  ),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: auth.busy ? null : _googleSignInFlow,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.g_translate_rounded, size: 20, color: AyzrColors.goldBright),
                          const SizedBox(width: 8),
                          Text(
                            l.continueWithGoogle,
                            style: const TextStyle(
                              color: AyzrColors.goldBright,
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                Row(
                  children: [
                    const Expanded(child: Divider()),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      child: Text(l.or, style: TextStyle(fontSize: 11, color: muted)),
                    ),
                    const Expanded(child: Divider()),
                  ],
                ),
                const SizedBox(height: 12),

                if (_isRegisterMode) ...[
                  TextField(
                    decoration: InputDecoration(
                      hintText: l.fullName,
                      prefixIcon: const Icon(Icons.person_outline, size: 19),
                    ),
                    onChanged: (v) => _fullName = v,
                  ),
                  const SizedBox(height: 10),
                ],
                TextField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  textDirection: TextDirection.ltr,
                  decoration: InputDecoration(
                    hintText: l.email,
                    prefixIcon: const Icon(Icons.alternate_email_rounded, size: 19),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _passwordCtrl,
                  obscureText: true,
                  textDirection: TextDirection.ltr,
                  decoration: InputDecoration(
                    hintText: l.password,
                    prefixIcon: const Icon(Icons.lock_outline_rounded, size: 19),
                  ),
                ),

                if (auth.error != null) ...[
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AyzrColors.crimson.withValues(alpha: 0.5)),
                      color: AyzrColors.crimson.withValues(alpha: 0.1),
                    ),
                    child: Text(
                      auth.error!,
                      style: const TextStyle(color: AyzrColors.crimson, fontSize: 12.5),
                    ),
                  ),
                ],

                const SizedBox(height: 16),
                FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: AyzrColors.gold.withValues(alpha: 0.16),
                    foregroundColor: AyzrColors.goldBright,
                    side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  onPressed: auth.busy ? null : _submit,
                  child: auth.busy
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AyzrColors.goldBright,
                          ),
                        )
                      : Text(
                          _isRegisterMode ? l.register : l.login,
                          style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
                        ),
                ),

                const SizedBox(height: 12),
                Center(
                  child: TextButton(
                    onPressed: () => setState(() => _isRegisterMode = !_isRegisterMode),
                    child: Text.rich(
                      TextSpan(
                        text: _isRegisterMode ? l.haveAccount : l.noAccount,
                        children: [
                          TextSpan(
                            text: ' ${_isRegisterMode ? l.login : l.register}',
                            style: const TextStyle(
                              color: AyzrColors.goldBright,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                        style: TextStyle(fontSize: 12.5, color: muted),
                      ),
                    ),
                  ),
                ),

                const SizedBox(height: 8),
                const Center(child: TierBadge(tier: 'VIP_GOLD', compact: true)),
                const SizedBox(height: 14),
                Center(
                  child: Text(
                    l.cryptoOnlyNote,
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 10.5, color: muted),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
