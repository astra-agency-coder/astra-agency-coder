import 'dart:async';
import 'dart:convert';

import 'package:socket_io_client/socket_io_client.dart' as IO;

import '../config.dart';

/// Live realtime engine (Socket.IO): signal counters, status changes,
/// timeline updates and new analyst broadcasts.
class SocketService {
  SocketService._internal();
  static final SocketService instance = SocketService._internal();

  IO.Socket? _socket;
  String? _currentToken;

  final StreamController<Map<String, dynamic>> _countersController =
      StreamController<Map<String, dynamic>>.broadcast();
  final StreamController<Map<String, dynamic>> _timelineController =
      StreamController<Map<String, dynamic>>.broadcast();
  final StreamController<Map<String, dynamic>> _statusController =
      StreamController<Map<String, dynamic>>.broadcast();
  final StreamController<Map<String, dynamic>> _broadcastController =
      StreamController<Map<String, dynamic>>.broadcast();
  final StreamController<bool> _connectionController =
      StreamController<bool>.broadcast();

  Stream<Map<String, dynamic>> get counters => _countersController.stream;
  Stream<Map<String, dynamic>> get timeline => _timelineController.stream;
  Stream<Map<String, dynamic>> get status => _statusController.stream;
  Stream<Map<String, dynamic>> get newBroadcast => _broadcastController.stream;
  Stream<bool> get connectionState => _connectionController.stream;

  void connect(String token) {
    if (_socket != null && _currentToken == token) return;
    disconnect();
    _currentToken = token;

    final socket = IO.io(
      '${AppConfig.socketUrl}/realtime',
      IO.OptionBuilder()
          .setTransports(['websocket', 'polling'])
          .setAuth({'token': token})
          .enableReconnection()
          .setReconnectionDelay(2000)
          .setReconnectionDelayMax(15000)
          .setReconnectionAttempts(999)
          .build(),
    );

    socket.onConnect((_) => _connectionController.add(true));
    socket.onDisconnect((_) => _connectionController.add(false));
    socket.onConnectError((_) => _connectionController.add(false));

    socket.on('signal:counters', (data) => _push(_countersController, data));
    socket.on('signal:timeline', (data) => _push(_timelineController, data));
    socket.on('signal:status', (data) => _push(_statusController, data));
    socket.on('broadcast:new', (data) => _push(_broadcastController, data));

    socket.connect();
    _socket = socket;
  }

  void disconnect() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
    _currentToken = null;
  }

  /// Joins the private room of an open signal detail screen.
  void joinSignal(String signalId) {
    _socket?.emit('signal:join', {'signalId': signalId});
  }

  void leaveSignal(String signalId) {
    _socket?.emit('signal:leave', {'signalId': signalId});
  }

  void _push(StreamController<Map<String, dynamic>> controller, dynamic data) {
    if (data is Map) {
      controller.add(Map<String, dynamic>.from(data));
    } else if (data is String) {
      try {
        final decoded = jsonDecode(data);
        if (decoded is Map) controller.add(Map<String, dynamic>.from(decoded));
      } on FormatException {
        // ignore malformed frames
      }
    }
  }
}
