import 'dart:async';
import 'dart:ui' show Locale;

import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../config/app_config.dart';
import '../l10n/app_strings.dart';
import '../l10n/localization_controller.dart';

/// Connection lifecycle of the live channel.
enum SocketStatus { disconnected, connecting, connected }

/// Central Socket.IO service.
///
/// Responsibilities:
/// - single connection to the existing AYZR backend ([AppConfig.socketUrl])
/// - automatic reconnect with exponential backoff (capped)
/// - dedup of handlers: re-subscribing the same event does NOT duplicate it
///   (this prevents event replay storms after reconnects)
/// - exposes a change-notifying [status] for offline banners
class SocketService extends ChangeNotifier {
  SocketService({this.localization});

  final LocalizationController? localization;

  io.Socket? _socket;
  SocketStatus _status = SocketStatus.disconnected;
  Timer? _backoff;
  int _attempt = 0;
  String? _token;

  /// Last connectivity change is surfaced to the UI as an offline banner and
  /// a "reconnected" snackbar.
  final ValueNotifier<SocketStatus> statusNotifier =
      ValueNotifier(SocketStatus.disconnected);

  SocketStatus get status => _status;

  final Map<String, List<void Function(dynamic)>> _handlers = {};

  void updateToken(String? token) {
    _token = token;
    // Re-authenticated: restart the channel cleanly.
    if (_socket != null) reconnect();
  }

  void connect() {
    if (_socket != null) return;
    _setStatus(SocketStatus.connecting);
    _socket = io.io(
      AppConfig.socketUrl,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .enableReconnection()
          .setReconnectionDelay(1500)
          .setReconnectionDelayMax(10000)
          .setReconnectionAttempts(double.maxFinite.toInt())
          .setExtraHeaders(<String, String>{
            if (_token != null) 'Authorization': 'Bearer $_token',
          })
          .build(),
    );

    _socket!
      ..onConnect((_) {
        _attempt = 0;
        _setStatus(SocketStatus.connected);
        // Join the user's private room after reconnecting (no event replay:
        // the server is expected to send the current state snapshot on join).
        _socket!.emit(SocketEvents.joinChannel, 'user');
      })
      ..onDisconnect((_) => _setStatus(SocketStatus.disconnected))
      ..onConnectError((_) => _scheduleReconnect())
      ..on('connect_error', (_) => _scheduleReconnect());

    for (final entry in _handlers.entries) {
      for (final h in entry.value) {
        _socket!.on(entry.key, h);
      }
    }
  }

  /// Subscribe to a server event. Safe to call again (idempotent).
  void on(String event, void Function(dynamic) handler) {
    final list = _handlers.putIfAbsent(event, () => <void Function(dynamic)>[]);
    if (list.contains(handler)) return;
    list.add(handler);
    _socket?.on(event, handler);
  }

  void off(String event, void Function(dynamic) handler) {
    _handlers[event]?.remove(handler);
    _socket?.off(event, handler);
  }

  void emit(String event, [dynamic data]) => _socket?.emit(event, data);

  void disconnect() {
    _backoff?.cancel();
    _socket?.dispose();
    _socket = null;
    _setStatus(SocketStatus.disconnected);
  }

  /// Forced clean restart (used after auth changes or app resume).
  void reconnect() {
    disconnect();
    connect();
  }

  void _scheduleReconnect() {
    _setStatus(SocketStatus.disconnected);
    if (_backoff?.isActive == true) return;
    final delay = (Duration(milliseconds: 1500 * (1 << _attempt.clamp(0, 4))));
    _attempt++;
    _backoff = Timer(delay, reconnect);
  }

  void _setStatus(SocketStatus s) {
    if (_status == s) return;
    _status = s;
    statusNotifier.value = s;
    notifyListeners();
  }

  /// Localized connectivity label for banners.
  String statusLabel(Locale locale) {
    final l = localization ?? LocalizationController();
    return switch (_status) {
      SocketStatus.connected => l.t(S.reconnected),
      _ => l.t(S.offline),
    };
  }

  @override
  void dispose() {
    disconnect();
    statusNotifier.dispose();
    super.dispose();
  }
}
