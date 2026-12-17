import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../app.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/repositories/support_repository.dart';

/// Staff login with enforced two-step verification (MFA).
///
/// Flow: email+password → [mfaRequired:true] → MFA code → session.
/// The password is sent once to the server and never stored anywhere.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  final _formKey = GlobalKey<FormState>();

  bool _busy = false;
  bool _obscure = true;
  String? _mfaTicket;
  String? _error; // localized error text

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _code.dispose();
    super.dispose();
  }

  void _fail(String? msg, {bool network = false}) {
    setState(() {
      _busy = false;
      _error = msg ??
          (network ? context.t(S.networkError) : context.t(S.invalidCredentials));
    });
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate() || _busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = context.read<SupportRepository>();
    final session = context.read<SessionController>();
    try {
      final mfaTicket =
          await repo.beginLogin(_email.text, _password.text);
      if (mfaTicket != null) {
        setState(() {
          _mfaTicket = mfaTicket;
          _busy = false;
        });
        return;
      }
      final r = await repo.completeLogin(_email.text, _password.text);
      await session.completeLogin(r.token, r.employee);
    } on ApiException catch (e) {
      _fail(e.isNetwork
          ? context.t(S.networkError)
          : e.status == 401 || e.status == 400
              ? null
              : context.t(S.serverError));
    } catch (_) {
      _fail(context.t(S.unknownError));
    }
  }

  Future<void> _verifyMfa() async {
    if (!V.mfaCode(_code.text) || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = context.read<SupportRepository>();
    final session = context.read<SessionController>();
    try {
      final r = await repo.verifyMfa(_mfaTicket!, _code.text);
      await session.completeLogin(r.token, r.employee);
    } on ApiException catch (e) {
      _fail(e.isNetwork
          ? context.t(S.networkError)
          : e.status == 401 || e.status == 400
              ? null
              : context.t(S.serverError));
    } catch (_) {
      _fail(context.t(S.unknownError));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;

    return Scaffold(
      backgroundColor: c.bgBase,
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AyzrSpacing.edge),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 430),
            child: Container(
              padding: const EdgeInsets.all(AyzrSpacing.xl),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.card),
                color: c.card,
                border: Border.all(color: c.border),
                boxShadow: [
                  BoxShadow(
                    color: c.primary.withValues(alpha: 0.14),
                    blurRadius: 40,
                    offset: const Offset(0, 16),
                  ),
                ],
              ),
              child: _mfaTicket == null
                  ? _loginForm(c, l)
                  : _mfaForm(c, l),
            ),
          ),
        ),
      ),
    );
  }

  Widget _brandHeader(AyzrColors c) => Column(
        children: [
          Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              gradient: c.primaryGradient,
              boxShadow: [
                BoxShadow(
                    color: c.primary.withValues(alpha: 0.45), blurRadius: 26),
              ],
            ),
            child: const Icon(Icons.support_agent_rounded,
                size: 38, color: Colors.white),
          ),
          const SizedBox(height: AyzrSpacing.md),
          Text('AYZR Support',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.screenTitle,
                  fontWeight: FontWeight.w800,
                  color: c.textPrimary)),
          const SizedBox(height: 4),
          Text(context.t(S.staffLogin),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  color: c.textMuted)),
        ],
      );

  Widget _loginForm(AyzrColors c, String Function(S) l) {
    return Form(
      key: _formKey,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _brandHeader(c),
          const SizedBox(height: AyzrSpacing.md),
          // One-tap full login (login + MFA) against the reference server —
          // local preview flavor only, never shown in production.
          if (AppConfig.flavor == 'local-reference')
            Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: InkWell(
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                onTap: _busy ? null : () async {
                  setState(() {
                    _busy = true;
                    _error = null;
                  });
                  final repo = context.read<SupportRepository>();
                  final session = context.read<SessionController>();
                  try {
                    // Reference env enforces MFA for every staff login:
                    // beginLogin → verifyMfa with the dev OTP (246810).
                    final ticket = await repo.beginLogin(
                        'operator@ayzr.com', 'Ayzr@2026');
                    final r = await repo.verifyMfa(ticket!, '246810');
                    await session.completeLogin(r.token, r.employee);
                  } catch (_) {
                    _fail(null);
                  }
                },
                child: Container(
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(AyzrRadii.button),
                    color: c.success.withValues(alpha: 0.16),
                    border: Border.all(color: c.success.withValues(alpha: 0.7)),
                  ),
                  child: Text('دخول فوري للمشغّل (بيئة المعاينة)',
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 0.5,
                          fontWeight: FontWeight.w800,
                          color: c.success)),
                ),
              ),
            ),
          const SizedBox(height: AyzrSpacing.xl),
          _field(
            controller: _email,
            icon: Icons.alternate_email_rounded,
            label: l(S.email),
            l: l,
            validator: (v) =>
                V.email(v ?? '') ? null : l(S.requiredField),
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: AyzrSpacing.md),
          _field(
            controller: _password,
            icon: Icons.lock_outline_rounded,
            label: l(S.password),
            l: l,
            obscure: _obscure,
            suffix: IconButton(
              icon: Icon(
                  _obscure
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  size: 18,
                  color: c.textMuted),
              onPressed: () => setState(() => _obscure = !_obscure),
            ),
            validator: (v) =>
                V.notEmpty(v) ? null : l(S.requiredField),
          ),
          if (_error != null) ...[
            const SizedBox(height: AyzrSpacing.md),
            Text(_error!,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    fontWeight: FontWeight.w600,
                    color: c.danger)),
          ],
          const SizedBox(height: AyzrSpacing.xl),
          _primaryButton(
            label: _busy ? l(S.loading) : l(S.signIn),
            enabled: !_busy,
            c: c,
            onTap: _submit,
          ),
          const SizedBox(height: AyzrSpacing.md),
          // Local reference-server only: one-tap demo accounts so the
          // preview can exercise the REAL login/MFA flow against the
          // reference backend. Never rendered in production flavor.
          if (AppConfig.flavor == 'local-reference') ...[
            const SizedBox(height: AyzrSpacing.md),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              alignment: WrapAlignment.center,
              children: [
                _demoChip(c, 'دخول تجريبي: موظف دعم',
                    'agent@ayzr.com'),
                _demoChip(c, 'مشغّل اشتراكات', 'operator@ayzr.com'),
                _demoChip(c, 'مدير', 'manager@ayzr.com'),
              ],
            ),
          ],
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.verified_user_outlined,
                  size: 13, color: c.success),
              const SizedBox(width: 5),
              Text(l(S.mfaEnforced),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption - 0.5,
                      color: c.textMuted)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _mfaForm(AyzrColors c, String Function(S) l) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _brandHeader(c),
        const SizedBox(height: AyzrSpacing.lg),
        Container(
          padding: const EdgeInsets.all(AyzrSpacing.md),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner),
            color: c.surfaceSecondary,
            border: Border.all(color: c.border),
          ),
          child: Column(
            children: [
              Icon(Icons.shield_moon_outlined,
                  size: 26, color: c.cyan),
              const SizedBox(height: AyzrSpacing.sm),
              Text(l(S.mfaTitle),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.cardTitle,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary)),
              const SizedBox(height: 4),
              Text(l(S.mfaHint),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: c.textMuted)),
            ],
          ),
        ),
        const SizedBox(height: AyzrSpacing.lg),
        Directionality(
          textDirection: TextDirection.ltr,
          child: TextField(
            controller: _code,
            autofocus: true,
            maxLength: 6,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            textAlign: TextAlign.center,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.priceBig,
                fontWeight: FontWeight.w800,
                letterSpacing: 10,
                color: c.textPrimary),
            decoration: InputDecoration(
              counterText: '',
              filled: true,
              fillColor: c.bgScreen,
              border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AyzrRadii.inner),
                  borderSide: BorderSide(color: c.border)),
              enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AyzrRadii.inner),
                  borderSide: BorderSide(color: c.border)),
              focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(AyzrRadii.inner),
                  borderSide: BorderSide(color: c.primary, width: 1.6)),
            ),
            onSubmitted: (_) => _verifyMfa(),
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: AyzrSpacing.md),
          Text(_error!,
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  fontWeight: FontWeight.w600,
                  color: c.danger)),
        ],
        const SizedBox(height: AyzrSpacing.lg),
        _primaryButton(
          label: _busy ? l(S.loading) : l(S.verify),
          enabled: !_busy,
          c: c,
          onTap: _verifyMfa,
        ),
          if (AppConfig.flavor == 'local-reference')
            TextButton.icon(
              onPressed: _busy ? null : () {
                _code.text = '246810';
                _verifyMfa();
              },
              icon: Icon(Icons.bolt_rounded, size: 15, color: c.cyan),
              label: Text('رمز بيئة المعاينة (246810)',
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      color: c.cyan)),
            ),
          TextButton(
          onPressed: () => setState(() {
            _mfaTicket = null;
            _error = null;
            _code.clear();
          }),
          child: Text(l(S.cancel),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  color: c.textMuted)),
        ),
      ],
    );
  }

  Widget _demoChip(AyzrColors c, String label, String email) => ActionChip(
        label: Text(label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: FontWeight.w700,
                color: c.cyan)),
        backgroundColor: c.surfaceSecondary,
        side: BorderSide(color: c.primary.withValues(alpha: 0.5)),
        onPressed: _busy ? null : () {
          _email.text = email;
          _password.text = 'Ayzr@2026';
          _submit();
        },
      );

  Widget _field({
    required TextEditingController controller,
    required IconData icon,
    required String label,
    required String Function(S) l,
    bool obscure = false,
    Widget? suffix,
    TextInputType? keyboardType,
    String? Function(String?)? validator,
  }) {
    final c = context.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: FontWeight.w600,
                color: c.textSecondary)),
        const SizedBox(height: 6),
        TextFormField(
          controller: controller,
          obscureText: obscure,
          keyboardType: keyboardType,
          validator: validator,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.body,
              color: c.textPrimary),
          decoration: InputDecoration(
            prefixIcon: Icon(icon, size: 18, color: c.textMuted),
            suffixIcon: suffix,
            filled: true,
            fillColor: c.bgScreen,
            border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.border)),
            enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.border)),
            focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.primary, width: 1.5)),
          ),
        ),
      ],
    );
  }

  Widget _primaryButton({
    required String label,
    required bool enabled,
    required AyzrColors c,
    required VoidCallback onTap,
  }) =>
      Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(AyzrRadii.button),
        child: InkWell(
          onTap: enabled ? onTap : null,
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          child: Container(
            height: 48,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              gradient: c.primaryGradient,
              boxShadow: enabled
                  ? [
                      BoxShadow(
                          color: c.primary.withValues(alpha: 0.45),
                          blurRadius: 16),
                    ]
                  : null,
            ),
            child: Text(label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    fontWeight: FontWeight.w800,
                    color: Colors.white)),
          ),
        ),
      );
}
