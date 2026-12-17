import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import '../permissions/permissions.dart';

/// Persistent staff session storage.
///
/// Stores ONLY the server-issued token + a cached employee snapshot
/// (id/name/roles/permissions). Passwords and MFA secrets are NEVER stored.
/// The token expires server-side; the client additionally enforces the idle
/// timeout policy via [lastActivityAt].
class StaffSessionStore {
  static const String _tokenKey = 'ayzr.support.token';
  static const String _employeeKey = 'ayzr.support.employee';
  static const String _lastActivityKey = 'ayzr.support.lastActivity';

  String? _token;
  EmployeeAccount? _employee;
  int _lastActivityMs = 0;

  String? get token => _token;
  EmployeeAccount? get employee => _employee;
  bool get hasSession => _token != null && _token!.isNotEmpty && _employee != null;
  int get lastActivityMs => _lastActivityMs;

  Future<void> load() async {
    final sp = await SharedPreferences.getInstance();
    // ignore: avoid_print
    print('[store] keys=${sp.getKeys()}');
    _token = sp.getString(_tokenKey);
    _lastActivityMs = sp.getInt(_lastActivityKey) ?? 0;
    final raw = sp.getString(_employeeKey);
    if (raw != null) {
      try {
        _employee = EmployeeAccount.fromJson(
            jsonDecode(raw) as Map<String, dynamic>);
      } catch (_) {
        _employee = null;
      }
    }
  }

  Future<void> save(String token, EmployeeAccount employee) async {
    _token = token;
    _employee = employee;
    _lastActivityMs = DateTime.now().millisecondsSinceEpoch;
    final sp = await SharedPreferences.getInstance();
    await sp.setString(_tokenKey, token);
    await sp.setString(_employeeKey, jsonEncode({
      'id': employee.id,
      'name': employee.name,
      'email': employee.email,
      'displayNameAr': employee.displayNameAr,
      'roles': employee.roles.map((r) => r.name).toList(),
      'permissions': employee.permissions.map((p) => p.code).toList(),
    }));
    await sp.setInt(_lastActivityKey, _lastActivityMs);
  }

  Future<void> touchActivity() async {
    _lastActivityMs = DateTime.now().millisecondsSinceEpoch;
    final sp = await SharedPreferences.getInstance();
    await sp.setInt(_lastActivityKey, _lastActivityMs);
  }

  Future<void> clear() async {
    _token = null;
    _employee = null;
    _lastActivityMs = 0;
    final sp = await SharedPreferences.getInstance();
    await sp.remove(_tokenKey);
    await sp.remove(_employeeKey);
    await sp.remove(_lastActivityKey);
  }
}
