import 'package:flutter/material.dart';

/// AYZR Design Tokens — single source of truth for every color, radius,
/// spacing, gradient and shadow used across the whole application.
///
/// Values are taken 1:1 from the owner-approved visual identity
/// (AYZR_COMPLETE_VISUAL_DESIGN / approved brief sections 2.x).
/// Never hard-code colors inside widgets — read them from [AyzrColors]
/// via `context.colors` / `context.texts`.
abstract final class AyzrSpacing {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;
  static const double xxxl = 32;
  /// Default horizontal content edge inside screens (16–20 per spec).
  static const double edge = 18;
}

abstract final class AyzrRadii {
  /// Main card corners (18–24 per spec).
  static const double card = 24;
  /// Secondary cards / info rows.
  static const double cardSm = 16;
  /// Inner elements (rows, pills containers).
  static const double inner = 14;
  /// Buttons and inputs.
  static const double button = 14;
  /// Bottom sheet top corners.
  static const double sheet = 24;
  /// Active nav capsule.
  static const double navCapsule = 12;
  /// Full pills.
  static const double pill = 999;
}

abstract final class AyzrDurations {
  /// Hide/show animation of the bottom dock (220–320ms per spec).
  static const Duration navSlide = Duration(milliseconds: 280);
  static const Duration pageFade = Duration(milliseconds: 200);
  static const Duration cardStateTransition = Duration(milliseconds: 320);
}

/// Color tokens for one brightness. [AyzrColors.dark] implements the approved
/// Dark identity, [AyzrColors.light] is the derived professional Light theme.
@immutable
class AyzrColors implements ThemeExtension<AyzrColors> {
  const AyzrColors({
    required this.bgBase,
    required this.bgScreen,
    required this.surfaceSecondary,
    required this.card,
    required this.cardElevated,
    required this.cardEntryHighlight,
    required this.footerInset,
    required this.border,
    required this.borderStrong,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.primary,
    required this.primaryDeep,
    required this.cyan,
    required this.ice,
    required this.onPrimary,
    required this.success,
    required this.successContainer,
    required this.danger,
    required this.dangerContainer,
    required this.warning,
    required this.warningContainer,
    required this.neutral,
    required this.neutralContainer,
    required this.glow,
    required this.glowSoft,
    required this.scrim,
    required this.shimmerBase,
    required this.shimmerHighlight,
    required this.navSurface,
    required this.navStroke,
    required this.isDark,
  });

  final bool isDark;

  /// Deepest background (Night 950 / gradient base).
  final Color bgBase;
  /// Main screen background (Night 900 / Day 50).
  final Color bgScreen;
  /// Secondary surfaces (Night 850 / Day 100).
  final Color surfaceSecondary;
  /// Standard card surface.
  final Color card;
  /// Elevated card / third layer.
  final Color cardElevated;
  /// Highlighted entry-price row inside recommendation cards.
  final Color cardEntryHighlight;
  /// Card interaction footer inset background.
  final Color footerInset;
  /// Thin hairline borders.
  final Color border;
  /// Stronger borders (focused input, outline buttons).
  final Color borderStrong;

  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;

  /// Brand primary (Electric Blue).
  final Color primary;
  /// Deeper blue used at the end of primary gradients.
  final Color primaryDeep;
  /// Laser Cyan — glow accents, active indicators.
  final Color cyan;
  /// Ice Blue — light-blue glowing details.
  final Color ice;
  /// Text/icons on top of primary.
  final Color onPrimary;

  final Color success;
  final Color successContainer;
  final Color danger;
  final Color dangerContainer;
  final Color warning;
  final Color warningContainer;
  /// Neutral / manual-close semantics.
  final Color neutral;
  final Color neutralContainer;

  /// Outer glow color (bottom dock, primary buttons, active nav).
  final Color glow;
  /// Softer ambient glow (backgrounds, banners).
  final Color glowSoft;

  final Color scrim;
  final Color shimmerBase;
  final Color shimmerHighlight;

  /// Floating dock surface + its hairline stroke.
  final Color navSurface;
  final Color navStroke;

