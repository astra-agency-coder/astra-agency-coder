import 'package:ayzr_user_app/core/l10n/localization_controller.dart';
import 'package:ayzr_user_app/core/theme/app_theme.dart';
import 'package:ayzr_user_app/core/theme/theme_controller.dart';
import 'package:ayzr_user_app/data/models/recommendation_model.dart';
import 'package:ayzr_user_app/data/models/user_model.dart';
import 'package:ayzr_user_app/features/signals/widgets/recommendation_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

void main() {
  group('RecommendationCard — all states render in both themes', () {
    final cases = <(String, RecommendationStatus, bool)>[
      ('BUY active', RecommendationStatus.active, false),
      ('SELL active', RecommendationStatus.active, true),
      ('TP1', RecommendationStatus.tp1Hit, false),
      ('TP2', RecommendationStatus.tp2Hit, false),
      ('TP3 completed', RecommendationStatus.tp3Completed, false),
      ('SL hit', RecommendationStatus.slHit, false),
      ('closed manual', RecommendationStatus.closedManual, false),
      ('BE secured', RecommendationStatus.beSecured, false),
      ('BE hit', RecommendationStatus.beHit, false),
    ];

    RecommendationModel rec(RecommendationStatus s, {bool sell = false}) =>
        RecommendationModel(
          id: '1',
          symbol: 'XAUUSD',
          direction: sell ? TradeDirection.sell : TradeDirection.buy,
          status: s,
          createdAt: DateTime(2026, 1, 1, 14, 32),
          watermark: 'A7F3',
          likes: 129,
          registrations: 55,
          entry: 2345,
          tp1: 2357,
          tp2: 2368,
          tp3: 2379,
          stopLoss: 2338,
          securedAt: 2345,
          audience: SubscriptionTier.vip,
        );

    Widget harness({required bool dark, required Widget child}) =>
        MultiProvider(
          providers: [
            ChangeNotifierProvider<ThemeController>.value(
                value: ThemeController()),
            ChangeNotifierProvider<LocalizationController>.value(
                value: LocalizationController()),
          ],
          child: MaterialApp(
            theme: dark ? AppTheme.dark() : AppTheme.light(),
            home: Scaffold(
              body: SingleChildScrollView(child: child),
            ),
          ),
        );

    for (final dark in [true, false]) {
      for (final (name, status, sell) in cases) {
        testWidgets('$name (${dark ? 'dark' : 'light'}) renders approved values',
            (tester) async {
          await tester.pumpWidget(harness(
            dark: dark,
            child: RecommendationCard(rec: rec(status, sell: sell)),
          ));
          await tester.pumpAndSettle();

          // Entry price; in BE secured state the secured price row repeats it.
          expect(find.text('2345.00'), findsWidgets);
          expect(find.text('2338.00'), findsOneWidget); // stop loss
          expect(find.text('TP1'), findsOneWidget);
          expect(find.text('TP2'), findsOneWidget);
          expect(find.text('TP3'), findsOneWidget);
          expect(find.textContaining('129'), findsOneWidget); // likes
          expect(find.textContaining('55'), findsOneWidget); // registrations
          expect(find.textContaining('XAUUSD'), findsOneWidget);
          expect(find.textContaining('A7F3'), findsOneWidget); // watermark
        });
      }
    }

    testWidgets('state banner appears for SL hit but not for active',
        (tester) async {
      await tester.pumpWidget(harness(
        dark: true,
        child: RecommendationCard(rec: rec(RecommendationStatus.slHit)),
      ));
      await tester.pumpAndSettle();
      expect(find.text('ضرب وقف الخسارة'), findsNWidgets(2)); // pill + banner

      await tester.pumpWidget(harness(
        dark: true,
        child: RecommendationCard(rec: rec(RecommendationStatus.active)),
      ));
      await tester.pumpAndSettle();
      expect(find.text('نشطة'), findsOneWidget);
    });
  });
}
