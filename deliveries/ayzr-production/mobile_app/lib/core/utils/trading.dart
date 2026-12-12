import 'dart:convert';

import 'package:crypto/crypto.dart';

/// AYZR trading math — mirrors the backend (common/utils/trading.util.ts)
/// exactly so the in-app calculator never disagrees with the server.
class Trading {
  static const Map<String, double> _pipFactors = {
    'XAUUSD': 0.10, // Gold: 1 pip = $0.10 → $10.50 move = 105 pips
    'XAGUSD': 0.01,
    'BTCUSD': 1,
    'ETHUSD': 1,
    'EURUSD': 0.0001,
    'GBPUSD': 0.0001,
    'USDJPY': 0.01,
  };

  static const Map<String, double> _contractSizes = {
    'XAUUSD': 100, // 100 oz per lot → $1.00 move = $100 per lot
    'XAGUSD': 5000,
    'BTCUSD': 1,
    'ETHUSD': 1,
    'EURUSD': 100000,
    'GBPUSD': 100000,
    'USDJPY': 100000,
  };

  static double pipFactor(String symbol) =>
      _pipFactors[symbol.toUpperCase()] ?? 0.0001;

  static double contractSize(String symbol) =>
      _contractSizes[symbol.toUpperCase()] ?? 100000;

  static int pipsBetween(String symbol, double from, double to) =>
      ((to - from) / pipFactor(symbol)).round();

  static int pipsForDirection(
      String symbol, String direction, double entry, double level) {
    final raw = pipsBetween(symbol, entry, level);
    return direction.toUpperCase() == 'BUY' ? raw : -raw;
  }

  /// Smart Risk & Lot-Size Calculator result.
  static Map<String, double> calculateLot({
    required String symbol,
    required double balance,
    required double riskPercent,
    required double entryPrice,
    required double slPrice,
  }) {
    final slDistance = (entryPrice - slPrice).abs();
    if (balance <= 0 || riskPercent <= 0 || slDistance <= 0) {
      return {
        'riskAmount': 0,
        'slDistance': _round2(slDistance),
        'slPips': 0,
        'lotSize': 0,
        'lossAtSl': 0,
      };
    }
    final riskAmount = balance * riskPercent / 100;
    final lossPerLot = slDistance * contractSize(symbol);
    final rawLots = riskAmount / lossPerLot;
    // Broker micro-lot step (0.01), floor at 0.01 when affordable.
    final stepped = (rawLots * 100).truncateToDouble() / 100;
    final lotSize = stepped < 0.01 ? 0.01 : stepped;
    return {
      'riskAmount': _round2(riskAmount),
      'slDistance': _round2(slDistance),
      'slPips': (slDistance / pipFactor(symbol)).roundToDouble(),
      'lotSize': lotSize,
      'lossAtSl': _round2(lotSize * lossPerLot),
    };
  }

  static double _round2(double n) => (n * 100).roundToDouble() / 100;
}

/// Anti-leak watermark: short HMAC hash shown subtly on VIP cards & PDFs.
class Watermark {
  /// Deterministic 6-char hash — replace `salt` with the same value as the
  /// backend WATERMARK_SALT for consistent IDs (optional; local hash works too).
  static String shortHash(String userId, {String salt = 'ayzr-local'}) {
    final key = utf8.encode(salt);
    final bytes = utf8.encode(userId);
    final hmacSha256 = Hmac(sha256, key);
    final digest = hmacSha256.convert(bytes).toString();
    return digest.substring(0, 6).toUpperCase();
  }
}

/// Gold market session pulse — mirrors backend SessionsService (UTC windows).
class GoldSession {
  static const Map<String, List<String>> _names = {
    'london_ny_overlap': ['تداخل نيويورك — ذروة سيولة الذهب', 'NY Overlap — Peak Gold Liquidity'],
    'london': ['جلسة لندن', 'London Session'],
    'new_york': ['جلسة نيويورك', 'New York Session'],
    'asian': ['الجلسة الآسيوية', 'Asian Session'],
    'sydney': ['جلسة سيدني', 'Sydney Session'],
    'closed': ['السوق مغلق — عطلة نهاية الأسبوع', 'Market Closed — Weekend'],
  };

  /// Returns [key, arName, enName, isPeak(0/1)] for the current UTC moment.
  static List<String> current(DateTime nowUtc) {
    final utc = nowUtc.toUtc();
    final day = utc.weekday; // 1=Mon..7=Sun
    final hours = utc.hour + utc.minute / 60.0;

    if ((day == 5 && hours >= 21) || day == 6 || (day == 7 && hours < 22)) {
      return ['closed', ..._names['closed']!, '0'];
    }
    bool inWindow(int start, int end) =>
        start <= end ? hours >= start && hours < end : hours >= start || hours < end;

    if (inWindow(12, 16)) {
      return ['london_ny_overlap', ..._names['london_ny_overlap']!, '1'];
    }
    if (inWindow(7, 16)) return ['london', ..._names['london']!, '0'];
    if (inWindow(12, 21)) return ['new_york', ..._names['new_york']!, '0'];
    if (inWindow(0, 9)) return ['asian', ..._names['asian']!, '0'];
    return ['sydney', ..._names['sydney']!, '0'];
  }
}
