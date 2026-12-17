import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/l10n/app_strings.dart';
import '../../../core/l10n/localization_controller.dart';
import '../../../core/theme/design_tokens.dart';
import '../../../core/utils/formatters.dart';
import '../../../data/models/recommendation_model.dart';
import '../../../data/models/user_model.dart';

/// AYZR recommendation card (brief section 5 — the most important component).
///
/// One flexible widget renders every state (BUY/SELL active, TP1/TP2/TP3,
/// SL, manual close, BE secured, BE hit) purely from [RecommendationModel]
/// data — when the backend updates the status (Socket.IO → controller →
/// model), the same card re-renders into its new approved visual state with
/// a soft transition. No mock data, no static images.
class RecommendationCard extends StatelessWidget {
  const RecommendationCard({
    super.key,
    required this.rec,
    this.expanded = false,
    this.onOpenDetails,
    this.onOpenCalculator,
    this.onToggleLike,
    this.onToggleRegister,
  });

  final RecommendationModel rec;
  final bool expanded;
  final VoidCallback? onOpenDetails;
  final VoidCallback? onOpenCalculator;
  final VoidCallback? onToggleLike;
  final VoidCallback? onToggleRegister;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final semantic = _semanticColor(c);

    return AnimatedContainer(
      duration: AyzrDurations.cardStateTransition,
      curve: Curves.easeOut,
      decoration: BoxDecoration(
        color: c.card,
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        border: Border.all(color: c.border),
        boxShadow: [
          BoxShadow(
            color: semantic.withValues(alpha: 0.45),
            blurRadius: 24,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Top identity accent line.
            Container(height: 3, color: semantic),
            Padding(
              padding: const EdgeInsets.all(AyzrSpacing.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _Header(rec: rec, colors: c),
                  const SizedBox(height: AyzrSpacing.sm),
                  _MetaLine(rec: rec, colors: c),
                  if (_stateBannerText(context) != null) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _StateBanner(
                      text: _stateBannerText(context)!,
                      color: semantic,
                      colors: c,
                    ),
                  ],
                  if (rec.status == RecommendationStatus.beSecured) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _SecuredRow(colors: c, rec: rec),
                  ],
                  const SizedBox(height: AyzrSpacing.lg),
                  _TargetProgress(rec: rec, colors: c),
                  const SizedBox(height: AyzrSpacing.md),
                  _EntryRow(
                      rec: rec,
                      colors: c,
                      onCalculator: rec.isLocked ? null : onOpenCalculator),
                  ..._targetRows(context),
                  _SlRow(rec: rec, colors: c),
                  const SizedBox(height: AyzrSpacing.md),
                  _CardFooter(
                    rec: rec,
                    colors: c,
                    onLike: rec.isLocked ? null : onToggleLike,
                    onRegister: rec.isLocked ? null : onToggleRegister,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Color _semanticColor(AyzrColors c) {
    switch (rec.status) {
      case RecommendationStatus.active:
        return c.primary;
      case RecommendationStatus.tp1Hit:
      case RecommendationStatus.tp2Hit:
        return c.success;
      case RecommendationStatus.tp3Completed:
        return c.success;
      case RecommendationStatus.slHit:
        return c.danger;
      case RecommendationStatus.closedManual:
        return c.neutral;
      case RecommendationStatus.beSecured:
        return c.warning;
      case RecommendationStatus.beHit:
        return c.ice;
    }
  }

  String? _stateBannerText(BuildContext context) {
    final l = context.read<LocalizationController>();
    switch (rec.status) {
      case RecommendationStatus.active:
      case RecommendationStatus.tp1Hit:
      case RecommendationStatus.tp2Hit:
        return null;
      case RecommendationStatus.tp3Completed:
        return l.t(S.statusTp3Completed);
      case RecommendationStatus.slHit:
        return l.t(S.statusSlHit);
      case RecommendationStatus.closedManual:
        return l.t(S.statusClosedManual);
      case RecommendationStatus.beSecured:
        return null; // shown via _SecuredRow
      case RecommendationStatus.beHit:
        return l.t(S.beHitMsg);
    }
  }

  List<Widget> _targetRows(BuildContext context) {
    final l = context.read<LocalizationController>();
    final hit = rec.targetsHit;
    return List.generate(3, (i) {
      final tp = [rec.tp1, rec.tp2, rec.tp3][i];
      if (tp == null) return const SizedBox.shrink();
      final isHit = hit > i ||
          (rec.status == RecommendationStatus.tp3Completed && i < 3);
      return _PriceRow(
        label: '${l.t(S.target)} ${i + 1}',
        value: Formatters.price(tp),
        colors: context.colors,
        hit: isHit,
        showPill: true,
      );
    });
  }
}

// ---------------------------------------------------------------------------
// Header: direction icon + title + status pill + watermark
// ---------------------------------------------------------------------------
class _Header extends StatelessWidget {
  const _Header({required this.rec, required this.colors});

  final RecommendationModel rec;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final isBuy = rec.direction == TradeDirection.buy;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Watermark (LTR, subtle, top-start of the card in RTL = left).
        Text(
          rec.watermark,
          textDirection: TextDirection.ltr,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.label,
              letterSpacing: 0.5,
              color: colors.textMuted),
        ),
        const Spacer(),
        _DirectionBadge(isBuy: isBuy, colors: colors),
        const SizedBox(width: AyzrSpacing.sm),
        Text(
          isBuy ? l.t(S.buyRec) : l.t(S.sellRec),
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.cardTitle + 1,
              fontWeight: FontWeight.w700,
              color: colors.textPrimary),
        ),
        const SizedBox(width: AyzrSpacing.sm),
        _StatusPill(rec: rec, colors: colors),
      ],
    );
  }
}

