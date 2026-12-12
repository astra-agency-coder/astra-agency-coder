import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/api/api_client.dart';
import '../core/api/socket_service.dart';
import '../models/models.dart';

/// Home payload: session pulse, banners, today's report.
class HomeState {
  HomeState({
    this.pulse,
    this.banners = const [],
    this.report,
    this.loading = false,
    this.error,
  });

  final SessionPulse? pulse;
  final List<PromoBanner> banners;
  final DailyReport? report;
  final bool loading;
  final String? error;

  HomeState copyWith({
    SessionPulse? pulse,
    List<PromoBanner>? banners,
    DailyReport? report,
    bool? loading,
    String? error,
    bool clearError = false,
  }) =>
      HomeState(
        pulse: pulse ?? this.pulse,
        banners: banners ?? this.banners,
        report: report ?? this.report,
        loading: loading ?? this.loading,
        error: clearError ? null : (error ?? this.error),
      );
}

class HomeNotifier extends StateNotifier<HomeState> {
  HomeNotifier() : super(HomeState()) {
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => loadPulse());
  }

  Timer? _timer;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> loadAll() async {
    state = state.copyWith(loading: true, clearError: true);
    await Future.wait([loadPulse(), loadBanners(), loadReport()]);
    state = state.copyWith(loading: false);
  }

  Future<void> loadPulse() async {
    try {
      final res = await ApiClient.instance.dio.get('/sessions/pulse');
      state = state.copyWith(
        pulse: SessionPulse.fromMap(Map<String, dynamic>.from(res.data as Map)),
      );
    } on DioException {
      // Pulse is decorative — tolerate offline.
    }
  }

  Future<void> loadBanners() async {
    try {
      final res = await ApiClient.instance.dio.get('/banners');
      final list = (Map<String, dynamic>.from(res.data as Map)['banners'] as List? ?? [])
          .map((e) => PromoBanner.fromMap(Map<String, dynamic>.from(e as Map)))
          .toList();
      state = state.copyWith(banners: list);
    } on DioException {
      // tolerate
    }
  }

  Future<void> loadReport() async {
    try {
      final res = await ApiClient.instance.dio.get('/reports/today');
      final reportMap = Map<String, dynamic>.from(res.data as Map)['report'] as Map?;
      state = state.copyWith(
        report: reportMap == null
            ? null
            : DailyReport.fromMap(Map<String, dynamic>.from(reportMap)),
      );
    } on DioException {
      // tolerate
    }
  }

  /// Downloads today's PDF (personalized + watermarked server-side) as bytes.
  Future<List<int>?> downloadReportPdf() async {
    final report = state.report;
    if (report == null) return null;
    try {
      final res = await ApiClient.instance.dio.get<List<int>>(
        '/reports/${report.id}/pdf',
        options: Options(responseType: ResponseType.bytes),
      );
      return res.data;
    } on DioException {
      return null;
    }
  }
}

final homeProvider = StateNotifierProvider<HomeNotifier, HomeState>((ref) => HomeNotifier());

/// Analyst broadcasts with live socket insertions and emoji reactions.
class BroadcastsState {
  BroadcastsState({this.items = const [], this.loading = false, this.error});

  final List<Broadcast> items;
  final bool loading;
  final String? error;

  BroadcastsState copyWith({
    List<Broadcast>? items,
    bool? loading,
    String? error,
    bool clearError = false,
  }) =>
      BroadcastsState(
        items: items ?? this.items,
        loading: loading ?? this.loading,
        error: clearError ? null : (error ?? this.error),
      );
}

class BroadcastsNotifier extends StateNotifier<BroadcastsState> {
  BroadcastsNotifier() : super(BroadcastsState()) {
    _sub = SocketService.instance.newBroadcast.listen(_onNewBroadcast);
  }

  late final StreamSubscription<Map<String, dynamic>> _sub;

  @override
  void dispose() {
    _sub.cancel();
    super.dispose();
  }

  Future<void> load() async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final res = await ApiClient.instance.dio.get('/broadcasts');
      final list = (Map<String, dynamic>.from(res.data as Map)['broadcasts'] as List? ?? [])
          .map((e) => Broadcast.fromMap(Map<String, dynamic>.from(e as Map)))
          .toList();
      state = state.copyWith(items: list, loading: false);
    } on DioException catch (e) {
      state = state.copyWith(loading: false, error: ApiClient.messageOf(e, 'تعذر تحميل الرسائل'));
    }
  }

  /// 🔥 / 👍 reaction toggle.
  Future<void> react(String broadcastId, String reaction) async {
    try {
      final res = await ApiClient.instance.dio.post('/broadcasts/$broadcastId/react', data: {'reaction': reaction});
      final data = Map<String, dynamic>.from(res.data as Map);
      state = state.copyWith(
        items: state.items.map((b) {
          if (b.id != broadcastId) return b;
          return Broadcast(
            id: b.id,
            titleAr: b.titleAr,
            titleEn: b.titleEn,
            bodyAr: b.bodyAr,
            bodyEn: b.bodyEn,
            category: b.category,
            analystName: b.analystName,
            createdAt: b.createdAt,
            fires: (data['fires'] ?? b.fires) as int,
            likes: (data['likes'] ?? b.likes) as int,
            myReaction: data['myReaction'] as String?,
          );
        }).toList(),
      );
    } on DioException {
      // tolerate
    }
  }

  void _onNewBroadcast(Map<String, dynamic> payload) {
    final b = Broadcast.fromMap(payload);
    if (state.items.any((x) => x.id == b.id)) return;
    state = state.copyWith(items: [b, ...state.items]);
  }
}

final broadcastsProvider =
    StateNotifierProvider<BroadcastsNotifier, BroadcastsState>((ref) => BroadcastsNotifier());
