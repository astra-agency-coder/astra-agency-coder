import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app_theme.dart';

/// Controls app-wide theme mode. Persists the user's choice and restores it
/// on every start (brief: تبديل فوري، حفظ، استعادة، بدون وميض).
class ThemeController extends ChangeNotifier {
  static const String _prefKey = 'ayzr.theme.mode';

  ThemeMode _mode = ThemeMode.dark;

  ThemeMode get mode => _mode;

  Future<void> load() async {
    final sp = await SharedPreferences.getInstance();
    final raw = sp.getString(_prefKey);
    if (raw == 'light') _mode = ThemeMode.light;
    notifyListeners();
  }

  Future<void> setMode(ThemeMode m) async {
    if (m == _mode) return;
    _mode = m;
    notifyListeners();
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_prefKey, m == ThemeMode.light ? 'light' : 'dark');
  }

  /// Immediate toggle used by the settings screen.
  Future<void> toggleDarkLight() =>
      setMode(_mode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark);

  /// Resolved brightness (falls back to dark — the approved identity default).
  ThemeData themeData(BuildContext context) =>
      _mode == ThemeMode.light ? AppTheme.light() : AppTheme.dark();
}
