import '../l10n/app_strings.dart';

/// Form validators — return string keys as [S] enum values.
abstract final class Validators {
  static final RegExp _email = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  static S? email(String? v) {
    final value = v?.trim() ?? '';
    if (value.isEmpty) return S.fieldRequired;
    if (!_email.hasMatch(value)) return S.invalidEmail;
    return null;
  }

  static S? password(String? v, {int min = 6}) {
    final value = v ?? '';
    if (value.isEmpty) return S.fieldRequired;
    if (value.length < min) return S.passwordTooShort;
    return null;
  }

  static S? notEmpty(String? v) =>
      (v == null || v.trim().isEmpty) ? S.fieldRequired : null;
}
