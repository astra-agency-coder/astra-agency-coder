import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'design_tokens.dart';

/// Builds the two full ThemeData instances (Dark = approved identity,
/// Light = derived professional daylight theme) from [AyzrColors].
abstract final class AppTheme {
  static const String fontFamily = 'AYZR Sans';

  static ThemeData dark() => _build(AyzrColors.dark());

  static ThemeData light() => _build(AyzrColors.light());

  static ThemeData _build(AyzrColors c) {
    final base = ThemeData(
      useMaterial3: true,
      brightness: c.isDark ? Brightness.dark : Brightness.light,
      fontFamily: fontFamily,
      colorScheme: ColorScheme.fromSeed(
        seedColor: c.primary,
        brightness: c.isDark ? Brightness.dark : Brightness.light,
        primary: c.primary,
        secondary: c.cyan,
        surface: c.card,
        error: c.danger,
      ),
      scaffoldBackgroundColor: Colors.transparent,
      splashFactory: InkSparkle.splashFactory,
    );

    return base.copyWith(
      extensions: <ThemeExtension<dynamic>>[c],
      splashColor: c.primary.withValues(alpha: 0.12),
      highlightColor: c.primary.withValues(alpha: 0.06),
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.transparent,
        elevation: 0,
        centerTitle: true,
        foregroundColor: c.textPrimary,
        titleTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: AyzrType.screenTitle,
          fontWeight: FontWeight.w700,
          color: c.textPrimary,
        ),
        systemOverlayStyle: c.isDark
            ? SystemUiOverlayStyle.light
            : SystemUiOverlayStyle.dark,
      ),
      textTheme: _textTheme(c),
      iconTheme: IconThemeData(color: c.textSecondary, size: 22),
      dividerTheme: DividerThemeData(color: c.border, thickness: 1, space: 1),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: c.cardElevated,
        contentTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: AyzrType.bodySm,
          fontWeight: FontWeight.w600,
          color: c.textPrimary,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          side: BorderSide(color: c.border),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: c.cardElevated,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
          side: BorderSide(color: c.border),
        ),
        titleTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: AyzrType.sectionTitle,
          fontWeight: FontWeight.w700,
          color: c.textPrimary,
        ),
        contentTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: AyzrType.body,
          color: c.textSecondary,
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: c.cardElevated,
        surfaceTintColor: Colors.transparent,
        modalBackgroundColor: c.cardElevated,
        shape: const RoundedRectangleBorder(
          borderRadius:
              BorderRadius.vertical(top: Radius.circular(AyzrRadii.sheet)),
        ),
        showDragHandle: false,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: c.surfaceSecondary,
        hintStyle: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.body,
            color: c.textMuted),
        labelStyle: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.bodySm,
            color: c.textSecondary),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          borderSide: BorderSide(color: c.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          borderSide: BorderSide(color: c.primary, width: 1.4),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          borderSide: BorderSide(color: c.danger),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          borderSide: BorderSide(color: c.danger, width: 1.4),
        ),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((s) =>
            s.contains(WidgetState.selected) ? c.onPrimary : c.textMuted),
        trackColor: WidgetStateProperty.resolveWith((s) =>
            s.contains(WidgetState.selected) ? c.primary : c.border),
        trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith((s) =>
            s.contains(WidgetState.selected) ? c.primary : Colors.transparent),
        side: BorderSide(color: c.borderStrong),
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(6)),
      ),
      progressIndicatorTheme:
          ProgressIndicatorThemeData(color: c.primary, linearTrackColor: c.border),
      pageTransitionsTheme: const PageTransitionsTheme(
        builders: {
          TargetPlatform.android: ZoomPageTransitionsBuilder(),
          TargetPlatform.iOS: ZoomPageTransitionsBuilder(),
        },
      ),
    );
  }

  static TextTheme _textTheme(AyzrColors c) => TextTheme(
        displaySmall: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.heroNumber,
            fontWeight: FontWeight.w800,
            color: c.textPrimary),
        headlineMedium: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.screenTitle,
            fontWeight: FontWeight.w700,
            color: c.textPrimary),
        titleLarge: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.sectionTitle,
            fontWeight: FontWeight.w700,
            color: c.textPrimary),
        titleMedium: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.cardTitle,
            fontWeight: FontWeight.w600,
            color: c.textPrimary),
        bodyLarge: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.body,
            fontWeight: FontWeight.w500,
            color: c.textPrimary),
        bodyMedium: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.bodySm,
            fontWeight: FontWeight.w400,
            color: c.textSecondary),
        bodySmall: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.caption,
            color: c.textMuted),
        labelLarge: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.body,
            fontWeight: FontWeight.w700,
            color: c.onPrimary),
        labelMedium: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.label,
            fontWeight: FontWeight.w600,
            color: c.textSecondary),
        labelSmall: TextStyle(
            fontFamily: fontFamily,
            fontSize: AyzrType.label,
            fontWeight: FontWeight.w500,
            color: c.textMuted),
      );
}
