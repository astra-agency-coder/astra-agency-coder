import 'package:ayzr_analyst_app/core/l10n/localization_controller.dart';
import 'package:ayzr_analyst_app/core/theme/app_theme.dart';
import 'package:ayzr_analyst_app/core/theme/design_tokens.dart';
import 'package:ayzr_analyst_app/core/theme/theme_controller.dart';
import 'package:ayzr_analyst_app/data/models/models.dart';
import 'package:ayzr_analyst_app/features/channel/widgets/analyst_signal_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

AnalystRecommendation rec(RecommendationStatus s, {bool sell = false}) =>
    AnalystRecommendation(
      id: 'r1',
      symbol: 'XAUUSD',
      direction: sell ? TradeDirection.sell : TradeDirection.buy,
      status: s,
      createdAt: DateTime(2026, 1, 1, 14, 32),
      watermark: 'A7F3',
      likes: 129,
      registrations: 55,
      audiences: [AudienceSegment.vipGold],
      entry: 2345,
      tp1: 2357,
      tp2: 2368,
      tp3: 2379,
      stopLoss: 2338,
      securedAt: 2345,
      lastHitPips: 120,
    );

Widget harness({required bool dark, required Widget child}) => MultiProvider(
      providers: [
        ChangeNotifierProvider<ThemeController>.value(value: ThemeController()),
        ChangeNotifierProvider<LocalizationController>.value(
            value: LocalizationController()),
      ],
      child: MaterialApp(
        theme: dark ? AppTheme.dark() : AppTheme.light(),
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    );

void main() {
  group('AnalystSignalCard — all states × both themes', () {
    final cases = <(String, RecommendationStatus, bool)>[
      ('BUY active', RecommendationStatus.active, false),
      ('SELL active', RecommendationStatus.active, true),
      ('TP1 hit', RecommendationStatus.tp1Hit, false),
      ('TP2 hit', RecommendationStatus.tp2Hit, false),
      ('TP3 completed', RecommendationStatus.tp3Completed, false),
      ('SL hit', RecommendationStatus.slHit, false),
      ('closed manual', RecommendationStatus.closedManual, false),
      ('BE secured', RecommendationStatus.beSecured, false),
      ('BE hit', RecommendationStatus.beHit, false),
    ];

    for (final dark in [true, false]) {
      for (final (name, status, sell) in cases) {
        testWidgets('$name (${dark ? 'dark' : 'light'}) renders values',
            (tester) async {
          await tester.pumpWidget(harness(
            dark: dark,
            child: AnalystSignalCard(rec: rec(status, sell: sell)),
          ));
          await tester.pumpAndSettle();

          expect(find.text('2345.00'), findsWidgets); // entry (+ secured)
          expect(find.text('2338.00'), findsOneWidget); // SL
          expect(find.text('TP1'), findsOneWidget);
          expect(find.text('TP2'), findsOneWidget);
          expect(find.text('TP3'), findsOneWidget);
          expect(find.textContaining('A7F3'), findsOneWidget); // watermark
          expect(find.textContaining('129'), findsWidgets); // likes
          expect(find.textContaining('55'), findsOneWidget); // registrations
        });
      }
    }

    testWidgets('TP1 hit shows pips banner (approved A01)', (tester) async {
      await tester.pumpWidget(harness(
        dark: true,
        child: AnalystSignalCard(rec: rec(RecommendationStatus.tp1Hit)),
      ));
      await tester.pumpAndSettle();
      expect(find.text('+120 pips'), findsOneWidget);
    });

    testWidgets('secured state shows secured row (approved card anatomy)',
        (tester) async {
      await tester.pumpWidget(harness(
        dark: true,
        child: AnalystSignalCard(rec: rec(RecommendationStatus.beSecured)),
      ));
      await tester.pumpAndSettle();
      expect(find.textContaining('نقل وقف الخسارة'), findsOneWidget);
    });
  });

  group('Theme tokens', () {
    test('dark theme carries the approved palette', () {
      final c = AppTheme.dark().extension<AyzrColors>()!;
      expect(c.isDark, isTrue);
      expect(c.primary, const Color(0xFF1677FF));
      expect(c.bgScreen, const Color(0xFF0B1220));
    });

    test('light theme is a real daylight palette', () {
      final c = AppTheme.light().extension<AyzrColors>()!;
      expect(c.isDark, isFalse);
      expect(c.bgScreen, const Color(0xFFF4F7FC));
      expect(c.primary, const Color(0xFF1268E8));
    });
  });
}
