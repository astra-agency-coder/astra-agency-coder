import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/validators.dart';
import '../../core/widgets/common_widgets.dart';
import '../controllers.dart';

/// Splash (G01 style) — analyst brand loader while restoring the session.
class AnalystSplashScreen extends StatefulWidget {
  const AnalystSplashScreen({super.key});

  @override
  State<AnalystSplashScreen> createState() => _AnalystSplashScreenState();
}

class _AnalystSplashScreenState extends State<AnalystSplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _glow =
      AnimationController(vsync: this, duration: const Duration(seconds: 2))
        ..repeat(reverse: true);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final auth = context.read<AnalystAuthController>();
      // Never leave the user on the splash: any unexpected failure routes to
      // login; the controller itself is offline-tolerant.
      try {
        await auth.restoreSession().timeout(const Duration(seconds: 10));
      } catch (_) {
        // fall through to routing with whatever state we have
      }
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
            .pushReplacementNamed('/workspace');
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
                        color:
                            c.glow.withValues(alpha: 0.35 + 0.3 * _glow.value),
                        blurRadius: 40,
                        spreadRadius: 4,
                      ),
                    ],
                  ),
                  child: Image.asset('assets/brand/AYZR_Logo_Symbol_Only.png'),
                ),
              ),
              const SizedBox(height: AyzrSpacing.lg),
              Text(
                'AYZR ANALYST',
                style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.heroNumber - 4,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 5,
                  color: c.textPrimary,
                ),
              ),
              const SizedBox(height: AyzrSpacing.sm),
              Text(
                l.t(S.analystAccount),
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

/// Login — the analyst console entry (no Google button in the analyst
/// reference; email/password only per the workspace flow).
class AnalystLoginScreen extends StatefulWidget {
  const AnalystLoginScreen({super.key});

  @override
  State<AnalystLoginScreen> createState() => _AnalystLoginScreenState();
}

class _AnalystLoginScreenState extends State<AnalystLoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;
  String? _errorText;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  String? _trKey(S? key) =>
      key == null ? null : context.read<LocalizationController>().t(key);

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _errorText = null);
    final auth = context.read<AnalystAuthController>();
    final l = context.read<LocalizationController>();
    try {
      await auth.login(_email.text.trim(), _password.text);
      if (!mounted) return;
      if (auth.isWrongApp) {
        Navigator.of(context, rootNavigator: true)
            .pushReplacementNamed('/wrong-app');
        return;
      }
      AppSnackbars.success(context, l.t(S.loginSuccess));
      Navigator.of(context, rootNavigator: true)
          .pushReplacementNamed('/workspace');
    } on AuthFailure {
      setState(() => _errorText = l.t(S.invalidCredentials));
    } on NetworkFailure {
      setState(() => _errorText = l.t(S.networkError));
    } on AppFailure {
      setState(() => _errorText = l.t(S.errorGeneric));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final auth = context.watch<AnalystAuthController>();

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(AyzrSpacing.xl),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(
                        child: Image.asset(
                            'assets/brand/AYZR_Logo_Primary_Dark.png',
                            height: 72),
                      ),
                      const SizedBox(height: AyzrSpacing.xl),
                      Text(
                        'AYZR ANALYST',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.screenTitle,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 4,
                            color: c.textPrimary),
                      ),
                      const SizedBox(height: AyzrSpacing.sm),
                      Text(
                        l.t(S.loginSubtitle),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            color: c.textSecondary),
                      ),
                      const SizedBox(height: AyzrSpacing.xxl),
                      TextFormField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.email],
                        textInputAction: TextInputAction.next,
                        style: TextStyle(color: c.textPrimary),
                        decoration: InputDecoration(
                          labelText: l.t(S.email),
                          prefixIcon: Icon(Icons.alternate_email_rounded,
                              size: 20, color: c.textMuted),
                        ),
                        validator: (v) => _trKey(Validators.email(v)),
                      ),
                      const SizedBox(height: AyzrSpacing.md),
                      TextFormField(
                        controller: _password,
                        obscureText: _obscure,
                        textInputAction: TextInputAction.done,
                        onFieldSubmitted: (_) => _submit(),
                        style: TextStyle(color: c.textPrimary),
                        decoration: InputDecoration(
                          labelText: l.t(S.password),
                          prefixIcon: Icon(Icons.lock_outline_rounded,
                              size: 20, color: c.textMuted),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _obscure
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                              size: 20,
                              color: c.textMuted,
                            ),
                            onPressed: () =>
                                setState(() => _obscure = !_obscure),
                          ),
                        ),
                        validator: (v) => _trKey(Validators.password(v)),
                      ),
                      AnimatedSize(
                        duration: AyzrDurations.pageFade,
                        child: _errorText != null
                            ? Container(
                                margin:
                                    const EdgeInsets.only(top: AyzrSpacing.md),
                                padding: const EdgeInsets.all(AyzrSpacing.md),
                                decoration: BoxDecoration(
                                  borderRadius:
                                      BorderRadius.circular(AyzrRadii.inner),
                                  color: c.dangerContainer,
                                  border: Border.all(
                                      color: c.danger.withValues(alpha: 0.6)),
                                ),
                                child: Row(
                                  children: [
                                    Icon(Icons.error_outline_rounded,
                                        size: 20, color: c.danger),
                                    const SizedBox(width: AyzrSpacing.sm),
                                    Expanded(
                                      child: Text(
                                        _errorText!,
                                        style: TextStyle(
                                            fontFamily: 'AYZR Sans',
                                            fontSize: AyzrType.bodySm,
                                            color: c.danger),
                                      ),
                                    ),
                                  ],
                                ),
                              )
                            : const SizedBox(width: double.infinity),
                      ),
                      const SizedBox(height: AyzrSpacing.lg),
                      PrimaryButton(
                        label: l.t(S.loginBtn),
                        busy: auth.busy,
                        onPressed: _submit,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Wrong-App: a trader account opened the analyst app. Logout only.
class AnalystWrongAppScreen extends StatelessWidget {
  const AnalystWrongAppScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final auth = context.watch<AnalystAuthController>();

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
                      color: c.dangerContainer,
                      border:
                          Border.all(color: c.danger.withValues(alpha: 0.6)),
                    ),
                    child: Icon(Icons.swap_horiz_rounded,
                        size: 44, color: c.danger),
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
                  l.t(S.wrongAppTraderMsg),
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
