import 'package:flutter/material.dart';

/// AYZR approved visual identity (01_Approved_UI_References).
///
/// Dark mode (default): deep obsidian slate `#0B1118`, elevated glassmorphic
/// dark cards `#131C26`, brushed metallic champagne gold `#D4AF37`/`#F3C65F`,
/// emerald for BUY & TP hits `#10B981`, crimson for SELL & SL `#EF4444`.
///
/// Strict rule: NO garish solid-yellow buttons — dark glass containers with
/// metallic gold borders, subtle gold glows, clean emerald/crimson pills.
class AyzrColors {
  // Dark (default)
  static const Color obsidian = Color(0xFF0B1118);
  static const Color glassDark = Color(0xFF131C26);
  static const Color glassDarkHover = Color(0xFF18232F);
  static const Color gold = Color(0xFFD4AF37);
  static const Color goldBright = Color(0xFFF3C65F);
  static const Color goldDeep = Color(0xFFA8842C);
  static const Color emerald = Color(0xFF10B981);
  static const Color crimson = Color(0xFFEF4444);
  static const Color textDark = Color(0xFFF8FAFC);
  static const Color textMutedDark = Color(0xFF94A3B8);

  // Light
  static const Color alabaster = Color(0xFFF8FAFC);
  static const Color cardLight = Color(0xFFFFFFFF);
  static const Color slateInk = Color(0xFF0F172A);
  static const Color textMutedLight = Color(0xFF64748B);

  static const Color buyGreen = emerald;
  static const Color sellRed = crimson;
}

class AyzrTheme {
  static ThemeData dark() {
    const scheme = ColorScheme.dark(
      primary: AyzrColors.gold,
      secondary: AyzrColors.emerald,
      error: AyzrColors.crimson,
      surface: AyzrColors.glassDark,
      onPrimary: AyzrColors.obsidian,
      onSurface: AyzrColors.textDark,
    );
    final base = ThemeData.dark(useMaterial3: true).copyWith(colorScheme: scheme);
    return base.copyWith(
      scaffoldBackgroundColor: AyzrColors.obsidian,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        foregroundColor: AyzrColors.textDark,
      ),
      cardTheme: CardThemeData(
        color: AyzrColors.glassDark,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      ),
      dividerColor: Colors.white.withValues(alpha: 0.06),
      textTheme: base.textTheme.apply(
        bodyColor: AyzrColors.textDark,
        displayColor: AyzrColors.textDark,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AyzrColors.obsidian,
        hintStyle: TextStyle(color: AyzrColors.textMutedDark),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: _inputBorder(),
        enabledBorder: _inputBorder(),
        focusedBorder: _inputBorder(AyzrColors.gold.withValues(alpha: 0.55)),
      ),
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        backgroundColor: AyzrColors.glassDark,
        selectedItemColor: AyzrColors.goldBright,
        unselectedItemColor: AyzrColors.textMutedDark,
        type: BottomNavigationBarType.fixed,
        elevation: 0,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: AyzrColors.glassDarkHover,
        contentTextStyle: const TextStyle(color: AyzrColors.textDark),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AyzrColors.glassDark,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AyzrColors.glassDark,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.35)),
        ),
      ),
    );
  }

  static ThemeData light() {
    const scheme = ColorScheme.light(
      primary: AyzrColors.goldDeep,
      secondary: Color(0xFF0E9F6E),
      error: Color(0xFFDC2626),
      surface: AyzrColors.cardLight,
      onPrimary: Colors.white,
      onSurface: AyzrColors.slateInk,
    );
    final base = ThemeData.light(useMaterial3: true).copyWith(colorScheme: scheme);
    return base.copyWith(
      scaffoldBackgroundColor: AyzrColors.alabaster,
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        foregroundColor: AyzrColors.slateInk,
      ),
      cardTheme: CardThemeData(
        color: AyzrColors.cardLight,
        elevation: 0.5,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: Colors.black.withValues(alpha: 0.06)),
        ),
      ),
      dividerColor: Colors.black.withValues(alpha: 0.07),
      textTheme: base.textTheme.apply(
        bodyColor: AyzrColors.slateInk,
        displayColor: AyzrColors.slateInk,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        hintStyle: TextStyle(color: AyzrColors.textMutedLight),
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: _inputBorder(Colors.black.withValues(alpha: 0.10)),
        enabledBorder: _inputBorder(Colors.black.withValues(alpha: 0.10)),
        focusedBorder: _inputBorder(AyzrColors.goldDeep.withValues(alpha: 0.6)),
      ),
      bottomNavigationBarTheme: const BottomNavigationBarThemeData(
        backgroundColor: AyzrColors.cardLight,
        selectedItemColor: AyzrColors.goldDeep,
        unselectedItemColor: AyzrColors.textMutedLight,
        type: BottomNavigationBarType.fixed,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: AyzrColors.slateInk,
        contentTextStyle: const TextStyle(color: Colors.white),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AyzrColors.cardLight,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: AyzrColors.cardLight,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: AyzrColors.goldDeep.withValues(alpha: 0.35)),
        ),
      ),
    );
  }

  static OutlineInputBorder _inputBorder([Color? color]) {
    return OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: BorderSide(color: color ?? Colors.white.withValues(alpha: 0.10)),
    );
  }
}

/// Gold-glass decorative container — the signature AYZR card surface.
class GoldGlassBorder extends BoxDecoration {
  GoldGlassBorder({bool strong = false, double radius = 18})
      : super(
          borderRadius: BorderRadius.circular(radius),
          color: AyzrColors.glassDark.withValues(alpha: 0.92),
          border: Border.all(
            color: strong ? AyzrColors.gold : AyzrColors.gold.withValues(alpha: 0.35),
            width: strong ? 1.4 : 1,
          ),
          boxShadow: [
            BoxShadow(
              color: AyzrColors.gold.withValues(alpha: strong ? 0.22 : 0.10),
              blurRadius: strong ? 26 : 16,
              offset: const Offset(0, 4),
            ),
          ],
        );
}
