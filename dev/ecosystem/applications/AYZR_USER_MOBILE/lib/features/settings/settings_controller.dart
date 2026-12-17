import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../data/repositories/repositories.dart';

/// Settings state (U18): notification toggles + theme/language live in their
/// own controllers; this one keeps the boolean notification preferences in
/// sync with the backend (GET on open, PUT on each change; local value kept
/// on failure so the UI never flips back unexpectedly).
class SettingsController extends ChangeNotifier {
  SettingsController(this._settings);

  final SettingsRepository _settings;

  bool newRecAlerts = true;
  bool tpHitAlerts = true;
  bool beSecuredAlerts = true;
  bool analystUpdates = true;
  bool loaded = false;

  Future<void> load() async {
    try {
      final m = await _settings.load();
      newRecAlerts = m['new_rec'] ?? true;
      tpHitAlerts = m['tp_hit'] ?? true;
      beSecuredAlerts = m['be_secured'] ?? true;
      analystUpdates = m['analyst_updates'] ?? true;
    } on AppFailure {
      // Keep local defaults; documented in API mapping as optional backend.
    }
    loaded = true;
    notifyListeners();
  }

  Future<void> _persist(String key, bool value) async {
    try {
      await _settings.save(key, value);
    } on AppFailure {
      // Backend not reachable — keep UI state, retry next change.
    }
  }

  Future<void> setNewRec(bool v) async {
    newRecAlerts = v;
    notifyListeners();
    await _persist('new_rec', v);
  }

  Future<void> setTpHit(bool v) async {
    tpHitAlerts = v;
    notifyListeners();
    await _persist('tp_hit', v);
  }

  Future<void> setBeSecured(bool v) async {
    beSecuredAlerts = v;
    notifyListeners();
    await _persist('be_secured', v);
  }

  Future<void> setAnalystUpdates(bool v) async {
    analystUpdates = v;
    notifyListeners();
    await _persist('analyst_updates', v);
  }
}
