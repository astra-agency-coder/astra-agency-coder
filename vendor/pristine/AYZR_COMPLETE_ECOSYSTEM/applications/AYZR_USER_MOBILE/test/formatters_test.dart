import 'package:ayzr_user_app/core/utils/formatters.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('Formatters', () {
    test('price — fixed 2 decimals, LTR-safe', () {
      expect(Formatters.price(2345.0), '2345.00');
      expect(Formatters.price(2338), '2338.00');
      expect(Formatters.price(12.345), '12.35'); // rounded
      expect(Formatters.price(null), '—');
    });

    test('grouped — thousands separators', () {
      expect(Formatters.grouped(24800), '24,800');
      expect(Formatters.grouped(24800, suffix: '+'), '24,800+');
      expect(Formatters.grouped(999), '999');
    });

    test('compactMoney — K/M compaction', () {
      expect(Formatters.compactMoney(2400000), r'$2.4M+');
      expect(Formatters.compactMoney(1000000), r'$1M+');
      expect(Formatters.compactMoney(5000), r'$5K+');
    });

    test('pips — signed', () {
      expect(Formatters.pips(120), '+120');
      expect(Formatters.pips(-38), '-38');
    });

    test('countdown — HH:mm:ss padded', () {
      expect(Formatters.countdown(const Duration(hours: 2, minutes: 14, seconds: 36)), '02:14:36');
      expect(Formatters.countdown(const Duration(seconds: 5)), '00:00:05');
      expect(Formatters.countdown(const Duration(seconds: -10)), '00:00:00');
    });

    test('percent — trims trailing zero', () {
      expect(Formatters.percent(12.5), '12.5%');
      expect(Formatters.percent(68), '68%');
    });
  });

  group('LotCalculator', () {
    test('recommended lot — risk-based sizing', () {
      // balance 10,000, risk 1% = 100 USD; entry 2345, SL 2338 → 7$ distance
      // = 700 pips; value per pip per lot = 1 USD → lot = 100/700 ≈ 0.14
      final lot = LotCalculator.recommendedLot(
        balance: 10000,
        riskPercent: 1,
        entry: 2345,
        stopLoss: 2338,
      );
      expect(lot, 0.14);
    });

    test('never exceeds requested risk (floor rounding)', () {
      final lot = LotCalculator.recommendedLot(
        balance: 5000,
        riskPercent: 2,
        entry: 2345.00,
        stopLoss: 2344.50,
      );
      // 100 USD risk, 50 pips → exactly 2.0 lots
      expect(lot, 2.0);
    });

    test('invalid inputs return null', () {
      expect(
        LotCalculator.recommendedLot(
            balance: 0, riskPercent: 1, entry: 1, stopLoss: 2),
        isNull,
      );
      expect(
        LotCalculator.recommendedLot(
            balance: 100, riskPercent: 0, entry: 1, stopLoss: 2),
        isNull,
      );
      expect(
        LotCalculator.recommendedLot(
            balance: 100, riskPercent: 101, entry: 1, stopLoss: 2),
        isNull,
      );
      expect(
        LotCalculator.recommendedLot(
            balance: 100, riskPercent: 1, entry: 5, stopLoss: 5),
        isNull,
      );
    });
  });
}
