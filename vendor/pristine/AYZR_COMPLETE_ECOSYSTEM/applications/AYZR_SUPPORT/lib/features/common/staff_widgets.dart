import 'package:flutter/material.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart' show Fmt;

/// LTR-embedded text for IDs/TXIDs/money inside RTL layouts.
class LtrText extends StatelessWidget {
  const LtrText(this.text,
      {super.key,
      this.style,
      this.maxLines = 1,
      this.textOverflow = TextOverflow.ellipsis});

  final String text;
  final TextStyle? style;
  final int maxLines;
  final TextOverflow textOverflow;

  @override
  Widget build(BuildContext context) => Directionality(
        textDirection: TextDirection.ltr,
        child: Text(text,
            style: style,
            maxLines: maxLines,
            overflow: textOverflow,
            textAlign: TextAlign.start),
      );
}

/// Section container with optional title row + trailing action.
class SectionCard extends StatelessWidget {
  const SectionCard({
    super.key,
    required this.child,
    this.title,
    this.icon,
    this.trailing,
    this.padding,
  });

  final Widget child;
  final String? title;
  final IconData? icon;
  final Widget? trailing;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      padding: padding ?? const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null)
            Padding(
              padding: const EdgeInsets.only(bottom: AyzrSpacing.md),
              child: Row(
                children: [
                  if (icon != null) ...[
                    Icon(icon, size: 16, color: c.cyan),
                    const SizedBox(width: 7),
                  ],
                  Expanded(
                    child: Text(title!,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.sectionTitle,
                            fontWeight: FontWeight.w700,
                            color: c.textPrimary)),
                  ),
                  if (trailing != null) trailing!,
                ],
              ),
            ),
          child,
        ],
      ),
    );
  }
}

/// Dashboard stat tile — big LTR number + Arabic label.
class StatTile extends StatelessWidget {
  const StatTile({
    super.key,
    required this.value,
    required this.label,
    required this.icon,
    this.accent,
    this.onTap,
  });

  final num value;
  final String label;
  final IconData icon;
  final Color? accent;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final color = accent ?? c.primary;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
      child: Container(
        padding: const EdgeInsets.all(AyzrSpacing.md),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
          color: c.card,
          border: Border.all(color: c.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Container(
                  width: 30,
                  height: 30,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    color: color.withValues(alpha: 0.14),
                    border: Border.all(color: color.withValues(alpha: 0.5)),
                  ),
                  child: Icon(icon, size: 15, color: color),
                ),
                const Spacer(),
                LtrText(Fmt.count(value),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.priceBig,
                        fontWeight: FontWeight.w800,
                        color: c.textPrimary)),
              ],
            ),
            const SizedBox(height: 8),
            Text(label,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    fontWeight: FontWeight.w600,
                    color: c.textSecondary)),
          ],
        ),
      ),
    );
  }
}

/// Colored status pill (tickets/financial/subscriptions).
class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.pill),
          color: color.withValues(alpha: 0.14),
          border: Border.all(color: color.withValues(alpha: 0.6)),
        ),
        child: Text(label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.label + 0.5,
                fontWeight: FontWeight.w700,
                color: color)),
      );
}

/// Full-area empty state.
class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AyzrSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 42, color: c.textMuted),
            const SizedBox(height: AyzrSpacing.md),
            Text(text,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    color: c.textMuted)),
          ],
        ),
      ),
    );
  }
}

/// Load-error state with retry.
class ErrorRetry extends StatelessWidget {
  const ErrorRetry({
    super.key,
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AyzrSpacing.xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.cloud_off_rounded, size: 42, color: c.danger),
            const SizedBox(height: AyzrSpacing.md),
            Text(message,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    color: c.textSecondary)),
            const SizedBox(height: AyzrSpacing.md),
            TextButton.icon(
              onPressed: onRetry,
              icon: Icon(Icons.refresh_rounded, size: 16, color: c.cyan),
              label: Text(context.t(S.retry),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      color: c.cyan)),
            ),
          ],
        ),
      ),
    );
  }
}

