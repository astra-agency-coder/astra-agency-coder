import 'package:dio/dio.dart';

import '../config/app_config.dart';

/// Unified API failure model — every repository maps errors to this, and the
/// UI maps it to localized messages. No raw exceptions cross layers.
sealed class AppFailure {
  const AppFailure([this.detail]);

  final String? detail;

  String get debugLabel {
    final d = detail == null ? '' : ' ($detail)';
    return switch (this) {
      NetworkFailure() => 'NetworkFailure$d',
      AuthFailure() => 'AuthFailure$d',
      ServerFailure() => 'ServerFailure$d',
      NotFoundFailure() => 'NotFoundFailure$d',
      UnknownFailure() => 'UnknownFailure$d',
    };
  }
}

/// Timeout / connection / socket-level problems.
class NetworkFailure extends AppFailure {
  const NetworkFailure([super.detail]);
}

/// 401/403 — session expired, wrong app, forbidden tier.
class AuthFailure extends AppFailure {
  const AuthFailure([super.detail]);
}

/// 5xx responses.
class ServerFailure extends AppFailure {
  const ServerFailure([super.detail]);
}

/// 404 / missing resource.
class NotFoundFailure extends AppFailure {
  const NotFoundFailure([super.detail]);
}

class UnknownFailure extends AppFailure {
  const UnknownFailure([super.detail]);
}

/// Thin wrapper over Dio providing:
/// - base URL + timeouts
/// - Bearer auth header from the current token provider
/// - mapping of every error into [AppFailure]
class ApiClient {
  ApiClient({String? baseUrl, String? Function()? tokenProvider})
      : _dio = Dio(BaseOptions(
          baseUrl: baseUrl ?? AppConfig.apiBaseUrl,
          connectTimeout: const Duration(seconds: 12),
          receiveTimeout: const Duration(seconds: 20),
          sendTimeout: const Duration(seconds: 20),
          headers: {'Accept': 'application/json'},
          // Repositories validate payloads themselves; no silent throwing.
          validateStatus: (code) => code != null && code < 500,
        )) {
    _tokenProvider = tokenProvider;
  }

  final Dio _dio;
  String? Function()? _tokenProvider;

  /// Allows the auth service to plug the session token after login.
  set tokenProvider(String? Function()? provider) => _tokenProvider = provider;

  Options _options() {
    final token = _tokenProvider?.call();
    return Options(headers: {
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    });
  }

  Future<Response<T>> get<T>(String path, {Map<String, dynamic>? query}) =>
      _run(() => _dio.get<T>(path, queryParameters: query, options: _options()));

  Future<Response<T>> post<T>(String path, {Object? body}) =>
      _run(() => _dio.post<T>(path, data: body, options: _options()));

  Future<Response<T>> put<T>(String path, {Object? body}) =>
      _run(() => _dio.put<T>(path, data: body, options: _options()));

  Future<Response<T>> patch<T>(String path, {Object? body}) =>
      _run(() => _dio.patch<T>(path, data: body, options: _options()));

  Future<Response<T>> delete<T>(String path) =>
      _run(() => _dio.delete<T>(path, options: _options()));

  Future<Response<T>> _run<T>(Future<Response<T>> Function() call) async {
    try {
      return await call();
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  AppFailure _map(DioException e) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.connectionError:
        return NetworkFailure(e.message);
      case DioExceptionType.badResponse:
        final code = e.response?.statusCode ?? 0;
        final detail = 'HTTP $code';
        if (code == 401 || code == 403) return AuthFailure(detail);
        if (code == 404) return NotFoundFailure(detail);
        return ServerFailure(detail);
      case DioExceptionType.cancel:
        return UnknownFailure('cancelled');
      case DioExceptionType.badCertificate:
      case DioExceptionType.unknown:
      case DioExceptionType.transformTimeout:
        return NetworkFailure(e.message);
    }
  }
}
