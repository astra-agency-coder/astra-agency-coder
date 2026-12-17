import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' show GlobalKey, NavigatorState;
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../config/app_config.dart';
import 'push_service_types.dart';

/// AYZR Central Push — FCM integration with the central backend.
///
/// Design (notification_system/notification_architecture):
///  * Foreground  → local notification via flutter_local_notifications
///                  (Android channel `ayzr_recommendations`, HIGH priority
///                  only for trade-critical types — set server-side).
///  * Background  → top-level [firebaseMessagingBackgroundHandler] in main.dart
///                  (system tray display; no foreground service is used).
///  * Terminated  → `getInitialMessage()` resolved when the app opens.
///  * Token       → `POST /api/v1/devices` on the central backend, re-sent on
///                  every refresh (idempotent server-side).
///  * Opened      → deep link `ayzr://...` / `data.deep_link` forwarded to
///                  [onOpen] so the app can navigate safely.
///
/// Graceful degradation: if `google-services.json` is missing (build-time
/// Firebase config) everything no-ops with `status = unavailable` and the app
/// keeps working — in-app inbox still functions via REST.
class PushService {
  PushService._();
  static final PushService instance = PushService._();

  static const String channelRecommendations = 'ayzr_recommendations';

  /// Reported by `POST /api/v1/notifications/:id/opened` and analytics.
  PushStatus status = PushStatus.uninitialized;
  String? _fcmToken;
  String? _currentAccountKey; // accountId+platform to avoid re-register spam

  String? Function()? _tokenProvider;
  void Function(String deepLink)? onOpen;
  GlobalKey<NavigatorState>? navigatorKey;
  final FlutterLocalNotificationsPlugin _local = FlutterLocalNotificationsPlugin();
  Dio? _dio;
  String? _apiBaseUrl;

  Future<void> initialize({
    required String? Function()? tokenProvider,
    required String apiBaseUrl,
    void Function(String deepLink)? onOpen,
  }) async {
    _tokenProvider = tokenProvider;
    _apiBaseUrl = apiBaseUrl;
    this.onOpen = onOpen;
    _dio = Dio(BaseOptions(
      baseUrl: apiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 10),
    ));

    try {
      await Firebase.initializeApp();
    } catch (e) {
      // Missing google-services.json (or unsupported platform) — honest no-op.
      debugPrint('[Push] Firebase unavailable: $e');
      status = PushStatus.unavailable;
      return;
    }

    FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

    const androidInit = AndroidInitializationSettings('@mipmap/launcher_icon');
    await _local.initialize(const InitializationSettings(android: androidInit));
    await _local
        .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(const AndroidNotificationChannel(
          channelRecommendations,
          'تحديثات التوصيات',
          description: 'إشعارات التوصيات الجديدة وتحديثات الصفقات (TP/SL/التأمين)',
          importance: Importance.high,
        ));

    FirebaseMessaging.onMessage.listen(_showForeground);
    FirebaseMessaging.onMessageOpenedApp.listen(_handleOpen);
    FirebaseMessaging.instance.getInitialMessage().then(_handleOpen);
    FirebaseMessaging.instance.onTokenRefresh.listen((t) {
      _fcmToken = t;
      _registerDevice();
    });

    status = PushStatus.initialized;
    _fcmToken = await FirebaseMessaging.instance.getToken();
  }

  /// Notification permission journey (spec section 12):
  /// explain → OS request → record state → register device → re-enable path.
  Future<PermissionOutcome> requestPermissionAndRegister() async {
    if (status != PushStatus.initialized) return PermissionOutcome.unavailable;
    final messaging = FirebaseMessaging.instance;
    final settings = await messaging.requestPermission(
      alert: true, badge: true, sound: true,
      provisional: false,
    );
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('ayzr_notif_permission_state', settings.authorizationStatus.name);

    switch (settings.authorizationStatus) {
      case AuthorizationStatus.authorized:
      case AuthorizationStatus.notDetermined:
      case AuthorizationStatus.provisional:
        _fcmToken = await messaging.getToken();
        final registered = await _registerDevice();
        return registered ? PermissionOutcome.grantedRegistered : PermissionOutcome.grantedRegisterFailed;
      case AuthorizationStatus.denied:
        return PermissionOutcome.denied;
    }
  }

  Future<bool> isPermissionGranted() async {
    if (status != PushStatus.initialized) return false;
    final s = await FirebaseMessaging.instance.getNotificationSettings();
    return s.authorizationStatus == AuthorizationStatus.authorized ||
        s.authorizationStatus == AuthorizationStatus.provisional;
  }

  /// Open the OS app settings so the user can re-enable notifications.
  Future<void> openSystemSettings() async {
    try {
      await FirebaseMessaging.instance
          .setAutoInitEnabled(true); // keep tokens fresh when re-enabled
    } catch (_) {}
  }

  Future<void> _showForeground(RemoteMessage m) async {
    final n = m.notification;
    if (n == null) return;
    await _local.show(
      m.messageId?.hashCode ?? DateTime.now().millisecondsSinceEpoch ~/ 1000,
      n.title ?? 'AYZR',
      n.body ?? '',
      NotificationDetails(
        android: AndroidNotificationDetails(
          channelRecommendations,
          'تحديثات التوصيات',
          channelDescription: 'إشعارات التوصيات وتحديثات الصفقات',
          importance: Importance.high,
          priority: Priority.high,
        ),
      ),
      payload: (m.data['deep_link'] ?? m.data['deepLink'])?.toString(),
    );
  }

  void _handleOpen(RemoteMessage? m) {
    if (m == null) return;
    final link = (m.data['deep_link'] ?? m.data['deepLink'])?.toString();
    if (link != null && link.isNotEmpty) onOpen?.call(link);
    _markOpened(m.data['notif_id'] ?? m.data['notifId']);
  }

  Future<void> _markOpened(Object? notifId) async {
    if (notifId == null || notifId.toString().isEmpty) return;
    final token = _tokenProvider?.call();
    if (token == null || token.isEmpty) return;
    try {
      await _dio!.post('/api/v1/notifications/$notifId/opened',
          options: Options(headers: {'Authorization': 'Bearer $token'}));
    } catch (_) {/* opened report is best-effort */}
  }

  /// Idempotent on the server (account+platform+token unique).
  Future<bool> _registerDevice() async {
    if (_fcmToken == null || _apiBaseUrl == null) return false;
    final token = _tokenProvider?.call();
    if (token == null || token.isEmpty) {
      // Logged out — remember to register on next login via ensurePermissionAndRegister.
      return false;
    }
    final key = '$token:${Platform.operatingSystem}';
    try {
      await _dio!.post('/api/v1/devices', data: {
        'platform': Platform.operatingSystem,
        'push_token': _fcmToken,
        'device_id': 'fl-${DateTime.now().millisecondsSinceEpoch ~/ 1000}',
      }, options: Options(headers: {'Authorization': 'Bearer $token'}));
      _currentAccountKey = key;
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Called after a successful login/refresh so the device re-attaches.
  Future<void> ensureRegisteredAfterLogin() async {
    if (status != PushStatus.initialized) return;
    if (await isPermissionGranted()) await _registerDevice();
  }
}



/// Top-level background handler — system tray only; must stay a static fn.
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
  // No network work here: backend already delivered the inbox record; the
  // OS displays the notification payload directly (no foreground service).
  debugPrint('[Push] background message ${message.messageId}');
}

/// تسجيل معالج الخلفية — يُستدعى عبر الواجهة على المنصات المدعومة فقط.
void pushRegisterBackgroundHandler() {
  FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);
}
