import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/api/api_client.dart';
import '../core/l10n/app_localizations.dart';
import '../models/models.dart';

/// Shared app-wide settings (language + theme), persisted locally.
class SettingsState {
  SettingsState({this.localeCode = 'ar', this.themeMode = 'dark'});

  final String localeCode; // ar | en
  final String themeMode; // dark | light

  SettingsState copyWith({String? localeCode, String? themeMode}) => SettingsState(
        localeCode: localeCode ?? this.localeCode,
        themeMode: themeMode ?? this.themeMode,
      );
}

class SettingsNotifier extends StateNotifier<SettingsState> {
  SettingsNotifier() : super(SettingsState()) {
    _restore();
  }

  Future<void> _restore() async {
    final prefs = await SharedPreferences.getInstance();
    state = SettingsState(
      localeCode: prefs.getString('ayzr_lang') ?? 'ar',
      themeMode: prefs.getString('ayzr_theme') ?? 'dark',
    );
  }

  Future<void> setLocale(String code) async {
    state = state.copyWith(localeCode: code);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ayzr_lang', code);
    try {
      await ApiClient.instance.dio.patch('/users/me', data: {'preferredLang': code});
    } on DioException {
      // offline-tolerant: local preference is the source of truth
    }
  }

  Future<void> setTheme(String mode) async {
    state = state.copyWith(themeMode: mode);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ayzr_theme', mode);
    try {
      await ApiClient.instance.dio.patch('/users/me', data: {'themeMode': mode});
    } on DioException {
      // offline-tolerant: local preference is the source of truth
    }
  }
}

final settingsProvider = StateNotifierProvider<SettingsNotifier, SettingsState>(
  (ref) => SettingsNotifier(),
);

/// Authentication session.
class AuthState {
  AuthState({this.user, this.prefs, this.initialized = false, this.busy = false, this.error});

  final AyzrUser? user;
  final NotificationPrefs? prefs;
  final bool initialized;
  final bool busy;
  final String? error;

  bool get isAuthenticated => user != null;

  AuthState copyWith({
    AyzrUser? user,
    NotificationPrefs? prefs,
    bool? initialized,
    bool? busy,
    String? error,
    bool clearError = false,
  }) =>
      AuthState(
        user: user ?? this.user,
        prefs: prefs ?? this.prefs,
        initialized: initialized ?? this.initialized,
        busy: busy ?? this.busy,
        error: clearError ? null : (error ?? this.error),
      );
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier() : super(AuthState()) {
    _bootstrap();
  }

  final ApiClient _api = ApiClient.instance;

  Future<void> _bootstrap() async {
    final me = await _api.me();
    if (me == null) {
      state = state.copyWith(initialized: true, user: null, prefs: null);
      return;
    }
    final user = AyzrUser.fromMap(Map<String, dynamic>.from(me['user'] as Map));
    final prefs = NotificationPrefs.fromMap(me['notificationPreferences'] == null
            ? null
            : Map<String, dynamic>.from(me['notificationPreferences'] as Map));
    state = state.copyWith(user: user, prefs: prefs, initialized: true, error: null);
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(busy: true, clearError: true);
    try {
      final data = await _api.login(email, password);
      final user = AyzrUser.fromMap(Map<String, dynamic>.from(data['user'] as Map));
      state = state.copyWith(user: user, busy: false);
      await registerDeviceToken();
      return true;
    } on DioException catch (e) {
      state = state.copyWith(
        busy: false,
        error: ApiClient.messageOf(e, 'فشل تسجيل الدخول — تحقق من البيانات'),
      );
      return false;
    }
  }

  Future<bool> register(String fullName, String email, String password) async {
    state = state.copyWith(busy: true, clearError: true);
    try {
      final data = await _api.register(fullName, email, password);
      final user = AyzrUser.fromMap(Map<String, dynamic>.from(data['user'] as Map));
      state = state.copyWith(user: user, busy: false);
      await registerDeviceToken();
      return true;
    } on DioException catch (e) {
      state = state.copyWith(
        busy: false,
        error: ApiClient.messageOf(e, 'فشل إنشاء الحساب — تحقق من البيانات'),
      );
      return false;
    }
  }

  Future<bool> googleSignIn(String idToken) async {
    state = state.copyWith(busy: true, clearError: true);
    try {
      final data = await _api.googleSignIn(idToken);
      if (data == null) return false;
      final user = AyzrUser.fromMap(Map<String, dynamic>.from(data['user'] as Map));
      state = state.copyWith(user: user, busy: false);
      await registerDeviceToken();
      return true;
    } on DioException catch (e) {
      state = state.copyWith(
        busy: false,
        error: ApiClient.messageOf(e, 'فشل تسجيل الدخول عبر Google'),
      );
      return false;
    }
  }

  Future<void> refreshProfile() async {
    final me = await _api.me();
    if (me == null) return;
    final user = AyzrUser.fromMap(Map<String, dynamic>.from(me['user'] as Map));
    final prefs = NotificationPrefs.fromMap(me['notificationPreferences'] == null
            ? null
            : Map<String, dynamic>.from(me['notificationPreferences'] as Map));
    state = state.copyWith(user: user, prefs: prefs);
  }

  Future<void> updateNotificationPref(NotificationPrefs prefs) async {
    state = state.copyWith(prefs: prefs);
    try {
      await _api.dio.patch('/users/me/notification-preferences', data: prefs.toMap());
    } on DioException {
      // optimistic update kept locally
    }
  }

  Future<void> updateName(String fullName) async {
    try {
      await _api.dio.patch('/users/me', data: {'fullName': fullName});
      await refreshProfile();
    } on DioException {
      // ignore
    }
  }

  Future<void> logout() async {
    await _api.logout();
    state = AuthState(initialized: true);
  }

  Future<void> registerDeviceToken() async {
    try {
      final token = await secureFcmTokenProvider;
      if (token != null && token.isNotEmpty) {
        await _api.dio.post('/users/me/fcm-token', data: {'fcmToken': token});
      }
    } on DioException {
      // FCM may be unavailable on desktop/emulator without Google services.
    }
  }
}

/// Bridge filled by the FCM bootstrap (main.dart) once a token is obtained.
String? secureFcmTokenProvider;

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) => AuthNotifier());
