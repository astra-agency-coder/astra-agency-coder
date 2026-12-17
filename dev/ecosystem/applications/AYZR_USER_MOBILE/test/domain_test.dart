import 'dart:ui' show Locale;

import 'package:ayzr_user_app/core/l10n/app_strings.dart';
import 'package:ayzr_user_app/data/models/recommendation_model.dart';
import 'package:ayzr_user_app/data/models/user_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Recommendation status mapping', () {
    test('all nine server statuses map to the state machine', () {
      expect(statusFromServer('active'), RecommendationStatus.active);
      expect(statusFromServer('tp1'), RecommendationStatus.tp1Hit);
      expect(statusFromServer('TP1_HIT'), RecommendationStatus.tp1Hit);
      expect(statusFromServer('tp2'), RecommendationStatus.tp2Hit);
      expect(statusFromServer('tp3'), RecommendationStatus.tp3Completed);
      expect(statusFromServer('completed'), RecommendationStatus.tp3Completed);
      expect(statusFromServer('sl_hit'), RecommendationStatus.slHit);
      expect(statusFromServer('closed_manual'), RecommendationStatus.closedManual);
      expect(statusFromServer('be_secured'), RecommendationStatus.beSecured);
      expect(statusFromServer('be_hit'), RecommendationStatus.beHit);
      expect(statusFromServer('safe_exit'), RecommendationStatus.beHit);
      // Unknown → active (never crashes).
      expect(statusFromServer('weird'), RecommendationStatus.active);
      expect(statusFromServer(null), RecommendationStatus.active);
    });

    test('direction mapping', () {
      expect(directionFromServer('BUY'), TradeDirection.buy);
      expect(directionFromServer('sell'), TradeDirection.sell);
      expect(directionFromServer(null), TradeDirection.buy);
    });

    RecommendationModel rec(RecommendationStatus s) => RecommendationModel(
          id: 'r1',
          symbol: 'XAUUSD',
          direction: TradeDirection.buy,
          status: s,
          createdAt: DateTime(2026),
          watermark: 'A7F3',
          likes: 129,
          registrations: 55,
        );

    test('targetsHit drives the progress component', () {
      expect(rec(RecommendationStatus.active).targetsHit, 0);
      expect(rec(RecommendationStatus.tp1Hit).targetsHit, 1);
      expect(rec(RecommendationStatus.tp2Hit).targetsHit, 2);
      expect(rec(RecommendationStatus.tp3Completed).targetsHit, 3);
      expect(rec(RecommendationStatus.beSecured).targetsHit, 0);
    });

    test('isActive covers running states only', () {
      expect(rec(RecommendationStatus.active).isActive, isTrue);
      expect(rec(RecommendationStatus.tp1Hit).isActive, isTrue);
      expect(rec(RecommendationStatus.tp2Hit).isActive, isTrue);
      expect(rec(RecommendationStatus.beSecured).isActive, isTrue);
      expect(rec(RecommendationStatus.tp3Completed).isActive, isFalse);
      expect(rec(RecommendationStatus.slHit).isActive, isFalse);
      expect(rec(RecommendationStatus.closedManual).isActive, isFalse);
      expect(rec(RecommendationStatus.beHit).isActive, isFalse);
    });

    test('fromJson tolerates missing fields', () {
      final r = RecommendationModel.fromJson({
        'id': '9',
        'direction': 'SELL',
        'status': 'tp2_hit',
        'entry': '2345.5',
        'likes': 3,
        'registrations': 1,
      });
      expect(r.symbol, 'XAUUSD'); // default symbol
      expect(r.entry, 2345.5);
      expect(r.status, RecommendationStatus.tp2Hit);
      expect(r.isLocked, isFalse);
    });
  });

  group('Tier & role mapping', () {
    test('tierFromServer covers documented tiers', () {
      expect(tierFromServer('FREE'), SubscriptionTier.free);
      expect(tierFromServer('PLUS'), SubscriptionTier.plus);
      expect(tierFromServer('PRO'), SubscriptionTier.pro);
      expect(tierFromServer('VIP'), SubscriptionTier.vip);
      expect(tierFromServer('VIP_GOLD'), SubscriptionTier.vip);
      expect(tierFromServer('VIP GOLD'), SubscriptionTier.vip);
      expect(tierFromServer('unknown'), SubscriptionTier.free);
    });

    test('roleFromServer only flags analyst accounts', () {
      expect(roleFromServer('analyst'), AccountRole.analyst);
      expect(roleFromServer('USER'), AccountRole.user);
      expect(roleFromServer(null), AccountRole.user);
    });
  });

  group('Localization parity', () {
    test('every key resolves in AR and EN (no raw key leakage)', () {
      const en = Locale('en');
      const ar = Locale('ar');
      for (final key in S.values) {
        expect(
          tr(key, en),
          isNot(equals(key.toString())),
          reason: 'missing EN translation for $key',
        );
        expect(
          tr(key, ar),
          isNot(equals(key.toString())),
          reason: 'missing AR translation for $key',
        );
      }
    });

    test('unknown locale falls back to Arabic without crashing', () {
      expect(tr(S.appName, const Locale('xx')), 'AYZR FX');
    });
  });
}
