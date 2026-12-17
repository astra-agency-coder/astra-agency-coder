import 'package:flutter/material.dart' show GlobalKey, NavigatorState;
import 'package:firebase_messaging/firebase_messaging.dart' show RemoteMessage;

import 'push_service_types.dart';

/// بديل الويب الصادق: حالة unavailable ولا عمليات FCM — الإشعارات عبر صندوق الوصول REST.
class PushService {
  PushService._();
  static final PushService instance = PushService._();

  static const String channelRecommendations = 'ayzr_recommendations';

  PushStatus status = PushStatus.uninitialized;
  String? _fcmToken;
  String? _currentAccountKey;
  String? Function()? _tokenProvider;
  void Function(String deepLink)? onOpen;
  GlobalKey<NavigatorState>? navigatorKey;

  Future<void> initialize({
    required String? Function()? tokenProvider,
    required String apiBaseUrl,
    void Function(String deepLink)? onOpen,
  }) async {
    _tokenProvider = tokenProvider;
    _currentAccountKey = null;
    this.onOpen = onOpen;
    _fcmToken = null;
    status = PushStatus.unavailable;
  }

  Future<PermissionOutcome> requestPermissionAndRegister() async =>
      PermissionOutcome.unavailable;

  Future<bool> isPermissionGranted() async => false;

  Future<void> openSystemSettings() async {}
}

/// لا معالج خلفية على الويب.
void pushRegisterBackgroundHandler() {}

