import 'package:flutter/foundation.dart';

import '../../core/network/api_client.dart';
import '../../core/config/app_config.dart';
import '../../core/network/socket_service.dart';
import '../../core/state/phase.dart';
import '../../data/models/models.dart';
import '../../data/models/signal_guard.dart';
import '../../data/repositories/repositories.dart';

/// Analyst session lifecycle (splash restore / login / logout / wrong-app).
class AnalystAuthController extends ChangeNotifier {
  AnalystAuthController(this._auth, this._api, this._socket);

  final AnalystAuthRepository _auth;
  final ApiClient _api;
  final SocketService _socket;

  AnalystUserModel? user;
  bool restoring = true;
  bool busy = false;

  /// A trader account opened the analyst app → Wrong-App screen.
  bool get isWrongApp => user != null && !user!.isAnalyst;

  Future<void> restoreSession() async {
    restoring = true;
    notifyListeners();
    await _auth.store.load();
    _wireToken();
    // Web XHR has no connect-phase timeout: race the refresh against a hard
    // deadline and fall back to the cached session (offline-tolerant).
    user = await _auth.restoreSession().timeout(
      const Duration(seconds: 8),
      onTimeout: () => _auth.store.user,
    );
    restoring = false;
    notifyListeners();
  }

  /// Live channel bootstrap — called by the workspace (never on the splash
  /// path) so a transport failure can never block session routing.
  void ensureLiveConnection() {
    try {
      _socket.connect();
    } catch (_) {
      // Socket transport issues surface as the offline banner, not crashes.
    }
  }

  Future<bool> login(String email, String password) async {
    busy = true;
    notifyListeners();
    try {
      user = await _auth.login(email, password);
      _wireToken();
      return true;
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _socket.disconnect();
    await _auth.logout();
    user = null;
    notifyListeners();
  }

  void _wireToken() {
    final token = _auth.store.token;
    _api.tokenProvider = () => token;
  }
}

/// Channel workspace state (A01): feed items, current audience, publishing.
/// Socket `channel:update` / `recommendation:update` patch items in place —
/// one central update path reused by the tools screen too (no duplicated
/// update logic across screens).
class ChannelController extends ChangeNotifier {
  ChannelController(this._channel, this._socket);

  final ChannelRepository _channel;
  final SocketService _socket;

  List<ChannelItem> items = [];
  List<AudienceSegment> audience = [];
  Phase phase = Phase.loading;
  bool publishing = false;
  bool offline = false;

  /// Last action error surfaced to the composer / snackbars.
  String? lastErrorKey;

  bool get hasAudience => audience.isNotEmpty;

  late final void Function(dynamic) _updateHandler = (data) {
    if (data is! Map) return;
    final Map<String, dynamic> json = Map<String, dynamic>.from(data);
    final type = (json['type'] ?? json['kind'] ?? '').toString().toLowerCase();
    if (json['entry'] != null || type.contains('rec')) {
      _applyRecommendation(AnalystRecommendation.fromJson(json));
      return;
    }
    _applyItem(ChannelItem.fromJson(json));
  };

  void _applyRecommendation(AnalystRecommendation rec) {
    final idx = items.indexWhere((i) => i.id == rec.id);
    if (idx == -1) return;
    items[idx] = ChannelItem.recommendation(rec);
    notifyListeners();
  }

  void _applyItem(ChannelItem item) {
    final idx = items.indexWhere((i) => i.id == item.id);
    if (idx == -1) {
      items.add(item);
    } else {
      items[idx] = item;
    }
    notifyListeners();
  }

  /// Central path used by BOTH the channel feed and the tools screen.
  void applySignalUpdate(AnalystRecommendation rec) =>
      _applyRecommendation(rec);

  Future<void> load() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      final results = await Future.wait([_channel.feed(), _channel.currentAudience()]);
      items = results[0] as List<ChannelItem>;
      audience = results[1] as List<AudienceSegment>;
      phase = Phase.ready;
      offline = false;
    } on NetworkFailure {
      offline = true;
      phase = Phase.error;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
    _socket
      ..on(SocketEvents.channelUpdate, _updateHandler)
      ..on(SocketEvents.recommendationUpdate, _updateHandler)
      ..emit(SocketEvents.join, 'analyst');
    _socket.statusNotifier.addListener(_onStatus);
  }

