import 'package:ayzr_user_app/core/network/api_client.dart';
import 'package:ayzr_user_app/core/network/socket_service.dart';
import 'package:ayzr_user_app/data/models/recommendation_model.dart';
import 'package:ayzr_user_app/data/repositories/repositories.dart';
import 'package:ayzr_user_app/features/signals/signals_controller.dart';
import 'package:flutter_test/flutter_test.dart';

RecommendationModel rec({
  required String id,
  RecommendationStatus status = RecommendationStatus.active,
  double entry = 2345,
  double tp1 = 2357,
  double? tp2,
  double? tp3,
  double sl = 2338,
  String note = '',
  bool linked = false,
}) =>
    RecommendationModel(
      id: id,
      symbol: 'XAUUSD',
      direction: TradeDirection.buy,
      status: status,
      createdAt: DateTime(2026, 1, 1, 14, 32),
      watermark: 'A7F3',
      likes: 5,
      registrations: 2,
      entry: entry,
      tp1: tp1,
      tp2: tp2,
      tp3: tp3,
      stopLoss: sl,
      note: note.isEmpty ? null : note,
      isLinkedCopy: linked,
    );

void main() {
  late SignalsController c;
  setUp(() {
    c = SignalsController(
      RecommendationsRepository(ApiClient()),
      SocketService(),
    );
  });

  test('status-only update keeps a single feed entry (no linked copy)', () {
    c.items = [rec(id: 'r1')];
    c.debugApplyUpdate(rec(id: 'r1', status: RecommendationStatus.tp1Hit));
    expect(c.items.length, 1);
    expect(c.items.first.status, RecommendationStatus.tp1Hit);
    expect(c.items.first.isLinkedCopy, isFalse);
  });

  test('content edit re-surfaces the signal at the top as a linked copy',
      () {
    c.items = [rec(id: 'r1'), rec(id: 'r0', entry: 100, tp1: 110, sl: 95)];
    // The analyst edited entry/TP1/SL of r1.
    c.debugApplyUpdate(
        rec(id: 'r1', entry: 2350, tp1: 2362, sl: 2340));
    expect(c.items.length, 3);
    // The fresh linked copy is the LAST item = top of the chat-style feed.
    final top = c.items.last;
    expect(top.id, 'r1');
    expect(top.isLinkedCopy, isTrue);
    expect(top.entry, 2350);
    // The original stays in place below, also updated by the server payload.
    final original = c.items.first;
    expect(original.id, 'r1');
    expect(original.isLinkedCopy, isFalse);
    expect(original.entry, 2350);
  });

  test('a note-only edit counts as an edit', () {
    c.items = [rec(id: 'r2')];
    c.debugApplyUpdate(rec(id: 'r2', note: 'الهدف الثاني قريب'));
    expect(c.items.length, 2);
    expect(c.items.last.isLinkedCopy, isTrue);
  });

  test('subsequent status hits update BOTH copies in sync', () {
    c.items = [rec(id: 'r1')];
    c.debugApplyUpdate(rec(id: 'r1', entry: 2350, tp1: 2362, sl: 2340));
    expect(c.items.length, 2);
    c.debugApplyUpdate(rec(id: 'r1', entry: 2350, tp1: 2362, sl: 2340,
        status: RecommendationStatus.tp1Hit));
    expect(c.items.length, 2);
    expect(c.items.every((r) => r.status == RecommendationStatus.tp1Hit),
        isTrue);
  });
}