  const AyzrColors.dark()
      : this(
          isDark: true,
          bgBase: const Color(0xFF070B14),
          bgScreen: const Color(0xFF0B1220),
          surfaceSecondary: const Color(0xFF101B2D),
          card: const Color(0xFF101B2D),
          cardElevated: const Color(0xFF14233A),
          cardEntryHighlight: const Color(0xFF122A4D),
          footerInset: const Color(0xFF060A12),
          border: const Color(0x339AAAC1),
          borderStrong: const Color(0x661677FF),
          textPrimary: const Color(0xFFF4F8FF),
          textSecondary: const Color(0xFF9AAAC1),
          textMuted: const Color(0xFF66758D),
          primary: const Color(0xFF1677FF),
          primaryDeep: const Color(0xFF0E4FC0),
          cyan: const Color(0xFF31D5FF),
          ice: const Color(0xFFA9E9FF),
          onPrimary: const Color(0xFFFFFFFF),
          success: const Color(0xFF16C784),
          successContainer: const Color(0x1A16C784),
          danger: const Color(0xFFFF5368),
          dangerContainer: const Color(0x1AFF5368),
          warning: const Color(0xFFF5B84B),
          warningContainer: const Color(0x1AF5B84B),
          neutral: const Color(0xFF9AAAC1),
          neutralContainer: const Color(0x149AAAC1),
          glow: const Color(0x5231D5FF),
          glowSoft: const Color(0x261677FF),
          scrim: const Color(0xCC030710),
          shimmerBase: const Color(0xFF14233A),
          shimmerHighlight: const Color(0xFF1E3352),
          navSurface: const Color(0xE6101B2D),
          navStroke: const Color(0x3D4C638F),
        );

  const AyzrColors.light()
      : this(
          isDark: false,
          bgBase: const Color(0xFFEAF0F9),
          bgScreen: const Color(0xFFF4F7FC),
          surfaceSecondary: const Color(0xFFEDF2FA),
          card: const Color(0xFFFFFFFF),
          cardElevated: const Color(0xFFFFFFFF),
          cardEntryHighlight: const Color(0xFFEAF3FF),
          footerInset: const Color(0xFFF0F4FA),
          border: const Color(0xFFDCE5F1),
          borderStrong: const Color(0xFF1268E8),
          textPrimary: const Color(0xFF101A2B),
          textSecondary: const Color(0xFF3E506B),
          textMuted: const Color(0xFF71819A),
          primary: const Color(0xFF1268E8),
          primaryDeep: const Color(0xFF0B4CB4),
          cyan: const Color(0xFF00AEDA),
          ice: const Color(0xFF3D9AD1),
          onPrimary: const Color(0xFFFFFFFF),
          success: const Color(0xFF0DAD70),
          successContainer: const Color(0xFFDFF5EB),
          danger: const Color(0xFFE4485A),
          dangerContainer: const Color(0xFFFCE7EA),
          warning: const Color(0xFFB87A13),
          warningContainer: const Color(0xFFFAEFD8),
          neutral: const Color(0xFF71819A),
          neutralContainer: const Color(0xFFEAEEF5),
          glow: const Color(0x3300AEDA),
          glowSoft: const Color(0x1A1268E8),
          scrim: const Color(0xB31A2436),
          shimmerBase: const Color(0xFFE7EDF6),
          shimmerHighlight: const Color(0xFFF7FAFF),
          navSurface: const Color(0xF2FFFFFF),
          navStroke: const Color(0xFFDCE5F1),
        );

  /// تحذير دلالي (حالة مزامنة اللغة المعلقة — تصحيح F10)
  Color get warn => const Color(0xFFE0A030);

  /// نمط النص الثانوي الصغير (caption)
  TextStyle get caption => const TextStyle(
      fontSize: 11, height: 1.3, fontWeight: FontWeight.w500);

  @override
  AyzrColors copyWith({
    Color? bgBase,
    Color? bgScreen,
    Color? surfaceSecondary,
    Color? card,
    Color? cardElevated,
    Color? cardEntryHighlight,
    Color? footerInset,
    Color? border,
    Color? borderStrong,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    Color? primary,
    Color? primaryDeep,
    Color? cyan,
    Color? ice,
    Color? onPrimary,
    Color? success,
    Color? successContainer,
    Color? danger,
    Color? dangerContainer,
    Color? warning,
    Color? warningContainer,
    Color? neutral,
    Color? neutralContainer,
    Color? glow,
    Color? glowSoft,
    Color? scrim,
    Color? shimmerBase,
    Color? shimmerHighlight,
    Color? navSurface,
    Color? navStroke,
  }) =>
      AyzrColors(
        isDark: isDark,
        bgBase: bgBase ?? this.bgBase,
        bgScreen: bgScreen ?? this.bgScreen,
        surfaceSecondary: surfaceSecondary ?? this.surfaceSecondary,
        card: card ?? this.card,
        cardElevated: cardElevated ?? this.cardElevated,
        cardEntryHighlight: cardEntryHighlight ?? this.cardEntryHighlight,
        footerInset: footerInset ?? this.footerInset,
        border: border ?? this.border,
        borderStrong: borderStrong ?? this.borderStrong,
        textPrimary: textPrimary ?? this.textPrimary,
        textSecondary: textSecondary ?? this.textSecondary,
        textMuted: textMuted ?? this.textMuted,
        primary: primary ?? this.primary,
        primaryDeep: primaryDeep ?? this.primaryDeep,
        cyan: cyan ?? this.cyan,
        ice: ice ?? this.ice,
        onPrimary: onPrimary ?? this.onPrimary,
        success: success ?? this.success,
        successContainer: successContainer ?? this.successContainer,
        danger: danger ?? this.danger,
        dangerContainer: dangerContainer ?? this.dangerContainer,
        warning: warning ?? this.warning,
        warningContainer: warningContainer ?? this.warningContainer,
        neutral: neutral ?? this.neutral,
        neutralContainer: neutralContainer ?? this.neutralContainer,
        glow: glow ?? this.glow,
        glowSoft: glowSoft ?? this.glowSoft,
        scrim: scrim ?? this.scrim,
        shimmerBase: shimmerBase ?? this.shimmerBase,
        shimmerHighlight: shimmerHighlight ?? this.shimmerHighlight,
        navSurface: navSurface ?? this.navSurface,
        navStroke: navStroke ?? this.navStroke,
      );