  void _onStatus() {
    final nowOffline = _socket.status != SocketStatus.connected;
    if (nowOffline != offline) {
      offline = nowOffline;
      notifyListeners();
    }
  }

  Future<bool> publishMessage(String text) async {
    if (!hasAudience) {
      lastErrorKey = 'audienceRequired';
      notifyListeners();
      return false;
    }
    publishing = true;
    lastErrorKey = null;
    notifyListeners();
    try {
      final item = await _channel.publishMessage(text);
      _applyItem(item);
      return true;
    } on AppFailure {
      lastErrorKey = 'errorGeneric';
      return false;
    } finally {
      publishing = false;
      notifyListeners();
    }
  }

  Future<bool> publishRecommendation(AnalystRecommendation draft) async {
    if (!hasAudience) {
      lastErrorKey = 'valAudienceRequired';
      notifyListeners();
      return false;
    }
    publishing = true;
    lastErrorKey = null;
    notifyListeners();
    try {
      final rec = await _channel.publishRecommendation(draft);
      _applyItem(ChannelItem.recommendation(rec));
      return true;
    } on AppFailure {
      lastErrorKey = 'errorGeneric';
      return false;
    } finally {
      publishing = false;
      notifyListeners();
    }
  }

  Future<bool> saveAudience(List<AudienceSegment> segments) async {
    final prev = audience;
    audience = segments; // optimistic
    notifyListeners();
    try {
      await _channel.saveAudience(segments);
      return true;
    } on AppFailure {
      audience = prev; // rollback
      notifyListeners();
      return false;
    }
  }

  AnalystRecommendation? recommendationById(String id) {
    for (final i in items) {
      if (i.id == id && i.recommendation != null) return i.recommendation;
    }
    return null;
  }

  @override
  void dispose() {
    _socket
      ..off(SocketEvents.channelUpdate, _updateHandler)
      ..off(SocketEvents.recommendationUpdate, _updateHandler);
    _socket.statusNotifier.removeListener(_onStatus);
    super.dispose();
  }
}

/// VIP inbox + live subscriber chat (A04/A05).
class InboxController extends ChangeNotifier {
  InboxController(this._inbox, this._socket);

  final InboxRepository _inbox;
  final SocketService _socket;

  List<ConversationModel> conversations = [];
  Phase phase = Phase.loading;

  final Map<String, List<ChatMessageModel>> _threads = {};
  List<ChatMessageModel> threadOf(String id) => _threads[id] ?? const [];

  late final void Function(dynamic) _msgHandler = (data) {
    if (data is! Map) return;
    final json = Map<String, dynamic>.from(data);
    final cid = (json['conversation_id'] ?? json['conversationId'] ?? '')
        .toString();
    if (cid.isEmpty || !_threads.containsKey(cid)) return;
    final m = ChatMessageModel.fromJson(
        Map<String, dynamic>.from(json['message'] as Map? ?? json));
    if (_threads[cid]!.any((x) => x.id == m.id)) return;
    _threads[cid] = [..._threads[cid]!, m];
    // Update conversation preview + clear unread for the open thread.
    final cIdx = conversations.indexWhere((c) => c.id == cid);
    if (cIdx != -1) {
      final c = conversations[cIdx];
      conversations[cIdx] = ConversationModel(
        id: c.id,
        subscriberName: c.subscriberName,
        unreadCount: 0,
        lastMessage: m.text,
        lastMessageTime: m.time,
        avatarUrl: c.avatarUrl,
      );
    }
    notifyListeners();
  };