class _DirectionBadge extends StatelessWidget {
  const _DirectionBadge({required this.isBuy, required this.colors});

  final bool isBuy;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final color = isBuy ? colors.success : colors.danger;
    return Container(
      width: 42,
      height: 42,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: isBuy ? colors.successContainer : colors.dangerContainer,
        border: Border.all(color: color.withValues(alpha: 0.6)),
      ),
      child: Icon(
        isBuy ? Icons.trending_up_rounded : Icons.trending_down_rounded,
        size: 22,
        color: color,
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.rec, required this.colors});

  final RecommendationModel rec;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final (label, color) = switch (rec.status) {
      RecommendationStatus.active => (l.t(S.statusActive), colors.primary),
      RecommendationStatus.tp1Hit => (l.t(S.statusTp1Hit), colors.success),
      RecommendationStatus.tp2Hit => (l.t(S.statusTp2Hit), colors.success),
      RecommendationStatus.tp3Completed =>
        (l.t(S.statusTp3Completed), colors.success),
      RecommendationStatus.slHit => (l.t(S.statusSlHit), colors.danger),
      RecommendationStatus.closedManual =>
        (l.t(S.statusClosedManual), colors.neutral),
      RecommendationStatus.beSecured => (l.t(S.statusBeSecured), colors.warning),
      RecommendationStatus.beHit => (l.t(S.statusBeHit), colors.ice),
    };
    final live = rec.isActive;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.pill),
        border: Border.all(color: color.withValues(alpha: 0.75)),
        color: color.withValues(alpha: 0.10),
        boxShadow: live
            ? [BoxShadow(color: colors.glow, blurRadius: 6, spreadRadius: 1)]
            : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (live) ...[
            _LiveDot(color: color),
            const SizedBox(width: 6),
          ],
          Text(
            label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.label + 0.5,
                fontWeight: FontWeight.w700,
                color: colors.textPrimary),
          ),
        ],
      ),
    );
  }
}

class _LiveDot extends StatelessWidget {
  const _LiveDot({required this.color});

  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 7,
      height: 7,
      decoration: BoxDecoration(shape: BoxShape.circle, color: color),
    );
  }
}

class _MetaLine extends StatelessWidget {
  const _MetaLine({required this.rec, required this.colors});

  final RecommendationModel rec;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final parts = <String>[
      if (rec.audience != null)
        switch (rec.audience!) {
          SubscriptionTier.free => 'FREE',
          SubscriptionTier.plus => 'PLUS',
          SubscriptionTier.pro => 'PRO',
          SubscriptionTier.vip => 'VIP',
        },
      Formatters.timeOfDay(rec.createdAt),
      rec.symbol,
    ];
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: 54),
      child: Text(
        parts.join(' • '),
        textDirection: TextDirection.ltr,
        textAlign: TextAlign.end,
        style: TextStyle(
            fontFamily: 'AYZR Sans',
            fontSize: AyzrType.bodySm,
            letterSpacing: 0.3,
            color: colors.textSecondary),
      ),
    );
  }
}

