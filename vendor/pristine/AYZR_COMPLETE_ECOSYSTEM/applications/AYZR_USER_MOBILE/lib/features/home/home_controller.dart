import 'package:flutter/foundation.dart';

import '../../core/config/app_config.dart';
import '../../core/network/api_client.dart';
import '../../core/network/socket_service.dart';
import '../../core/state/phase.dart';
import '../../data/models/common_models.dart';
import '../../data/repositories/repositories.dart';

/// Home data (U01): banners carousel, session pulse, upcoming news,
/// platform numbers. Live updates arrive via Socket.IO; every socket
/// handler replaces state idempotently (no duplicates after reconnect).
class HomeController extends ChangeNotifier {
  HomeController(this._home, this._socket);

  final HomeRepository _home;
  final SocketService _socket;

  List<BannerModel> banners = [];
  MarketSessionModel? session;
  NewsModel? news;
  PlatformStatsModel? stats;

  Phase phase = Phase.loading;
  bool offline = false;

  Future<void> load() async {
    phase = Phase.loading;
    notifyListeners();
    try {
      final results = await Future.wait([
        _home.banners(),
        _home.session(),
        _home.upcomingNews(),
        _home.stats(),
      ]);
      banners = results[0] as List<BannerModel>;
      session = results[1] as MarketSessionModel?;
      news = results[2] as NewsModel?;
      stats = results[3] as PlatformStatsModel?;
      phase = Phase.ready;
      offline = false;
    } on NetworkFailure {
      offline = true;
      phase = Phase.error;
    } on AppFailure {
      phase = Phase.error;
    }
    notifyListeners();
    _bindSocket();
  }

  void _bindSocket() {
    _socket.on(SocketEvents.marketSession, _sessionHandler);
    _socket.on(SocketEvents.newsUpcoming, _newsHandler);
    _socket.on(SocketEvents.statsPlatform, _statsHandler);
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
      ..off(SocketEvents.marketSession, _sessionHandler)
      ..off(SocketEvents.newsUpcoming, _newsHandler)
      ..off(SocketEvents.statsPlatform, _statsHandler);
    _socket.statusNotifier.removeListener(_onSocketStatus);
    super.dispose();
  }

  // Named handlers so `off` in dispose() actually removes the same closure.
  void _sessionHandler(dynamic data) {
    if (data is Map) {
      session = MarketSessionModel.fromJson(
          Map<String, dynamic>.from(data));
      notifyListeners();
    }
  }
  void _newsHandler(dynamic data) {
    if (data is Map) {
      news = NewsModel.fromJson(
          Map<String, dynamic>.from(data));
    } else {
      news = null;
    }
    notifyListeners();
  }
  void _statsHandler(dynamic data) {
    if (data is Map) {
      stats = PlatformStatsModel.fromJson(
          Map<String, dynamic>.from(data));
      notifyListeners();
    }
  }
}
