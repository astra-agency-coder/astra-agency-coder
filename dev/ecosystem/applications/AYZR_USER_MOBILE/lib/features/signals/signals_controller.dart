import 'package:flutter/foundation.dart' show ChangeNotifier, visibleForTesting;

import '../../core/config/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/network/socket_service.dart';
import '../../core/state/phase.dart';
import '../../data/models/recommendation_model.dart';
import '../../data/repositories/repositories.dart';

/// Signals feed state (U03–U14). Single source of truth for all cards.
/// A backend status change (socket `recommendation:update`) replaces the
/// model; the same RecommendationCard widget re-renders into its new
/// approved state — the state machine is data-driven, never hardcoded.
class SignalsController extends ChangeNotifier {
  SignalsController(this._repo, this._socket);

  final RecommendationsRepository _repo;
  final SocketService _socket;

  List<RecommendationModel> items = [];
  Phase phase = Phase.loading;
  bool offline = false;
  bool loadingMore = false;
  int _page = 1;

  void _updateHandler(dynamic data) {
    if (data is! Map) return;
    final rec = RecommendationModel.fromJson(
        Map<String, dynamic>.from(data));
    _applyUpdate(rec);
  }

  void _newHandler(dynamic data) {
    if (data is! Map) return;
    final rec = RecommendationModel.fromJson(
        Map<String, dynamic>.from(data));
    if (items.any((r) => r.id == rec.id)) {
      _applyUpdate(rec);
    } else {
      items.insert(0, rec);
      notifyListeners();
    }
  }


  void _applyUpdate(RecommendationModel rec) {
    // Detect a CONTENT edit BEFORE overwriting (prices/symbol/direction/note
    // changed = edit; status-only changes and counter bumps are NOT edits).
    final prevIdx = items.indexWhere((r) => r.id == rec.id);
    if (prevIdx == -1) return;
    final prev = items[prevIdx];
    final isEdit = !prev.isLinkedCopy &&
        (prev.entry != rec.entry ||
            prev.tp1 != rec.tp1 ||
            prev.tp2 != rec.tp2 ||
            prev.tp3 != rec.tp3 ||
            prev.stopLoss != rec.stopLoss ||
            prev.symbol != rec.symbol ||
            prev.direction != rec.direction ||
            (rec.note ?? '') != (prev.note ?? ''));

    // Update EVERY copy sharing this id (an edit can have created a linked
    // copy earlier; all copies stay in sync with the server).
    for (var i = 0; i < items.length; i++) {
      if (items[i].id != rec.id) continue;
      final cur = items[i];
      items[i] =
          rec.copyWith(liked: cur.liked, registered: cur.registered);
    }
    if (isEdit) {
      // Re-surface the recommendation at the top of the screen as a fresh
      // copy labelled «linked to recommendation #X», while the original
      // stays where it was below.
      final linked = rec.copyWith(
        liked: prev.liked,
        registered: prev.registered,
        isLinkedCopy: true,
      );
      // Screen-top position in this chat-style feed = end of the list.
      items.add(linked);
    }
    notifyListeners();
  }

  @visibleForTesting
  void debugApplyUpdate(RecommendationModel rec) => _applyUpdate(rec);

  Future<void> load({bool refresh = true}) async {
    if (refresh) {
      phase = Phase.loading;
      _page = 1;
      notifyListeners();
    }
    try {
      items = await _repo.list(page: 1);
      phase = Phase.ready;
      offline = false;
    } on NetworkFailure {
      offline = true;
      phase = items.isEmpty ? Phase.error : Phase.ready;
    } on AppFailure {
      phase = items.isEmpty ? Phase.error : Phase.ready;
    }
    notifyListeners();
    _bindSocket();
  }

  /// Older feeds paginate; pages are appended once (guard against dups).
  Future<void> loadMore() async {
    if (loadingMore) return;
    loadingMore = true;
    notifyListeners();
    try {
      _page += 1;
      final more = await _repo.list(page: _page);
      final ids = items.map((e) => e.id).toSet();
      items.addAll(more.where((m) => !ids.contains(m.id)));
    } on AppFailure {
      _page -= 1;
    }
    loadingMore = false;
    notifyListeners();
  }

  RecommendationModel? byId(String id) {
    for (final r in items) {
      if (r.id == id) return r;
    }
    return null;
  }

  /// Optimistic like with server confirm; rollback on failure.
  Future<void> toggleLike(String id) async {
    final idx = items.indexWhere((r) => r.id == id);
    if (idx == -1) return;
    final cur = items[idx];
    final newLiked = !cur.liked;
    items[idx] = cur.copyWith(
        liked: newLiked, likes: cur.likes + (newLiked ? 1 : -1));
    notifyListeners();
    try {
      final res = await _repo.toggleLike(id, newLiked);
      items[idx] = items[idx].copyWith(likes: res.likes, liked: res.liked);
      notifyListeners();
    } on AppFailure {
      items[idx] = cur;
      notifyListeners();
    }
  }

  Future<void> toggleRegister(String id) async {
    final idx = items.indexWhere((r) => r.id == id);
    if (idx == -1) return;
    final cur = items[idx];
    final newReg = !cur.registered;
    items[idx] = cur.copyWith(
        registered: newReg,
        registrations: cur.registrations + (newReg ? 1 : -1));
    notifyListeners();
    try {
      final res = await _repo.toggleRegister(id, newReg);
      items[idx] = items[idx]
          .copyWith(registrations: res.registrations, registered: res.registered);
      notifyListeners();
    } on AppFailure {
      items[idx] = cur;
      notifyListeners();
    }
  }

  void _bindSocket() {
    _socket.on(SocketEvents.recommendationUpdate, _updateHandler);
    _socket.on(SocketEvents.recommendationNew, _newHandler);
    _socket.statusNotifier.addListener(_onSocketStatus);
  }

  void _onSocketStatus() {
    final s = _socket.status;
    final nowOffline = s != SocketStatus.connected;
    if (nowOffline != offline) {
      offline = nowOffline;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _socket
      ..off(SocketEvents.recommendationUpdate, _updateHandler)
      ..off(SocketEvents.recommendationNew, _newHandler);
    _socket.statusNotifier.removeListener(_onSocketStatus);
    super.dispose();
  }
}
