import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app_strings.dart';

/// Analyst app localization: Arabic (RTL) default + English (LTR), persisted.
class LocalizationController extends ChangeNotifier {
  static const String _prefKey = 'ayzr.analyst.locale';

  Locale _locale = const Locale('ar');

  Locale get locale => _locale;
  bool get isRtl => _locale.languageCode != 'en';
  TextDirection get textDirection =>
      isRtl ? TextDirection.rtl : TextDirection.ltr;

  String t(S key) => tr(key, _locale);

  Future<void> load() async {
    final sp = await SharedPreferences.getInstance();
    if (sp.getString(_prefKey) == 'en') {
      _locale = const Locale('en');
    }
    notifyListeners();
  }

  Future<void> setLocale(Locale l) async {
    if (l.languageCode == _locale.languageCode) return;
    _locale = Locale(l.languageCode);
    notifyListeners();
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_prefKey, l.languageCode);
  }
}
