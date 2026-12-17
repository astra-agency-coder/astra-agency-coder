import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/validators.dart';
import '../../core/widgets/common_widgets.dart';
import 'auth_controller.dart';
import 'login_screen.dart' show GoogleButton, OrDivider;

/// Register (G03): same system as login + full name field.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;
  String? _errorText;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  String? _tr(S? key) =>
      key == null ? null : context.read<LocalizationController>().t(key);

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _errorText = null);
    final auth = context.read<AuthController>();
    final l = context.read<LocalizationController>();
    try {
      await auth.register(_name.text.trim(), _email.text.trim(), _password.text);
      if (!mounted) return;
      AppSnackbars.success(context, l.t(S.registerSuccess));
      Navigator.of(context, rootNavigator: true).pushReplacementNamed('/shell');
    } on AuthFailure {
      setState(() => _errorText = l.t(S.errorGeneric));
    } on AppFailure {
      setState(() => _errorText = l.t(S.networkError));
    }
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
                            height: 64),
                      ),
                      const SizedBox(height: AyzrSpacing.xl),
                      Text(
                        l.t(S.createAccount),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.screenTitle,
                            fontWeight: FontWeight.w800,
                            color: c.textPrimary),
                      ),
                      const SizedBox(height: AyzrSpacing.sm),
                      Text(
                        l.t(S.registerSubtitle),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            color: c.textSecondary),
                      ),
                      const SizedBox(height: AyzrSpacing.xxl),
                      GoogleButton(
                          onTap: () {}, label: l.t(S.googleSignIn)),
                      const SizedBox(height: AyzrSpacing.lg),
                      OrDivider(colors: c, label: l.t(S.orDivider)),
                      const SizedBox(height: AyzrSpacing.lg),
                      TextFormField(
                        controller: _name,
                        textInputAction: TextInputAction.next,
                        style: TextStyle(color: c.textPrimary),
                        decoration: InputDecoration(
                          labelText: l.t(S.fullName),
                          prefixIcon: Icon(Icons.person_outline_rounded,
                              size: 20, color: c.textMuted),
                        ),
                        validator: (v) => _tr(Validators.notEmpty(v)),
                      ),
                      const SizedBox(height: AyzrSpacing.md),
                      TextFormField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        textInputAction: TextInputAction.next,
                        style: TextStyle(color: c.textPrimary),
                        decoration: InputDecoration(
                          labelText: l.t(S.email),
                          prefixIcon: Icon(Icons.alternate_email_rounded,
                              size: 20, color: c.textMuted),
                        ),
                        validator: (v) => _tr(Validators.email(v)),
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
                        validator: (v) => _tr(Validators.password(v)),
                      ),
                      if (_errorText != null)
                        Padding(
                          padding: const EdgeInsets.only(top: AyzrSpacing.md),
                          child: Text(
                            _errorText!,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                color: c.danger),
                          ),
                        ),
                      const SizedBox(height: AyzrSpacing.lg),
                      PrimaryButton(
                        label: l.t(S.registerBtn),
                        busy: auth.busy,
                        onPressed: _submit,
                      ),
                      const SizedBox(height: AyzrSpacing.lg),
                      TextButton(
                        onPressed: () => Navigator.of(context,
                                rootNavigator: true)
                            .pushReplacementNamed('/login'),
                        child: Text(
                          l.t(S.haveAccountLogin),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.bodySm,
                              fontWeight: FontWeight.w600,
                              color: c.cyan),
                        ),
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
