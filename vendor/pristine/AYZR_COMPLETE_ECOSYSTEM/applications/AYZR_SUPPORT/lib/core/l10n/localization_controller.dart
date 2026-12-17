import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app_strings.dart';

/// Localization controller — Arabic (RTL) is the primary language and the
/// default. English is included to keep the structure expansion-ready.
class LocalizationController extends ChangeNotifier {
  LocalizationController._();

  static final LocalizationController instance = LocalizationController._();

  Locale _locale = const Locale('ar');

  Locale get locale => _locale;
  bool get isRtl => _locale.languageCode == 'ar';
  String get code => _locale.languageCode;

  Future<void> load() async {
    // Language choice is persisted through the settings controller; default
    // is Arabic per the approved spec.
    notifyListeners();
  }

  void setLocale(Locale locale) {
    if (locale.languageCode != 'ar' && locale.languageCode != 'en') return;
    _locale = locale;
    notifyListeners();
  }

  String t(S key) =>
      (_locale.languageCode == 'en' ? en : ar)[key] ?? ar[key] ?? '';
}

extension L10nX on BuildContext {
  LocalizationController get l10n =>
      Provider.of<LocalizationController>(this, listen: false);
  String t(S key) => l10n.t(key);
}