class _StateBanner extends StatelessWidget {
  const _StateBanner({
    required this.text,
    required this.color,
    required this.colors,
  });

  final String text;
  final Color color;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: color.withValues(alpha: 0.12),
        border: Border.all(color: color.withValues(alpha: 0.55)),
      ),
      child: Row(
        children: [
          Icon(Icons.flag_rounded, size: 18, color: color),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w700,
                  color: colors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}

class _SecuredRow extends StatelessWidget {
  const _SecuredRow({required this.colors, required this.rec});

  final AyzrColors colors;
  final RecommendationModel rec;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: colors.warningContainer,
        border: Border.all(color: colors.warning.withValues(alpha: 0.55)),
      ),
      child: Row(
        children: [
          Icon(Icons.shield_moon_rounded, size: 18, color: colors.warning),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              l.t(S.beSecuredMsg),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w600,
                  color: colors.textPrimary),
            ),
          ),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              rec.securedAt != null
                  ? Formatters.price(rec.securedAt)
                  : Formatters.price(rec.entry),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w800,
                  color: colors.warning),
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// TP progress nodes (RTL: TP1 at the reading start)
// ---------------------------------------------------------------------------
class _TargetProgress extends StatelessWidget {
  const _TargetProgress({required this.rec, required this.colors});

  final RecommendationModel rec;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final hit = rec.targetsHit;
    final slHit = rec.status == RecommendationStatus.slHit;
    final closed =
        rec.status == RecommendationStatus.closedManual && hit == 0;

