import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../config.dart';

const _kAccessToken = 'ayzr_access_token';
const _kRefreshToken = 'ayzr_refresh_token';

/// Token store backed by flutter_secure_storage (encrypted on device).
class TokenStore {
  final FlutterSecureStorage _storage = const FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );

  Future<String?> get access => _storage.read(key: _kAccessToken);
  Future<String?> get refresh => _storage.read(key: _kRefreshToken);

  Future<void> save({String? accessToken, String? refreshToken}) async {
    if (accessToken != null) {
      await _storage.write(key: _kAccessToken, value: accessToken);
    }
    if (refreshToken != null) {
      await _storage.write(key: _kRefreshToken, value: refreshToken);
    }
  }

  Future<void> clear() async {
    await _storage.delete(key: _kAccessToken);
    await _storage.delete(key: _kRefreshToken);
  }
}

/// AYZR API client — Dio with JWT injection + transparent token refresh.
class ApiClient {
  ApiClient._internal() {
    _dio = Dio(
      BaseOptions(
        baseUrl: '${AppConfig.apiBaseUrl}/api',
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 20),
        headers: {'Accept': 'application/json'},
        validateStatus: (code) => code != null && code >= 200 && code < 300,
      ),
    );

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _tokens.access;
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final status = error.response?.statusCode;
          if (status == 401) {
            final refreshed = await _tryRefresh();
            if (refreshed) {
              final retry = await _retry(error.requestOptions);
              return handler.resolve(retry);
            }
          }
          handler.next(error);
        },
      ),
    );
  }

  static final ApiClient instance = ApiClient._internal();

  late final Dio _dio;
  final TokenStore _tokens = TokenStore();
  static const _kRefresh = 'auth/refresh';

  Dio get dio => _dio;
  TokenStore get tokens => _tokens;

  Future<bool> _tryRefresh() async {
    final refresh = await _tokens.refresh;
    if (refresh == null || refresh.isEmpty) return false;
    try {
      final res = await Dio(BaseOptions(baseUrl: '${AppConfig.apiBaseUrl}/api'))
          .post(_kRefresh, data: {'refreshToken': refresh});
      final access = res.data['accessToken'] as String?;
      final newRefresh = res.data['refreshToken'] as String?;
      if (access == null) return false;
      await _tokens.save(accessToken: access, refreshToken: newRefresh);
      return true;
    } on DioException {
      await _tokens.clear();
      return false;
    }
  }

  Future<Response<dynamic>> _retry(RequestOptions options) async {
    final token = await _tokens.access;
    options.headers['Authorization'] = 'Bearer $token';
    return _dio.fetch(options);
  }

  void Function(String message)? onForcedLogout;

  Future<Map<String, dynamic>> login(String email, String password) async {
    final res = await _dio.post('/auth/login', data: {'email': email, 'password': password});
    final data = Map<String, dynamic>.from(res.data as Map);
    await _tokens.save(
      accessToken: data['accessToken'] as String?,
      refreshToken: data['refreshToken'] as String?,
    );
    return data;
  }

  Future<Map<String, dynamic>> register(String fullName, String email, String password) async {
    final res = await _dio.post('/auth/register', data: {
      'fullName': fullName,
      'email': email,
      'password': password,
    });
    final data = Map<String, dynamic>.from(res.data as Map);
    await _tokens.save(
      accessToken: data['accessToken'] as String?,
      refreshToken: data['refreshToken'] as String?,
    );
    return data;
  }

  Future<Map<String, dynamic>?> googleSignIn(String idToken) async {
    final res = await _dio.post('/auth/google', data: {'idToken': idToken});
    final data = Map<String, dynamic>.from(res.data as Map);
    await _tokens.save(
      accessToken: data['accessToken'] as String?,
      refreshToken: data['refreshToken'] as String?,
    );
    return data;
  }

  Future<Map<String, dynamic>?> me() async {
    try {
      final res = await _dio.get('/auth/me');
      return Map<String, dynamic>.from(res.data as Map);
    } on DioException {
      return null;
    }
  }

  Future<void> logout() async {
    await _tokens.clear();
  }

  /// Extracts a human-readable bilingual-ish error message from a Dio error.
  static String messageOf(DioException error, String fallback) {
    final data = error.response?.data;
    if (data is Map && data['message'] is String) {
      return data['message'] as String;
    }
    return fallback;
  }
}
