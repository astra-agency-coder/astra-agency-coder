import 'package:intl/intl.dart';

/// Formatting helpers for the staff console.
///
/// Financial values and identifiers (IDs, TXIDs, money) are rendered LTR
/// even inside the RTL Arabic UI — callers wrap them via [ltr] helpers in
/// widgets. Never re-format a TXID or ID (no truncation without UI affordance).
abstract final class Fmt {
  static final NumberFormat _intFmt = NumberFormat.decimalPattern('en');
  static final DateFormat _dateFmt = DateFormat('yyyy-MM-dd');
  static final DateFormat _dateTimeFmt = DateFormat('yyyy-MM-dd HH:mm');

  static String count(dynamic n) {
    final v = n is num ? n : num.tryParse('$n') ?? 0;
    return _intFmt.format(v);
  }

  /// Crypto/USD amounts with sensible precision per currency.
  static String amount(num v, String currency) {
    final cur = currency.trim().toUpperCase();
    final isFiat = cur == 'USD' || cur == 'EUR';
    final precision = isFiat ? 2 : (v.abs() < 1 ? 6 : 4);
    return NumberFormat.currency(
            symbol: '', decimalDigits: precision, locale: 'en')
        .format(v);
  }

  static String moneyCompact(num v) {
    if (v.abs() >= 1000000) return '${_trim(v / 1000000)}M';
    if (v.abs() >= 1000) return '${_trim(v / 1000)}K';
    return _trim(v);
  }

  static String _trim(num v) =>
      v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(1);

  static String date(DateTime? d) =>
      d == null ? '—' : _dateFmt.format(d.toLocal());

  static String dateTime(DateTime? d) =>
      d == null ? '—' : _dateTimeFmt.format(d.toLocal());

  /// Relative Arabic time used in lists/notifications.
  static String timeAgoAr(DateTime? d) {
    if (d == null) return '—';
    final diff = DateTime.now().difference(d.toLocal());
    if (diff.inSeconds < 60) return 'الآن';
    if (diff.inMinutes < 60) return 'قبل ${diff.inMinutes} د';
    if (diff.inHours < 24) return 'قبل ${diff.inHours} س';
    if (diff.inDays < 30) return 'قبل ${diff.inDays} يوم';
    return _dateFmt.format(d.toLocal());
  }

  /// Days remaining until expiry (negative = expired).
  static int daysUntil(DateTime? expiry) {
    if (expiry == null) return 0;
    return expiry.toLocal().difference(DateTime.now()).inDays;
  }

  /// Shorten a long TXID for a list row (keeps both ends verbatim).
  static String txShort(String txid) {
    if (txid.length <= 14) return txid;
    return '${txid.substring(0, 8)}…${txid.substring(txid.length - 4)}';
  }
}

/// Validation helpers for staff forms.
abstract final class V {
  static bool email(String v) =>
      RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(v.trim());
  static bool notEmpty(String? v) => v != null && v.trim().isNotEmpty;
  static bool mfaCode(String v) =>
      RegExp(r'^\d{6}$').hasMatch(v.trim());
  static bool months(String v) =>
      int.tryParse(v.trim()) != null && int.parse(v.trim()) > 0;
}
