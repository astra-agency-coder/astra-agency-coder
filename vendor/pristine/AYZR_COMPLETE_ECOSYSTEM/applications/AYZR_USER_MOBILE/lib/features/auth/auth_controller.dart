import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../core/network/socket_service.dart';
import '../../data/models/user_model.dart';
import '../../data/repositories/repositories.dart';

/// Session lifecycle: splash restore, login/register/logout, Wrong-App
/// routing. Owns the [SessionStore] and pushes the token into [SocketService]
/// and [ApiClient].
class AuthController extends ChangeNotifier {
  AuthController(this._auth, this._api, this._socket);

  final AuthRepository _auth;
  final ApiClient _api;
  final SocketService _socket;

  /// مخزن الجلسة (يوفره app.dart لربط توكن الدفع والـsocket).
  SessionStore get store => _auth.store;

  UserModel? user;
  bool restoring = true;
  bool busy = false;

  /// True when a signed-in analyst account opened this trader app → the shell
  /// must show the Wrong-App screen with the analyst message.
  bool get isWrongApp =>
      user != null && user!.role == AccountRole.analyst;

  Future<void> restoreSession() async {
    restoring = true;
    notifyListeners();
    await _auth.store.load();
    _wireToken();
    user = await _auth.restoreSession();
    restoring = false;
    notifyListeners();
    if (user != null && !isWrongApp) _socket.connect();
  }

  Future<bool> login(String email, String password) async {
    busy = true;
    notifyListeners();
    try {
      user = await _auth.login(email, password);
      _wireToken();
      _socket.connect();
      return true;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  /// Guest Free Access (أمر التنفيذ قسم 6): جلسة ضيف فورية — Free دون بيانات تسجيل.
  Future<bool> loginGuest(String language) async {
    busy = true;
    notifyListeners();
    try {
      user = await _auth.loginGuest(language);
      _wireToken();
      _socket.connect();
      return true;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  /// ترقية الضيف بربط حساب AYZR — نقل البيانات المسموح بها دون فقدان.
  Future<bool> linkGuest({required String mode, required String username, required String password, String? name, String? email}) async {
    busy = true;
    notifyListeners();
    try {
      user = await _auth.linkGuest(mode: mode, username: username, password: password, name: name, email: email);
      return true;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<bool> register(String name, String email, String password) async {
    busy = true;
    notifyListeners();
    try {
      user = await _auth.register(name, email, password);
      _wireToken();
      _socket.connect();
      return true;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _socket.disconnect();
    await _auth.logout();
    user = null;
    notifyListeners();
  }

  void _wireToken() {
    final token = _auth.store.token;
    _api.tokenProvider = () => token;
    _socket.updateToken(token);
  }

  AppFailure? lastFailure(AppFailure f) => f;
}
