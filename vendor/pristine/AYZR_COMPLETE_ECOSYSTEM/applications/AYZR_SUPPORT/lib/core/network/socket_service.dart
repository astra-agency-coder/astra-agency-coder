import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../config/app_config.dart';

/// Socket.IO client for the staff surface.
///
/// The server URL and event names come from [AppConfig.socketUrl] and
/// [SocketEvents] (single catalog). Screens subscribe through [on]; a rename
/// on the backend touches only the catalog file.
class SupportSocket {
  SupportSocket._();
  static final SupportSocket instance = SupportSocket._();

  io.Socket? _socket;
  final Map<String, List<void Function(dynamic)>> _listeners = {};
  String? _token;

  bool get connected => _socket?.connected ?? false;

  void connect({required String token}) {
    _token = token;
    if (_socket != null) return;
    _socket = io.io(
      AppConfig.socketUrl,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .enableReconnection()
          .setReconnectionDelay(2000)
          .setExtraHeaders({'Authorization': 'Bearer $token'})
          .build(),
    );
    _socket!
      ..onConnect((_) => _joinStaffRoom())
      ..onDisconnect((_) => debugPrint('[support-socket] disconnected'))
      ..onConnectError((e) => debugPrint('[support-socket] error: $e'));

    for (final ev in const [
      SocketEvents.ticketNew,
      SocketEvents.ticketMessage,
      SocketEvents.ticketUpdated,
      SocketEvents.notification,
      SocketEvents.dashboardUpdated,
    ]) {
      _socket!.on(ev, (data) {
        for (final fn in _listeners[ev] ?? const []) fn(data);
      });
    }
  }

  void _joinStaffRoom() {
    _socket?.emit(SocketEvents.joinChannel, {'room': 'staff'});
  }

  void joinTicket(String ticketId) {
    _socket?.emit(SocketEvents.joinChannel, {'room': 'ticket:$ticketId'});
  }

  void leaveTicket(String ticketId) {
    _socket?.emit('leave', {'room': 'ticket:$ticketId'});
  }

  void on(String event, void Function(dynamic) handler) {
    _listeners.putIfAbsent(event, () => []).add(handler);
  }

  void off(String event, void Function(dynamic) handler) {
    _listeners[event]?.remove(handler);
  }

  void disconnect() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
    _listeners.clear();
    _token = null;
  }

  String? get tokenForDebug => _token == null ? null : '(hidden)';
}