  Future<void> loadConversations() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      conversations = await _inbox.conversations();
      phase = Phase.ready;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
    _socket.on(SocketEvents.vipMessage, _msgHandler);
  }

  Future<void> openThread(String conversationId) async {
    if (_threads.containsKey(conversationId)) return;
    _threads[conversationId] = await _inbox.messages(conversationId);
    final cIdx = conversations.indexWhere((c) => c.id == conversationId);
    if (cIdx != -1 && conversations[cIdx].unreadCount > 0) {
      final c = conversations[cIdx];
      conversations[cIdx] = ConversationModel(
        id: c.id,
        subscriberName: c.subscriberName,
        unreadCount: 0,
        lastMessage: c.lastMessage,
        lastMessageTime: c.lastMessageTime,
        avatarUrl: c.avatarUrl,
      );
    }
    notifyListeners();
  }

  Future<void> sendMessage(String conversationId, String text) async {
    final optimistic = ChatMessageModel(
      id: LocalId.next,
      text: text,
      sender: ChatSender.analyst,
      time: DateTime.now(),
      sendState: MessageSendState.sending,
    );
    _threads[conversationId] = [
      ..._threads[conversationId] ?? <ChatMessageModel>[],
      optimistic,
    ];
    notifyListeners();
    final idx =
        _threads[conversationId]!.indexWhere((m) => m.id == optimistic.id);
    try {
      final sent = await _inbox.send(conversationId, text);
      _threads[conversationId]![idx] = sent;
      notifyListeners();
    } on AppFailure {
      _threads[conversationId]![idx] =
          optimistic.withState(MessageSendState.failed);
      notifyListeners();
    }
  }

  Future<void> retry(ChatMessageModel failed, String conversationId) async {
    final list = _threads[conversationId];
    final idx = list?.indexOf(failed) ?? -1;
    if (idx == -1) return;
    _threads[conversationId]![idx] =
        failed.withState(MessageSendState.sending);
    notifyListeners();
    await sendMessage(conversationId, failed.text);
  }

  @override
  void dispose() {
    _socket.off(SocketEvents.vipMessage, _msgHandler);
    super.dispose();
  }
}

/// Signal admin tools (A06–A10): one controller for every action, with
/// per-action busy flags, central state application and failure surfacing.
class SignalToolsController extends ChangeNotifier {
  SignalToolsController(this._tools, this._channel);

  final SignalToolsRepository _tools;
  final ChannelController _channel;

  final Set<SignalAction> _busyActions = {};
  bool isBusy(SignalAction a) => _busyActions.contains(a);
  SignalAction? lastFailed;

  Future<bool> run(
    SignalAction action,
    AnalystRecommendation rec, {
    int? target,
    double? securePrice,
    double? tp1,
    double? tp2,
    double? tp3,
    double? sl,
    int? likes,
    int? registrations,
  }) async {
    if (_busyActions.contains(action)) return false; // anti double-tap
    // Guard: never allow a logically-invalid transition (single source).
    if (!SignalActionGuard.can(rec.status, action)) return false;
    if (!SignalActionGuard.isLogicalTransition(rec.status, action)) {
      return false;
    }
    _busyActions.add(action);
    lastFailed = null;
    notifyListeners();
    try {
      AnalystRecommendation updated;
      switch (action) {
        case SignalAction.hitTp1:
        case SignalAction.hitTp2:
        case SignalAction.hitTp3:
          updated = await _tools.hitTarget(rec.id, target ?? 1);
        case SignalAction.secureTrade:
          updated =
              await _tools.secure(rec.id, securePrice ?? rec.entry ?? 0);
        case SignalAction.editTargets:
          updated = await _tools.editTargets(
            id: rec.id,
            tp1: tp1 ?? rec.tp1 ?? 0,
            tp2: tp2,
            tp3: tp3,
            sl: sl ?? rec.stopLoss ?? 0,
          );
        case SignalAction.hitSl:
          updated = await _tools.hitStopLoss(rec.id);
        case SignalAction.closeManual:
          updated = await _tools.closeManual(rec.id);
        case SignalAction.boostCounters:
          updated = await _tools.boost(
              rec.id, likes ?? rec.likes, registrations ?? rec.registrations);
      }
      // Single central update path → feed + detail re-render together.
      _channel.applySignalUpdate(updated);
      return true;
    } on AppFailure {
      lastFailed = action;
      return false;
    } finally {
      _busyActions.remove(action);
      notifyListeners();
    }
  }
}