/// Inline spinner section.
class LoadingBlock extends StatelessWidget {
  const LoadingBlock({super.key, this.height = 160});

  final double height;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Container(
      height: height,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: SizedBox(
        width: 26,
        height: 26,
        child: CircularProgressIndicator(strokeWidth: 2.4, color: c.cyan),
      ),
    );
  }
}

/// Staff top header with identity, notifications and settings.
class StaffHeader extends StatelessWidget {
  const StaffHeader({
    super.key,
    required this.title,
    this.onNotifications,
    this.unreadCount = 0,
    this.trailing,
  });

  final String title;
  final VoidCallback? onNotifications;
  final int unreadCount;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.fromLTRB(
          AyzrSpacing.edge, AyzrSpacing.lg, AyzrSpacing.edge, 0),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(13),
              gradient: c.primaryGradient,
              boxShadow: [
                BoxShadow(
                    color: c.primary.withValues(alpha: 0.4), blurRadius: 14),
              ],
            ),
            child: const Icon(Icons.support_agent_rounded,
                size: 20, color: Colors.white),
          ),
          const SizedBox(width: AyzrSpacing.md),
          Expanded(
            child: Text(title,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.screenTitle,
                    fontWeight: FontWeight.w800,
                    color: c.textPrimary)),
          ),
          if (trailing != null) trailing!,
          if (onNotifications != null)
            _iconBtn(
              c: c,
              icon: Icons.notifications_none_rounded,
              badge: unreadCount,
              onTap: onNotifications,
            ),
        ],
      ),
    );
  }

  Widget _iconBtn({
    required AyzrColors c,
    required IconData icon,
    int badge = 0,
    VoidCallback? onTap,
  }) =>
      Stack(
        clipBehavior: Clip.none,
        children: [
          Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onTap,
              borderRadius: BorderRadius.circular(13),
              child: Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(13),
                  color: c.surfaceSecondary,
                  border: Border.all(color: c.border),
                ),
                child: Icon(icon, size: 19, color: c.textSecondary),
              ),
            ),
          ),
          if (badge > 0)
            Positioned(
              top: -4,
              right: -4,
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(10),
                  color: c.danger,
                ),
                child: Text(Fmt.count(badge),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: 9.5,
                        fontWeight: FontWeight.w800,
                        color: Colors.white)),
              ),
            ),
        ],
      );
}

/// Confirm dialog helper (strong confirmation for sensitive actions).
Future<bool> confirmAction(
  BuildContext context, {
  required String title,
  required String body,
  required String confirmLabel,
  bool destructive = false,
}) async {
  final c = context.colors;
  final res = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (ctx) => AlertDialog(
      backgroundColor: c.card,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.card)),
      title: Text(title,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.cardTitle,
              fontWeight: FontWeight.w800,
              color: c.textPrimary)),
      content: Text(body,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.bodySm,
              height: 1.6,
              color: c.textSecondary)),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx, false),
          child: Text(context.t(S.cancel),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  color: c.textMuted,
                  fontSize: AyzrType.bodySm)),
        ),
        Material(
          color: Colors.transparent,
          borderRadius: BorderRadius.circular(AyzrRadii.button),
          child: InkWell(
            borderRadius: BorderRadius.circular(AyzrRadii.button),
            onTap: () => Navigator.pop(ctx, true),
            child: Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                color:
                    destructive ? c.danger.withValues(alpha: 0.15) : c.primary,
                border: destructive
                    ? Border.all(color: c.danger.withValues(alpha: 0.7))
                    : null,
              ),
              child: Text(confirmLabel,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontWeight: FontWeight.w800,
                      fontSize: AyzrType.bodySm,
                      color: destructive ? c.danger : Colors.white)),
            ),
          ),
        ),
      ],
    ),
  );
  return res ?? false;
}
