import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../l10n/app_strings.dart';
import '../l10n/localization_controller.dart';
import '../theme/design_tokens.dart';

/// Neutral reusable state widgets (G05 board): Loading / Empty / Error.

class LoadingState extends StatelessWidget {
  const LoadingState({super.key, this.label, this.height});

  final String? label;
  final double? height;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return SizedBox(
      height: height ?? 220,
      width: double.infinity,
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 34,
              height: 34,
              child: CircularProgressIndicator(
                strokeWidth: 3,
                color: c.primary,
                backgroundColor: c.border,
              ),
            ),
            const SizedBox(height: AyzrSpacing.lg),
            Text(
              label ?? l.t(S.loading),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: c.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, this.title, this.subtitle, this.icon});

  final String? title;
  final String? subtitle;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return SizedBox(
      height: 220,
      width: double.infinity,
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: c.surfaceSecondary,
                border: Border.all(color: c.border),
              ),
              child:
                  Icon(icon ?? Icons.inbox_outlined, size: 26, color: c.textMuted),
            ),
            const SizedBox(height: AyzrSpacing.lg),
            Text(
              title ?? l.t(S.emptyGeneric),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  fontWeight: FontWeight.w600,
                  color: c.textSecondary),
            ),
            if (subtitle != null) ...[
              const SizedBox(height: AyzrSpacing.xs),
              Text(
                subtitle!,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    color: c.textMuted),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class ErrorState extends StatelessWidget {
  const ErrorState({super.key, this.message, this.onRetry});

  final String? message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return SizedBox(
      height: 220,
      width: double.infinity,
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: c.dangerContainer,
              ),
              child: Icon(Icons.wifi_off_rounded, size: 26, color: c.danger),
            ),
            const SizedBox(height: AyzrSpacing.lg),
            Text(
              message ?? l.t(S.networkError),
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  fontWeight: FontWeight.w600,
                  color: c.textPrimary),
            ),
            const SizedBox(height: AyzrSpacing.xs),
            Text(
              l.t(S.checkConnection),
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption,
                  color: c.textMuted),
            ),
            const SizedBox(height: AyzrSpacing.lg),
            SecondaryButton(
              label: l.t(S.retry),
              onPressed: onRetry,
              icon: Icons.refresh_rounded,
            ),
          ],
        ),
      ),
    );
  }
}

/// Primary action: gradient + glow, with disabled and busy variants
/// (G05: زر معطل / زر مشغول).
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    this.onPressed,
    this.busy = false,
    this.enabled = true,
    this.icon,
    this.expand = true,
    this.height = 52,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  final bool enabled;
  final IconData? icon;
  final bool expand;
  final double height;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final inactive = !enabled || busy;
    final btn = DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.button),
        gradient: inactive ? null : c.primaryGradient,
        color: inactive ? c.surfaceSecondary : null,
        border: inactive ? Border.all(color: c.border) : null,
        boxShadow: inactive
            ? null
            : [
                BoxShadow(
                  color: c.glow,
                  blurRadius: 14,
                  offset: const Offset(0, 6),
                ),
              ],
      ),
      child: SizedBox(
        height: height,
        child: Center(
          child: busy
              ? SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(
                      strokeWidth: 2.4, color: c.onPrimary))
              : Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (icon != null) ...[
                      Icon(icon, size: 19, color: c.onPrimary),
                      const SizedBox(width: 8),
                    ],
                    Flexible(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.body + 1,
                          fontWeight: FontWeight.w700,
                          color: inactive ? c.textMuted : c.onPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
        ),
      ),
    );
    return Semantics(
      button: true,
      enabled: !inactive,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: inactive ? null : onPressed,
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          child: expand
              ? SizedBox(width: double.infinity, child: btn)
              : btn,
        ),
      ),
    );
  }
}

/// Outline secondary button.
class SecondaryButton extends StatelessWidget {
  const SecondaryButton({
    super.key,
    required this.label,
    this.onPressed,
    this.icon,
    this.danger = false,
    this.expand = false,
    this.height = 48,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool danger;
  final bool expand;
  final double height;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final color = danger ? c.danger : c.primary;
    final btn = Container(
      height: height,
      padding: const EdgeInsets.symmetric(horizontal: 18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.button),
        border: Border.all(color: color.withValues(alpha: 0.7)),
        color: danger ? c.dangerContainer : Colors.transparent,
      ),
      child: Center(
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 18, color: color),
              const SizedBox(width: 8),
            ],
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  fontWeight: FontWeight.w700,
                  color: color,
                ),
              ),
            ),
          ],
        ),
      ),
    );
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(AyzrRadii.button),
        child: expand ? SizedBox(width: double.infinity, child: btn) : btn,
      ),
    );
  }
}

/// Success / error snackbars (G05) with consistent AYZR styling.
abstract final class AppSnackbars {
  static void success(BuildContext context, String message) =>
      _show(context, message, Icons.check_circle_rounded);

  static void error(BuildContext context, String message) =>
      _show(context, message, Icons.error_outline_rounded);

  static void _show(BuildContext context, String message, IconData icon) {
    final c = context.colors;
    ScaffoldMessenger.of(context)
      ..clearSnackBars()
      ..showSnackBar(
        SnackBar(
          content: Row(
            children: [
              Icon(icon,
                  size: 20,
                  color: icon == Icons.check_circle_rounded
                      ? c.success
                      : c.danger),
              const SizedBox(width: 10),
              Expanded(
                child: Text(message,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        fontWeight: FontWeight.w600,
                        color: c.textPrimary)),
              ),
            ],
          ),
        ),
      );
  }
}

/// Themed confirm dialog (AppDialog example component).
Future<bool?> showAppConfirmDialog(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String? cancelLabel,
  bool danger = false,
}) {
  final l = context.read<LocalizationController>();
  return showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(false),
          child: Text(cancelLabel ?? l.t(S.cancel)),
        ),
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(true),
          child: Text(
            confirmLabel,
            style: TextStyle(
              color: danger ? context.colors.danger : context.colors.primary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ],
    ),
  );
}

/// Bottom sheet with the AYZR drag handle (U13/U20/U21 shells).
Future<T?> showAppBottomSheet<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool isScrollControlled = true,
  EdgeInsets padding = EdgeInsets.zero,
}) {
  final c = context.colors;
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: isScrollControlled,
    useSafeArea: true,
    backgroundColor: c.cardElevated,
    shape: const RoundedRectangleBorder(
      borderRadius:
          BorderRadius.vertical(top: Radius.circular(AyzrRadii.sheet)),
    ),
    clipBehavior: Clip.antiAlias,
    builder: (ctx) => Padding(
      padding: padding,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Center(
            child: Container(
              margin: const EdgeInsets.only(top: 10, bottom: 2),
              width: 44,
              height: 4.5,
              decoration: BoxDecoration(
                color: c.border,
                borderRadius: BorderRadius.circular(999),
              ),
            ),
          ),
          Flexible(child: builder(ctx)),
        ],
      ),
    ),
  );
}
