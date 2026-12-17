import 'package:dio/dio.dart';

import '../config/app_config.dart';

/// Thin Dio wrapper for the staff API.
///
/// - Bearer token from [tokenProvider] (never persisted inside this class).
/// - Adds `Idempotency-Key` for POST/PUT via [postIdempotent] so sensitive
///   operations (activate/suspend/reply) are safe to retry.
/// - Normalizes errors into [ApiException] with HTTP status + server message.
class ApiClient {
  ApiClient({String? baseUrl, String? Function()? tokenProvider})
      : _tokenProvider = tokenProvider {
    _dio = Dio(BaseOptions(
      baseUrl: baseUrl ?? AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 12),
      receiveTimeout: const Duration(seconds: 20),
      headers: {'Accept': 'application/json'},
    ));
  }

  final String? Function()? _tokenProvider;
  late final Dio _dio;

  /// Injectable for tests / reference-server token rejection handling.
  void Function(DioException e)? onUnauthorized;

  Dio get raw => _dio;

  Options _opts({bool auth = true}) {
    final token = _tokenProvider?.call();
    return Options(headers: {
      if (auth && token != null && token.isNotEmpty)
        'Authorization': 'Bearer $token',
    });
  }

  /// Stable idempotency key per logical operation (caller generates once).
  static String newIdempotencyKey() =>
      'idem-${DateTime.now().microsecondsSinceEpoch}'
      '-${DateTime.now().hashCode.abs()}';

  Future<dynamic> get(String path,
      {Map<String, dynamic>? query, bool auth = true}) async {
    try {
      final r = await _dio.get(path,
          queryParameters: query, options: _opts(auth: auth));
      return r.data;
    } on DioException catch (e) {
      _handle(e);
      throw _toApiException(e);
    }
  }

  Future<dynamic> post(String path, {Object? body, bool auth = true}) async {
    try {
      final r = await _dio
          .post(path, data: body, options: _opts(auth: auth));
      return r.data;
    } on DioException catch (e) {
      _handle(e);
      throw _toApiException(e);
    }
  }

  /// POST with an Idempotency-Key header — use for every state-changing
  /// operation (subscriptions, replies, exports).
  Future<dynamic> postIdempotent(String path,
      {required String idempotencyKey, Object? body}) async {
    try {
      final opt = _opts().copyWith(headers: {
        ...?_opts().headers?.cast<String, String>(),
        'Idempotency-Key': idempotencyKey,
      });
      final r = await _dio.post(path, data: body, options: opt);
      return r.data;
    } on DioException catch (e) {
      _handle(e);
      throw _toApiException(e);
    }
  }

  void _handle(DioException e) {
    if (e.response?.statusCode == 401) onUnauthorized?.call(e);
  }

  ApiException _toApiException(DioException e) {
    final status = e.response?.statusCode;
    String? msg;
    final data = e.response?.data;
    if (data is Map) {
      msg = (data['message'] ?? data['error'])?.toString();
    }
    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout ||
        e.type == DioExceptionType.sendTimeout) {
      return ApiException(status: null, message: 'timeout', cause: e);
    }
    if (e.type == DioExceptionType.connectionError) {
      return ApiException(status: null, message: 'network', cause: e);
    }
    return ApiException(status: status, message: msg, cause: e);
  }
}

class ApiException implements Exception {
  ApiException({this.status, this.message, this.cause});

  final int? status;
  final String? message;
  final Object? cause;

  bool get isNetwork => status == null;
  bool get isForbidden => status == 403;
  bool get isUnauthorized => status == 401;
  bool get isConflict => status == 409; // duplicate idempotent op
}
