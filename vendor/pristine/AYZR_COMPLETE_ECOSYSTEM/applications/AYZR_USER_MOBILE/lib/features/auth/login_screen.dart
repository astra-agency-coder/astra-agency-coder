import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/validators.dart';
import '../../core/widgets/common_widgets.dart';
import 'auth_controller.dart';

/// Login (G02): welcome header, Google button, divider, email/password with
/// error box, submit button, register link, subscription/payment note.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;
  String? _errorText;

  String? _trKey(S? key) => key == null
      ? null
      : context.read<LocalizationController>().t(key);

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _errorText = null);
    final auth = context.read<AuthController>();
    final l = context.read<LocalizationController>();
    try {
      await auth.login(_email.text.trim(), _password.text);
      if (!mounted) return;
      AppSnackbars.success(context, l.t(S.loginSuccess));
      Navigator.of(context, rootNavigator: true).pushReplacementNamed('/shell');
    } on AuthFailure {
      setState(() => _errorText = l.t(S.invalidCredentials));
    } on AppFailure catch (f) {
      setState(() => _errorText = f is NetworkFailure
          ? context.read<LocalizationController>().t(S.networkError)
          : context.read<LocalizationController>().t(S.errorGeneric));
    }
  }

  void _google() {
    // Owned by the existing backend OAuth flow; opens in-app browser view.
    final url = '${AppConfig.apiBaseUrl}${Endpoints.googleAuth}';
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(url, textDirection: TextDirection.ltr)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final auth = context.watch<AuthController>();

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
                          'assets/brand/AYZR_Logo_Symbol_Only.png',
                          height: 72,
                          filterQuality: FilterQuality.medium,
                        ),
                      ),
                      const SizedBox(height: AyzrSpacing.xl),
                      Text(
                        l.t(S.welcomeBack),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.screenTitle,
                            fontWeight: FontWeight.w800,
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
                      // Google button
                      GoogleButton(onTap: _google, label: l.t(S.googleSignIn)),
                      const SizedBox(height: AyzrSpacing.lg),
                      OrDivider(colors: c, label: l.t(S.orDivider)),
                      const SizedBox(height: AyzrSpacing.lg),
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
                                margin: const EdgeInsets.only(
                                    top: AyzrSpacing.md),
                                padding: const EdgeInsets.all(AyzrSpacing.md),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(
                                      AyzrRadii.inner),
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
                      const SizedBox(height: AyzrSpacing.md),
                      // Guest Free Access (أمر التنفيذ قسم 6): دخول فوري دون بيانات تسجيل
                      OutlinedButton(
                        onPressed: auth.busy ? null : () async {
                          final loc2 = context.read<LocalizationController>();
                          final ok2 = await context.read<AuthController>().loginGuest(loc2.locale.languageCode);
                          if (!mounted) return;
                          if (ok2) {
                            Navigator.of(context).pushNamedAndRemoveUntil('/shell', (_) => false);
                          } else {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text(l.t(S.networkError))));
                          }
                        },
                        style: OutlinedButton.styleFrom(
                          side: BorderSide(color: Theme.of(context).colorScheme.primary),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        child: Text(l.t(S.guestContinue)),
                      ),
                      const SizedBox(height: AyzrSpacing.lg),
                      TextButton(
                        onPressed: () => Navigator.of(context,
                                rootNavigator: true)
                            .pushReplacementNamed('/register'),
                        child: Text(
                          l.t(S.noAccountRegister),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.bodySm,
                              fontWeight: FontWeight.w600,
                              color: c.cyan),
                        ),
                      ),
                      const SizedBox(height: AyzrSpacing.lg),
                      Text(
                        l.t(S.subscriptionPaymentNote),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textMuted),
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

class GoogleButton extends StatelessWidget {
  const GoogleButton({super.key, required this.onTap, required this.label});

  final VoidCallback onTap;
  final String label;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Material(
      color: c.cardElevated,
      borderRadius: BorderRadius.circular(AyzrRadii.button),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AyzrRadii.button),
        child: Container(
          height: 52,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.button),
            border: Border.all(color: c.border),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              // Multi-color G mark, drawn (no extra asset dependency).
              SizedBox(
                width: 20,
                height: 20,
                child: CustomPaint(painter: _GoogleMark()),
              ),
              const SizedBox(width: 10),
              Text(
                label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    fontWeight: FontWeight.w600,
                    color: c.textPrimary),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _GoogleMark extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final s = size.shortestSide;
    final paint = Paint()..style = PaintingStyle.stroke;
    final rect = Rect.fromCircle(
        center: Offset(s / 2, s / 2), radius: s * 0.36);
    paint.strokeWidth = s * 0.16;
    canvas.drawArc(rect, 3.5, 2.4, false,
        paint..color = const Color(0xFF4285F4));
    canvas.drawArc(rect, 5.6, 0.9, false,
        paint..color = const Color(0xFF34A853));
    canvas.drawArc(rect, 0.6, 1.4, false,
        paint..color = const Color(0xFFFBBC05));
    canvas.drawArc(rect, 2.0, 0.6, false,
        paint..color = const Color(0xFFEA4335));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class OrDivider extends StatelessWidget {
  const OrDivider({super.key, required this.colors, required this.label});

  final AyzrColors colors;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(child: Divider(color: colors.border)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: AyzrSpacing.md),
          child: Text(
            label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                color: colors.textMuted),
          ),
        ),
        Expanded(child: Divider(color: colors.border)),
      ],
    );
  }
}
