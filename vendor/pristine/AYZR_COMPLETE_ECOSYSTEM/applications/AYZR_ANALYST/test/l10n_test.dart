import 'dart:ui' show Locale;

import 'package:ayzr_analyst_app/core/l10n/app_strings.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('AR/EN full key parity — no raw key leakage', () {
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

  test('unknown locale falls back to Arabic', () {
    expect(tr(S.appName, const Locale('xx')), 'AYZR Analyst');
  });
}