  @override
  ThemeExtension<AyzrColors> lerp(covariant ThemeExtension<AyzrColors>? other, double t) {
    if (other == null) return this;
    // Token colors snap — no mid-blend states are part of the identity.
    return t > 0.5 ? other : this;
  }

  @override
  String toString() => 'AyzrColors(dark: $isDark)';

  @override
  Object get type => AyzrColors;

  /// Primary action gradient (Cyan→Blue tone, per dock/buttons anatomy).
  LinearGradient get primaryGradient => LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [primary, primaryDeep],
      );

  /// Screen background gradient — deep blue radial glow from the top.
  LinearGradient get screenGradient => LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        stops: const [0, 0.35, 1],
        colors: isDark
            ? const [Color(0xFF0E1C33), Color(0xFF0B1220), Color(0xFF070B14)]
            : const [Color(0xFFEAF3FF), Color(0xFFF4F7FC), Color(0xFFE8EEF7)],
      );

  /// Tier profile card gradients (Free/Plus/Pro/VIP) — dark mode.
  LinearGradient tierGradient(TierVisual visual) => visual.gradient(isDark);
}

/// Visual personality of each subscription tier (brief section 6).
enum TierVisual { free, plus, pro, vip }

extension TierVisualX on TierVisual {
  LinearGradient gradient(bool dark) {
    switch (this) {
      case TierVisual.free:
        return dark
            ? const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFF1B2D49), Color(0xFF101B2D)])
            : const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFFFFFFFF), Color(0xFFEDF2FA)]);
      case TierVisual.plus:
        return dark
            ? const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFF174E9E), Color(0xFF0F2A55)])
            : const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFFDCEBFF), Color(0xFFBBD7FA)]);
      case TierVisual.pro:
        return dark
            ? const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFF1677FF), Color(0xFF0B3E8F)])
            : const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFFD6E7FF), Color(0xFF9CC4FB)]);
      case TierVisual.vip:
        return dark
            ? const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFF123B7A), Color(0xFF0A1F44)],
                stops: [0.0, 1.0])
            : const LinearGradient(
                begin: Alignment.topRight,
                end: Alignment.bottomLeft,
                colors: [Color(0xFFCFE4FF), Color(0xFF8FB8F5)]);
    }
  }

  Color accent(bool dark) {
    switch (this) {
      case TierVisual.free:
        return dark ? const Color(0xFF9AAAC1) : const Color(0xFF3E506B);
      case TierVisual.plus:
        return dark ? const Color(0xFF31D5FF) : const Color(0xFF1268E8);
      case TierVisual.pro:
        return dark ? const Color(0xFF31D5FF) : const Color(0xFF1268E8);
      case TierVisual.vip:
        return dark ? const Color(0xFFA9E9FF) : const Color(0xFF0B4CB4);
    }
  }
}

/// Typed accessors: `context.colors.primary`, `context.texts.titleLarge`.
extension AyzrThemeX on BuildContext {
  AyzrColors get colors => Theme.of(this).extension<AyzrColors>()!;
}

/// Typography scale (brief section 2.4) — sizes in logical pixels.
abstract final class AyzrType {
  static const double brandName = 21;
  static const double screenTitle = 21;
  static const double sectionTitle = 16;
  static const double cardTitle = 15;
  static const double body = 14;
  static const double bodySm = 13;
  static const double caption = 11.5;
  static const double label = 11;
  static const double price = 18;
  static const double priceBig = 24;
  static const double heroNumber = 30;
}
