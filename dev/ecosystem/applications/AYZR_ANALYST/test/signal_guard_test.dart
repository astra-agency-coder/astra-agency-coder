import 'package:ayzr_analyst_app/data/models/models.dart';
import 'package:ayzr_analyst_app/data/models/signal_guard.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('SignalActionGuard — allowed actions per state (A06)', () {
    test('active allows TP1 + secure + edit + boost + SL + close', () {
      final a = SignalActionGuard.allowed(RecommendationStatus.active);
      expect(a.contains(SignalAction.hitTp1), isTrue);
      expect(a.contains(SignalAction.hitTp2), isFalse); // no state skipping
      expect(a.contains(SignalAction.secureTrade), isTrue);
      expect(a.contains(SignalAction.editTargets), isTrue);
      expect(a.contains(SignalAction.boostCounters), isTrue);
      expect(a.contains(SignalAction.hitSl), isTrue);
      expect(a.contains(SignalAction.closeManual), isTrue);
    });

    test('tp1 allows TP2 but not TP1 again', () {
      final a = SignalActionGuard.allowed(RecommendationStatus.tp1Hit);
      expect(a.contains(SignalAction.hitTp2), isTrue);
      expect(a.contains(SignalAction.hitTp1), isFalse);
    });

    test('tp2 allows TP3', () {
      final a = SignalActionGuard.allowed(RecommendationStatus.tp2Hit);
      expect(a.contains(SignalAction.hitTp3), isTrue);
      expect(a.contains(SignalAction.hitTp2), isFalse);
    });

    test('terminal states disable everything', () {
      for (final s in [
        RecommendationStatus.tp3Completed,
        RecommendationStatus.slHit,
        RecommendationStatus.closedManual,
        RecommendationStatus.beHit,
      ]) {
        expect(SignalActionGuard.allowed(s), isEmpty, reason: s.toString());
      }
    });

    test('apply maps actions to resulting states', () {
      expect(
        SignalActionGuard.apply(RecommendationStatus.active, SignalAction.hitTp1),
        RecommendationStatus.tp1Hit,
      );
      expect(
        SignalActionGuard.apply(
            RecommendationStatus.tp2Hit, SignalAction.hitTp3),
        RecommendationStatus.tp3Completed,
      );
      expect(
        SignalActionGuard.apply(
            RecommendationStatus.active, SignalAction.secureTrade),
        RecommendationStatus.beSecured,
      );
      expect(
        SignalActionGuard.apply(
            RecommendationStatus.active, SignalAction.hitSl),
        RecommendationStatus.slHit,
      );
      expect(
        SignalActionGuard.apply(
            RecommendationStatus.tp1Hit, SignalAction.editTargets),
        RecommendationStatus.tp1Hit, // non-state action keeps state
      );
    });

    test('logical transition order guard', () {
      expect(
        SignalActionGuard.isLogicalTransition(
            RecommendationStatus.active, SignalAction.hitTp2),
        isFalse,
      );
      expect(
        SignalActionGuard.isLogicalTransition(
            RecommendationStatus.tp1Hit, SignalAction.hitTp2),
        isTrue,
      );
    });
  });

  group('SignalValidator — BUY/SELL price-order rules (A02)', () {
    test('BUY rules', () {
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy,
            entry: 2345,
            tp1: 2357,
            stopLoss: 2338),
        isNull,
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy,
            entry: 2345,
            tp1: 2340, // below entry
            stopLoss: 2338),
        'valBuyTp1AboveEntry',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy,
            entry: 2345,
            tp1: 2357,
            tp2: 2350, // below TP1
            stopLoss: 2338),
        'valBuyTp2AboveTp1',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy,
            entry: 2345,
            tp1: 2357,
            tp2: 2368,
            tp3: 2360, // below TP2
            stopLoss: 2338),
        'valBuyTp3AboveTp2',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy,
            entry: 2345,
            tp1: 2357,
            stopLoss: 2350), // above entry
        'valBuySlBelowEntry',
      );
    });

    test('SELL rules', () {
      expect(
        SignalValidator.validate(
            direction: TradeDirection.sell,
            entry: 2345,
            tp1: 2333,
            stopLoss: 2357),
        isNull,
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.sell,
            entry: 2345,
            tp1: 2350, // above entry
            stopLoss: 2357),
        'valSellTp1BelowEntry',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.sell,
            entry: 2345,
            tp1: 2333,
            tp2: 2340, // above TP1
            stopLoss: 2357),
        'valSellTp2BelowTp1',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.sell,
            entry: 2345,
            tp1: 2333,
            stopLoss: 2340), // below entry
        'valSellSlAboveEntry',
      );
    });

    test('required fields', () {
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy, entry: null, tp1: 1, stopLoss: 1),
        'valEntryRequired',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy, entry: 1, tp1: null, stopLoss: 1),
        'valTp1Required',
      );
      expect(
        SignalValidator.validate(
            direction: TradeDirection.buy, entry: 1, tp1: 1, stopLoss: null),
        'valSlRequired',
      );
    });
  });

  group('Model parsing', () {
    test('statusFromServer maps all nine states', () {
      expect(statusFromServer('active'), RecommendationStatus.active);
      expect(statusFromServer('tp1_hit'), RecommendationStatus.tp1Hit);
      expect(statusFromServer('tp2'), RecommendationStatus.tp2Hit);
      expect(statusFromServer('completed'), RecommendationStatus.tp3Completed);
      expect(statusFromServer('sl_hit'), RecommendationStatus.slHit);
      expect(statusFromServer('closed_manual'), RecommendationStatus.closedManual);
      expect(statusFromServer('be_secured'), RecommendationStatus.beSecured);
      expect(statusFromServer('be_hit'), RecommendationStatus.beHit);
      expect(statusFromServer('unknown'), RecommendationStatus.active);
    });

    test('audience mapping — Free/Pro/VIP Gold only (no invented tiers)', () {
      expect(audienceFromServer('free'), AudienceSegment.free);
      expect(audienceFromServer('PRO'), AudienceSegment.pro);
      expect(audienceFromServer('VIP_GOLD'), AudienceSegment.vipGold);
      expect(audienceFromServer('gold'), AudienceSegment.vipGold);
    });

    test('roleFromServer routes only analysts', () {
      expect(roleFromServer('analyst'), AccountRole.analyst);
      expect(roleFromServer('user'), AccountRole.trader);
    });

    test('ChannelItem.fromJson detects message vs recommendation', () {
      final msg = ChannelItem.fromJson({
        'id': 'm1',
        'type': 'message',
        'text': 'أهلاً بالمشتركين',
        'audiences': ['FREE', 'PRO'],
        'created_at': '2026-01-01T13:58:00Z',
      });
      expect(msg.isMessage, isTrue);
      expect(msg.audiences.length, 2);

      final recItem = ChannelItem.fromJson({
        'id': 'r1',
        'type': 'recommendation',
        'direction': 'BUY',
        'status': 'tp1_hit',
        'entry': 2345,
        'symbol': 'XAUUSD',
      });
      expect(recItem.isMessage, isFalse);
      expect(recItem.recommendation!.targetsHit, 1);
    });

    test('ConversationModel initials', () {
      final c = ConversationModel.fromJson({
        'id': 'c1',
        'subscriber_name': 'عمر الحمادي',
        'unread': 3,
        'last_message': 'شكراً',
      });
      expect(c.unreadCount, 3);
      expect(c.initials.isNotEmpty, isTrue);
    });
  });
}