    Widget node(int index, bool reached) {
      final isNext = !reached && hit == index && rec.isActive;
      final color = reached
          ? colors.success
          : slHit
              ? colors.danger
              : closed
                  ? colors.neutral
                  : isNext
                      ? colors.primary
                      : colors.textMuted;
      final active = isNext || hit == 3;
      return Column(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: reached
                  ? colors.successContainer
                  : colors.surfaceSecondary,
              border: Border.all(
                color: color.withValues(alpha: reached ? 0.8 : 0.45),
                width: active && !reached ? 1.6 : 1,
              ),
            ),
            child: Icon(
              reached
                  ? Icons.check_rounded
                  : isNext
                      ? Icons.outlined_flag_rounded
                      : Icons.schedule_rounded,
              size: 16,
              color: reached
                  ? colors.success
                  : isNext
                      ? colors.primary
                      : colors.textMuted,
            ),
          ),
          Text(
            'TP${index + 1}',
            textDirection: TextDirection.ltr,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.label,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.5,
                color: reached || isNext ? color : colors.textMuted),
          ),
        ],
      );
    }

    Widget connector(bool reached) => Container(
          height: 2,
          width: 26,
          margin: const EdgeInsets.only(bottom: 26),
          color: reached
              ? colors.success.withValues(alpha: 0.8)
              : colors.border,
        );

    return SizedBox(
      height: 64,
      child: Row(
        children: [
          for (int i = 0; i < 3; i++) ...[
            Expanded(child: node(i, hit > i)),
            if (i < 2) connector(hit > i + 1),
          ],
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Price rows
// ---------------------------------------------------------------------------
class _EntryRow extends StatelessWidget {
  const _EntryRow({
    required this.rec,
    required this.colors,
    this.onCalculator,
  });

  final RecommendationModel rec;
  final AyzrColors colors;
  final VoidCallback? onCalculator;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsetsDirectional.fromSTEB(10, 8, 14, 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: colors.cardEntryHighlight,
        border: Border.all(color: colors.primary.withValues(alpha: 0.55)),
      ),
      child: Row(
        children: [
          // Calculator opener (compact, non-dominant per spec 5.1).
          Material(
            color: colors.primary.withValues(alpha: 0.16),
            borderRadius: BorderRadius.circular(12),
            child: InkWell(
              borderRadius: BorderRadius.circular(12),
              onTap: onCalculator,
              child: Padding(
                padding: const EdgeInsets.all(9),
                child: Icon(Icons.calculate_outlined,
                    size: 18, color: colors.cyan),
              ),
            ),
          ),
          const Spacer(),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              Formatters.price(rec.entry),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.price,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.3,
                  color: colors.textPrimary),
            ),
          ),
          const SizedBox(width: 16),
          Text(
            l.t(S.entry),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                fontWeight: FontWeight.w600,
                color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _PriceRow extends StatelessWidget {
  const _PriceRow({
    required this.label,
    required this.value,
    required this.colors,
    required this.hit,
    required this.showPill,
  });

  final String label;
  final String value;
  final AyzrColors colors;
  final bool hit;
  final bool showPill;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsetsDirectional.fromSTEB(14, 9, 14, 9),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: hit ? colors.successContainer : colors.surfaceSecondary,
        border: Border.all(
            color: hit
                ? colors.success.withValues(alpha: 0.45)
                : colors.border),
      ),
      child: Row(
        children: [
          if (showPill)
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.pill),
                color: hit ? colors.success.withValues(alpha: 0.18) : null,
                border: hit
                    ? Border.all(color: colors.success.withValues(alpha: 0.6))
                    : Border.all(color: colors.border),
              ),
              child: Text(
                hit ? l.t(S.hit) : l.t(S.targeted),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.label + 0.5,
                    fontWeight: FontWeight.w700,
                    color: hit ? colors.success : colors.textMuted),
              ),
            ),
          const Spacer(),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              value,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.price - 1,
                  fontWeight: FontWeight.w800,
                  color: hit ? colors.success : colors.textPrimary),
            ),
          ),
          const SizedBox(width: 16),
          Text(
            label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                fontWeight: FontWeight.w600,
                color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _SlRow extends StatelessWidget {
  const _SlRow({required this.rec, required this.colors});

  final RecommendationModel rec;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final slHit = rec.status == RecommendationStatus.slHit;
    return Container(
      padding: const EdgeInsetsDirectional.fromSTEB(14, 9, 14, 9),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: slHit ? colors.dangerContainer : colors.surfaceSecondary,
        border: Border.all(
            color: slHit
                ? colors.danger.withValues(alpha: 0.55)
                : colors.border),
      ),
      child: Row(
        children: [
          Icon(Icons.shield_outlined,
              size: 18, color: slHit ? colors.danger : colors.textMuted),
          const Spacer(),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              Formatters.price(rec.stopLoss),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.price - 1,
                  fontWeight: FontWeight.w800,
                  color: colors.danger),
            ),
          ),
          const SizedBox(width: 16),
          Text(
            l.t(S.stopLoss),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                fontWeight: FontWeight.w600,
                color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Footer: like / register with counters (kept inside the card, spec 5.2)
// ---------------------------------------------------------------------------
class _CardFooter extends StatelessWidget {
  const _CardFooter({
    required this.rec,
    required this.colors,
    this.onLike,
    this.onRegister,
  });

  final RecommendationModel rec;
  final AyzrColors colors;
  final VoidCallback? onLike;
  final VoidCallback? onRegister;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: colors.footerInset,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        children: [
          _FooterAction(
            icon: Icons.bookmark_border_rounded,
            activeIcon: Icons.bookmark_rounded,
            label: '${l.t(S.registered)} (${rec.registrations})',
            active: rec.registered,
            colors: colors,
            onTap: onRegister,
          ),
          const Spacer(),
          _FooterAction(
            icon: Icons.favorite_border_rounded,
            activeIcon: Icons.favorite_rounded,
            label: '${l.t(S.liked)} (${rec.likes})',
            active: rec.liked,
            colors: colors,
            onTap: onLike,
          ),
        ],
      ),
    );
  }
}

class _FooterAction extends StatelessWidget {
  const _FooterAction({
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.active,
    required this.colors,
    this.onTap,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final bool active;
  final AyzrColors colors;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = active ? colors.cyan : colors.textSecondary;
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(AyzrRadii.inner),
      child: InkWell(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        onTap: onTap,
        child: Padding(
          padding:
              const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          child: Row(
            children: [
              Icon(active ? activeIcon : icon, size: 18, color: color),
              const SizedBox(width: 8),
              Text(
                label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                    color: active ? colors.ice : colors.textSecondary),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
