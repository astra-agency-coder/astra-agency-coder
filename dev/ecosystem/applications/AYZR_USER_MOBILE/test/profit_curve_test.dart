import 'package:ayzr_user_app/core/l10n/localization_controller.dart';
import 'package:ayzr_user_app/core/theme/app_theme.dart';
import 'package:ayzr_user_app/core/theme/theme_controller.dart';
import 'package:ayzr_user_app/core/widgets/profit_curve_chart.dart';
import 'package:ayzr_user_app/data/models/common_models.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

void main() {
  PastTrade trade(double pips) =>
      PastTrade(symbol: 'XAUUSD', direction: pips >= 0, pips: pips);

  Widget harness(List<PastTrade> trades) => MultiProvider(
        providers: [
          ChangeNotifierProvider<ThemeController>.value(value: ThemeController()),
          ChangeNotifierProvider<LocalizationController>.value(
              value: LocalizationController()),
        ],
        child: MaterialApp(
          theme: AppTheme.dark(),
          home: Scaffold(
            body: SingleChildScrollView(
              child: ProfitCurveChart(trades: trades),
            ),
          ),
        ),
      );

  testWidgets('renders the neon curve with trades in both themes',
      (tester) async {
    for (final dark in [true, false]) {
      await tester.pumpWidget(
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
              body: SingleChildScrollView(
                child: ProfitCurveChart(
                    trades: [trade(120), trade(-40), trade(200), trade(85)]),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('profit-curve-paint')), findsOneWidget);
    }
  });

  testWidgets('empty trades render nothing (no invented data)',
      (tester) async {
    await tester.pumpWidget(harness(const []));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('profit-curve-paint')), findsNothing);
  });
}
