import 'package:dio/dio.dart' show MultipartFile;
import 'package:flutter/foundation.dart';

import '../../core/state/phase.dart';
import '../../core/config/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/network/socket_service.dart';
import '../../data/models/common_models.dart';
import '../../data/repositories/repositories.dart';

/// Support tickets (U19–U21): list, create, per-ticket chat with optimistic
/// send states (sending → sent / failed).
class SupportController extends ChangeNotifier {
  SupportController(this._support, this._socket);

  final SupportRepository _support;
  final SocketService _socket;

  List<TicketModel> tickets = [];
  Phase phase = Phase.loading;

  final Map<String, List<ChatMessageModel>> _threads = {};
  List<ChatMessageModel> threadOf(String ticketId) =>
      _threads[ticketId] ?? const [];

  void _msgHandler(dynamic data) {
    if (data is! Map) return;
    final m = ChatMessageModel.fromJson(
      Map<String, dynamic>.from(data),
      senderOf: (msg) => ChatSender.support,
    );
    final tid = (data['ticket_id'] ?? data['ticketId'] ?? '').toString();
    if (tid.isEmpty || !_threads.containsKey(tid)) return;
    if (_threads[tid]!.any((x) => x.id == m.id)) return;
    _threads[tid] = [..._threads[tid]!, m];
    notifyListeners();
  }

  Future<void> loadTickets() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      tickets = await _support.tickets();
      phase = Phase.ready;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
  }

  Future<void> openThread(String ticketId) async {
    if (_threads.containsKey(ticketId)) return;
    _threads[ticketId] = [
      ...(await _support.messages(ticketId)),
    ];
    _socket.on(SocketEvents.ticketMessage, _msgHandler);
    notifyListeners();
  }

  Future<TicketModel> createTicket(String subject, String message) async {
    final t = await _support.create(subject, message);
    tickets = [t, ...tickets];
    notifyListeners();
    return t;
  }

  Future<void> sendMessage(String ticketId, String text) =>
      _send(ticketId, text, null);

  /// Send a message with an attached image (multipart upload). The
  /// optimistic bubble previews the local file until the server URL arrives.
  Future<void> sendImage(String ticketId, String text, MultipartFile image,
          {String? localPreviewPath}) =>
      _send(ticketId, text, image, localPreviewPath: localPreviewPath);

  Future<void> _send(String ticketId, String text, MultipartFile? image,
      {String? localPreviewPath}) async {
    final optimistic = ChatMessageModel(
      id: UniqueKeyGen.next,
      text: text,
      sender: ChatSender.user,
      time: DateTime.now(),
      sendState: MessageSendState.sending,
      imageUrl: localPreviewPath,
    );
    _threads[ticketId] = [..._threads[ticketId] ?? <ChatMessageModel>[], optimistic];
    notifyListeners();
    final idx = _threads[ticketId]!.indexWhere((m) => m.id == optimistic.id);
    try {
      final sent = image == null
          ? await _support.sendMessage(ticketId, text)
          : await _support.sendImage(ticketId, text, image);
      _threads[ticketId]![idx] = sent;
      notifyListeners();
    } on AppFailure {
      _threads[ticketId]![idx] = optimistic.withState(MessageSendState.failed);
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _socket.off(SocketEvents.ticketMessage, _msgHandler);
    super.dispose();
  }
}

/// VIP analyst chat (U22/U23) — text only. Live messages arrive via socket;
/// sends are optimistic with failed-state retry.
class VipChatController extends ChangeNotifier {
  VipChatController(this._vip, this._socket);

  final VipChatRepository _vip;
  final SocketService _socket;

  List<ChatMessageModel> messages = [];
  Phase phase = Phase.loading;
  bool connecting = false;

  void _msgHandler(dynamic data) {
    if (data is! Map) return;
    final m = ChatMessageModel.fromJson(
      Map<String, dynamic>.from(data),
      senderOf: (msg) =>
          (msg['sender'] ?? msg['from'] ?? '').toString().contains('user')
              ? ChatSender.user
              : ChatSender.analyst,
    );
    if (messages.any((x) => x.id == m.id)) return;
    messages = [...messages, m];
    notifyListeners();
  }

  Future<void> load() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      messages = await _vip.messages();
      phase = Phase.ready;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
    _socket.on(SocketEvents.vipMessage, _msgHandler);
  }

  Future<void> send(String text) => _send(text, null);

  /// Send an image to the analyst (multipart upload, optimistic preview).
  Future<void> sendImage(String text, MultipartFile image,
          {String? localPreviewPath}) =>
      _send(text, image, localPreviewPath: localPreviewPath);

  Future<void> _send(String text, MultipartFile? image,
      {String? localPreviewPath}) async {
    final optimistic = ChatMessageModel(
      id: UniqueKeyGen.next,
      text: text,
      sender: ChatSender.user,
      time: DateTime.now(),
      sendState: MessageSendState.sending,
      imageUrl: localPreviewPath,
    );
    messages = [...messages, optimistic];
    notifyListeners();
    final idx = messages.indexWhere((m) => m.id == optimistic.id);
    try {
      final sent =
          image == null ? await _vip.send(text) : await _vip.sendImage(text, image);
      messages[idx] = sent;
      notifyListeners();
    } on AppFailure {
      messages[idx] = optimistic.withState(MessageSendState.failed);
      notifyListeners();
    }
  }

  Future<void> retry(ChatMessageModel failed) async {
    final idx = messages.indexOf(failed);
    if (idx == -1) return;
    messages[idx] = failed.withState(MessageSendState.sending);
    notifyListeners();
    await send(failed.text);
  }

  @override
  void dispose() {
    _socket.off(SocketEvents.vipMessage, _msgHandler);
    super.dispose();
  }
}
