/// Number/price/time formatting. Money, symbols, IDs and times stay LTR even
/// inside Arabic RTL screens (brief 2.5).
abstract final class Formatters {
  /// `2345.0` → `2345.00` — always LTR, fixed 2 decimals, no grouping
  /// (matches the approved card reference exactly).
  static String price(num? v, {int digits = 2}) {
    if (v == null) return '—';
    return v.toStringAsFixed(digits);
  }

  /// `24800` → `24,800+` (stats card uses grouping + trailing plus).
  static String grouped(num v, {String suffix = ''}) {
    final s = v.toStringAsFixed(v.truncateToDouble() == v ? 0 : 2);
    final parts = <String>[];
    for (int i = s.length; i > 0; i -= 3) {
      final start = (i - 3).clamp(0, s.length);
      parts.insert(0, s.substring(start, i));
    }
    return '${parts.join(',')}$suffix';
  }

  /// `$2.4M+` style compact money used by the platform stats card.
  static String compactMoney(num v) {
    if (v >= 1000000) {
      final m = v / 1000000;
      return '\$${m % 1 == 0 ? m.toStringAsFixed(0) : m.toStringAsFixed(1)}M+';
    }
    if (v >= 1000) {
      final k = v / 1000;
      return '\$${k % 1 == 0 ? k.toStringAsFixed(0) : k.toStringAsFixed(1)}K+';
    }
    return '\$${grouped(v)}';
  }

  /// Signed pips: `+120` / `-38`.
  static String pips(num v) => '${v >= 0 ? '+' : ''}${v.toStringAsFixed(0)}';

  /// `HH:mm` in 24h, rendered LTR.
  static String timeOfDay(DateTime dt) =>
      '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';

  /// `2027-01-01` renewal date, LTR.
  static String dateYMD(DateTime dt) =>
      '${dt.year.toString().padLeft(4, '0')}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  /// `02:14:36` countdown for the upcoming-news strip.
  static String countdown(Duration d) {
    if (d.isNegative) return '00:00:00';
    final h = d.inHours;
    final m = d.inMinutes.remainder(60);
    final s = d.inSeconds.remainder(60);
    return '${h.toString().padLeft(2, '0')}:'
        '${m.toString().padLeft(2, '0')}:'
        '${s.toString().padLeft(2, '0')}';
  }

  /// Percentage `12.5%` / `68%`.
  static String percent(num v) =>
      '${v % 1 == 0 ? v.toStringAsFixed(0) : v.toStringAsFixed(1)}%';
}

/// Lot calculator core math (also covered by unit tests).
abstract final class LotCalculator {
  /// Standard gold contract: 1.0 lot = 100 oz → 1 pip (0.01) ≈ \$1 per 0.01 lot.
  static const double contractSizeOunces = 100;
  static const double pipSize = 0.01;

  /// Returns null when inputs are invalid.
  static double? recommendedLot({
    required double balance,
    required double riskPercent,
    required double entry,
    required double stopLoss,
  }) {
    if (balance <= 0 || riskPercent <= 0 || riskPercent > 100) return null;
    final distance = (entry - stopLoss).abs();
    if (distance <= 0) return null;
    final riskAmount = balance * riskPercent / 100;
    final pips = distance / pipSize;
    final valuePerPipPerLot = pipSize * contractSizeOunces;
    final lots = riskAmount / (pips * valuePerPipPerLot);
    if (!lots.isFinite || lots <= 0) return null;
    // Round down to 2 decimals — never expose more risk than requested.
    return (lots * 100).floorToDouble() / 100;
  }
}
