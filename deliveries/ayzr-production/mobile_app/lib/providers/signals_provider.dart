import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api/api_client.dart';
import '../core/api/socket_service.dart';
import '../models/models.dart';

/// Signals feed + detail state, wired to the Socket.IO live channel.
class SignalsState {
  SignalsState({
    this.today = const [],
    this.loading = false,
    this.error,
    this.watermark = '',
    this.scope = 'today',
  });

  final List<Signal> today;
  final bool loading;
  final String? error;
  final String watermark;
  final String scope;

  SignalsState copyWith({
    List<Signal>? today,
    bool? loading,
    String? error,
    String? watermark,
    String? scope,
    bool clearError = false,
  }) =>
      SignalsState(
        today: today ?? this.today,
        loading: loading ?? this.loading,
        error: clearError ? null : (error ?? this.error),
        watermark: watermark ?? this.watermark,
        scope: scope ?? this.scope,
      );
}

class SignalsNotifier extends StateNotifier<SignalsState> {
  SignalsNotifier() : super(SignalsState()) {
    _socketSub = SocketService.instance.counters.listen(_onCounters);
    _socketStatusSub = SocketService.instance.status.listen(_onStatus);
  }

  late final StreamSubscription<Map<String, dynamic>> _socketSub;
  late final StreamSubscription<Map<String, dynamic>> _socketStatusSub;

  @override
  void dispose() {
    _socketSub.cancel();
    _socketStatusSub.cancel();
    super.dispose();
  }

  Future<void> load() async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final res = await ApiClient.instance.dio.get('/signals');
      final data = Map<String, dynamic>.from(res.data as Map);
      final list = (data['signals'] as List? ?? [])
          .map((e) => Signal.fromMap(Map<String, dynamic>.from(e as Map)))
          .toList();
      state = state.copyWith(
        today: list,
        loading: false,
        watermark: (data['watermark'] ?? '') as String,
        scope: (data['scope'] ?? 'today') as String,
      );
    } on DioException catch (e) {
      state = state.copyWith(
        loading: false,
        error: ApiClient.messageOf(e, 'تعذر تحميل التوصيات'),
      );
    }
  }

  Future<Signal?> loadDetail(String signalId) async {
    try {
      final res = await ApiClient.instance.dio.get('/signals/$signalId');
      final detail = Signal.fromMap(Map<String, dynamic>.from(res.data as Map));
      _upsert(detail);
      SocketService.instance.joinSignal(signalId);
      return detail;
    } on DioException catch (e) {
      state = state.copyWith(error: ApiClient.messageOf(e, 'تعذر تحميل التوصية'));
      return null;
    }
  }

  void leaveSignal(String signalId) => SocketService.instance.leaveSignal(signalId);

  /// "أحببته" — heart toggle on the card footer.
  Future<void> toggleLike(String signalId) async {
    try {
      final res = await ApiClient.instance.dio.post('/signals/$signalId/like');
      final data = Map<String, dynamic>.from(res.data as Map);
      _applyCounters(
        signalId,
        (data['likes'] ?? 0) as int,
        (data['registrations'] ?? 0) as int,
      );
      state = state.copyWith(
        today: state.today.map((s) {
          if (s.id != signalId) return s;
          final liked = data['liked'] as bool? ?? false;
          return _cloneSignal(s, likedByMe: liked);
        }).toList(),
      );
    } on DioException catch (e) {
      state = state.copyWith(error: ApiClient.messageOf(e, 'تعذر تسجيل الإعجاب'));
    }
  }

  /// "سجلت التوصية" — logs the trade into the Personal Trader Ledger.
  Future<bool> registerTrade(String signalId, {double? lotSize}) async {
    try {
      final res = await ApiClient.instance.dio.post(
        '/signals/$signalId/register',
        data: lotSize == null ? {} : {'lotSize': lotSize},
      );
      final data = Map<String, dynamic>.from(res.data as Map);
      _applyCounters(signalId, (data['likes'] ?? 0) as int, (data['registrations'] ?? 0) as int);
      state = state.copyWith(
        today: state.today
            .map((s) => s.id == signalId ? _cloneSignal(s, registeredByMe: true) : s)
            .toList(),
      );
      return true;
    } on DioException catch (e) {
      state = state.copyWith(error: ApiClient.messageOf(e, 'تعذر تسجيل الصفقة'));
      return false;
    }
  }

  void _onCounters(Map<String, dynamic> payload) {
    final signalId = payload['signalId'] as String?;
    if (signalId == null) return;
    _applyCounters(
      signalId,
      (payload['likes'] ?? 0) as int,
      (payload['registrations'] ?? 0) as int,
    );
  }

  void _onStatus(Map<String, dynamic> payload) {
    final signalId = payload['signalId'] as String?;
    if (signalId == null) return;
    state = state.copyWith(
      today: state.today.map((s) {
        if (s.id != signalId) return s;
        return Signal(
          id: s.id,
          symbol: s.symbol,
          direction: s.direction,
          status: (payload['status'] ?? s.status) as String,
          entryPrice: s.entryPrice,
          tp1Price: s.tp1Price,
          tp2Price: s.tp2Price,
          tp3Price: s.tp3Price,
          slPrice: s.slPrice,
          breakEvenPrice: s.breakEvenPrice,
          pipsResult: (payload['pipsResult'] ?? s.pipsResult) as int,
          minTier: s.minTier,
          publishedAt: s.publishedAt,
          likes: s.likes,
          registrations: s.registrations,
          likedByMe: s.likedByMe,
          registeredByMe: s.registeredByMe,
          watermark: s.watermark,
          analystNoteAr: s.analystNoteAr,
          analystNoteEn: s.analystNoteEn,
        );
      }).toList(),
    );
  }

  void _applyCounters(String signalId, int likes, int registrations) {
    state = state.copyWith(
      today: state.today.map((s) => s.id == signalId ? _cloneSignal(s, likes: likes, registrations: registrations) : s).toList(),
    );
  }

  void _upsert(Signal detail) {
    final exists = state.today.any((s) => s.id == detail.id);
    state = state.copyWith(
      today: exists
          ? state.today.map((s) => s.id == detail.id ? detail : s).toList()
          : [detail, ...state.today],
    );
  }

  Signal _cloneSignal(
    Signal s, {
    bool? likedByMe,
    bool? registeredByMe,
    int? likes,
    int? registrations,
  }) =>
      Signal(
        id: s.id,
        symbol: s.symbol,
        direction: s.direction,
        status: s.status,
        entryPrice: s.entryPrice,
        tp1Price: s.tp1Price,
        tp2Price: s.tp2Price,
        tp3Price: s.tp3Price,
        slPrice: s.slPrice,
        breakEvenPrice: s.breakEvenPrice,
        pipsResult: s.pipsResult,
        minTier: s.minTier,
        publishedAt: s.publishedAt,
        likes: likes ?? s.likes,
        registrations: registrations ?? s.registrations,
        likedByMe: likedByMe ?? s.likedByMe,
        registeredByMe: registeredByMe ?? s.registeredByMe,
        watermark: s.watermark,
        analystNoteAr: s.analystNoteAr,
        analystNoteEn: s.analystNoteEn,
        timeline: s.timeline,
        myLotSize: s.myLotSize,
        myRealizedPips: s.myRealizedPips,
      );
}

final signalsProvider = StateNotifierProvider<SignalsNotifier, SignalsState>(
  (ref) => SignalsNotifier(),
);
