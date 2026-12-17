import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/l10n/app_strings.dart';
import '../../../core/l10n/localization_controller.dart';
import '../../../core/theme/design_tokens.dart';
import '../../../core/utils/formatters.dart';
import '../../../data/models/models.dart';

/// Analyst-side recommendation card (A01/A06) — same approved anatomy as the
/// trader feed plus analyst-visible extras: hit banner with pips pill,
/// per-target hit pills and the likes/registered summary line.
class AnalystSignalCard extends StatelessWidget {
  const AnalystSignalCard({super.key, required this.rec, this.compact = false});

  final AnalystRecommendation rec;
  final bool compact;

  Color _semantic(AyzrColors c) => switch (rec.status) {
        RecommendationStatus.active => c.primary,
        RecommendationStatus.tp1Hit ||
        RecommendationStatus.tp2Hit ||
        RecommendationStatus.tp3Completed =>
          c.success,
        RecommendationStatus.slHit => c.danger,
        RecommendationStatus.closedManual => c.neutral,
        RecommendationStatus.beSecured => c.warning,
        RecommendationStatus.beHit => c.ice,
      };

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final semantic = _semantic(c);
    final isBuy = rec.direction == TradeDirection.buy;

    return Container(
      decoration: BoxDecoration(
        color: c.card,
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        border: Border.all(color: c.border),
        boxShadow: [
          BoxShadow(
              color: semantic.withValues(alpha: 0.4),
              blurRadius: 22,
              offset: const Offset(0, 10)),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(height: 3, color: semantic),
            Padding(
              padding: const EdgeInsets.all(AyzrSpacing.lg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _header(context, c, l, isBuy),
                  const SizedBox(height: AyzrSpacing.sm),
                  _metaLine(c),
                  if (rec.status == RecommendationStatus.tp1Hit ||
                      rec.status == RecommendationStatus.tp2Hit) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _hitBanner(c, l),
                  ],
                  if (rec.status == RecommendationStatus.beSecured) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _securedRow(c, l),
                  ],
                  const SizedBox(height: AyzrSpacing.lg),
                  _TargetProgress(rec: rec, colors: c),
                  const SizedBox(height: AyzrSpacing.md),
                  _entryRow(c, l),
                  ..._targetRows(c, l),
                  _slRow(c, l),
                  if (rec.status == RecommendationStatus.beHit) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _stateBanner(c, l.t(S.beHitMsg), c.ice),
                  ],
                  if (rec.status == RecommendationStatus.tp3Completed) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _stateBanner(c, l.t(S.statusTp3Completed), c.success),
                  ],
                  if (rec.status == RecommendationStatus.slHit) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _stateBanner(c, l.t(S.statusSlHit), c.danger),
                  ],
                  if (rec.status == RecommendationStatus.closedManual) ...[
                    const SizedBox(height: AyzrSpacing.md),
                    _stateBanner(c, l.t(S.statusClosedManual), c.neutral),
                  ],
                  const SizedBox(height: AyzrSpacing.md),
                  _footer(c, l),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _header(
      BuildContext context, AyzrColors c, LocalizationController l, bool isBuy) {
    final statusLabel = switch (rec.status) {
      RecommendationStatus.active => l.t(S.statusActive),
      RecommendationStatus.tp1Hit => l.t(S.statusTp1Hit),
      RecommendationStatus.tp2Hit => l.t(S.statusTp2Hit),
      RecommendationStatus.tp3Completed => l.t(S.statusTp3Completed),
      RecommendationStatus.slHit => l.t(S.statusSlHit),
      RecommendationStatus.closedManual => l.t(S.statusClosedManual),
      RecommendationStatus.beSecured => l.t(S.statusBeSecured),
      RecommendationStatus.beHit => l.t(S.statusBeHit),
    };
    final live = !rec.isTerminal &&
        rec.status != RecommendationStatus.beSecured;
    return Row(
      children: [
        Text(
          rec.watermark,
          textDirection: TextDirection.ltr,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.label,
              color: c.textMuted),
        ),
        const Spacer(),
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: isBuy ? c.successContainer : c.dangerContainer,
            border:
                Border.all(color: (isBuy ? c.success : c.danger).withValues(alpha: 0.6)),
          ),
          child: Icon(
            isBuy ? Icons.trending_up_rounded : Icons.trending_down_rounded,
            size: 21,
            color: isBuy ? c.success : c.danger,
          ),
        ),
        const SizedBox(width: AyzrSpacing.sm),
        Text(
          isBuy ? l.t(S.buyRecTitle) : l.t(S.sellRecTitle),
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.cardTitle,
              fontWeight: FontWeight.w700,
              color: c.textPrimary),
        ),
        const SizedBox(width: AyzrSpacing.sm),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.pill),
            border: Border.all(color: _semantic(c).withValues(alpha: 0.75)),
            color: _semantic(c).withValues(alpha: 0.10),
            boxShadow: live
                ? [BoxShadow(color: c.glow, blurRadius: 6, spreadRadius: 1)]
                : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (live) ...[
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                      shape: BoxShape.circle, color: _semantic(c)),
                ),
                const SizedBox(width: 6),
              ],
              Text(
                statusLabel,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.label + 0.5,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _metaLine(AyzrColors c) {
    final aud = rec.audiences.isEmpty
        ? ''
        : rec.audiences.map((a) => switch (a) {
              AudienceSegment.free => 'Free',
              AudienceSegment.pro => 'Pro',
              AudienceSegment.vipGold => 'VIP Gold',
            }).join(' · ');
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: 52),
      child: Text(
        ['VIP', Formatters.timeOfDay(rec.createdAt), rec.symbol, if (aud.isNotEmpty) aud]
            .join(' • '),
        textDirection: TextDirection.ltr,
        textAlign: TextAlign.end,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
            fontFamily: 'AYZR Sans',
            fontSize: AyzrType.bodySm,
            color: c.textSecondary),
      ),
    );
  }

  Widget _hitBanner(AyzrColors c, LocalizationController l) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: c.successContainer,
        border: Border.all(color: c.success.withValues(alpha: 0.6)),
      ),
      child: Row(
        children: [
          Icon(Icons.check_rounded, size: 20, color: c.success),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              '${l.t(S.tp1HitBanner)} ${rec.targetsHit}',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  fontWeight: FontWeight.w700,
                  color: c.success),
            ),
          ),
          if (rec.lastHitPips != null)
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.pill),
                color: c.footerInset,
                border: Border.all(color: c.border),
              ),
              child: Text(
                '${Formatters.pips(rec.lastHitPips!)} pips',
                textDirection: TextDirection.ltr,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.label + 0.5,
                    fontWeight: FontWeight.w700,
                    color: c.textSecondary),
              ),
            ),
        ],
      ),
    );
  }

  Widget _securedRow(AyzrColors c, LocalizationController l) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          color: c.warningContainer,
          border: Border.all(color: c.warning.withValues(alpha: 0.55)),
        ),
        child: Row(
          children: [
            Icon(Icons.shield_moon_rounded, size: 18, color: c.warning),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                l.t(S.beSecuredMsg),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: FontWeight.w600,
                    color: c.textPrimary),
              ),
            ),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                Formatters.price(rec.securedAt ?? rec.entry),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: FontWeight.w800,
                    color: c.warning),
              ),
            ),
          ],
        ),
      );

  Widget _stateBanner(AyzrColors c, String text, Color color) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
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
                    color: c.textPrimary),
              ),
            ),
          ],
        ),
      );

  Widget _entryRow(AyzrColors c, LocalizationController l) => Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsetsDirectional.fromSTEB(12, 8, 14, 8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          color: c.cardEntryHighlight,
          border: Border.all(color: c.primary.withValues(alpha: 0.55)),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                color: c.primary.withValues(alpha: 0.16),
              ),
              child: Icon(Icons.calculate_outlined, size: 17, color: c.cyan),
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
                    color: c.textPrimary),
              ),
            ),
            const SizedBox(width: 16),
            Text(
              l.t(S.entry),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w600,
                  color: c.textSecondary),
            ),
          ],
        ),
      );

  List<Widget> _targetRows(AyzrColors c, LocalizationController l) {
    final hit = rec.targetsHit;
    return List.generate(3, (i) {
      final tp = [rec.tp1, rec.tp2, rec.tp3][i];
      if (tp == null) return const SizedBox.shrink();
      final isHit = hit > i;
      return Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsetsDirectional.fromSTEB(14, 9, 14, 9),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          color: isHit ? c.successContainer : c.surfaceSecondary,
          border: Border.all(
              color: isHit
                  ? c.success.withValues(alpha: 0.45)
                  : c.border),
        ),
        child: Row(
          children: [
            if (isHit) ...[
              Icon(Icons.check_rounded, size: 16, color: c.success),
              if (rec.lastHitPips != null && i == hit - 1) ...[
                const SizedBox(width: 6),
                Text(
                  Formatters.pips(rec.lastHitPips!),
                  textDirection: TextDirection.ltr,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.label + 0.5,
                      fontWeight: FontWeight.w700,
                      color: c.success),
                ),
              ],
            ] else
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.pill),
                  border: Border.all(color: c.border),
                ),
                child: Text(
                  l.t(S.targeted),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.label + 0.5,
                      color: c.textMuted),
                ),
              ),
            const Spacer(),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                Formatters.price(tp),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.price - 1,
                    fontWeight: FontWeight.w800,
                    color: isHit ? c.success : c.textPrimary),
              ),
            ),
            const SizedBox(width: 16),
            Text(
              '${l.t(S.target)} ${i + 1}',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w600,
                  color: c.textSecondary),
            ),
          ],
        ),
      );
    });
  }

  Widget _slRow(AyzrColors c, LocalizationController l) {
    final slHit = rec.status == RecommendationStatus.slHit;
    return Container(
      padding: const EdgeInsetsDirectional.fromSTEB(14, 9, 14, 9),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: slHit ? c.dangerContainer : c.surfaceSecondary,
        border: Border.all(
            color: slHit
                ? c.danger.withValues(alpha: 0.55)
                : c.border),
      ),
      child: Row(
        children: [
          Icon(Icons.shield_outlined,
              size: 18, color: slHit ? c.danger : c.textMuted),
          const Spacer(),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              Formatters.price(rec.stopLoss),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.price - 1,
                  fontWeight: FontWeight.w800,
                  color: c.danger),
            ),
          ),
          const SizedBox(width: 16),
          Text(
            l.t(S.stopLoss),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                fontWeight: FontWeight.w600,
                color: c.textSecondary),
          ),
        ],
      ),
    );
  }

  Widget _footer(AyzrColors c, LocalizationController l) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
          color: c.footerInset,
          border: Border.all(color: c.border),
        ),
        child: Row(
          children: [
            Icon(Icons.bookmark_border_rounded,
                size: 17, color: c.textSecondary),
            const SizedBox(width: 8),
            Text(
              '${l.t(S.registered)} (${rec.registrations})',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: c.textSecondary),
            ),
            const Spacer(),
            Text(
              '${l.t(S.liked)} (${rec.likes})',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: c.textSecondary),
            ),
            const SizedBox(width: 8),
            Icon(Icons.favorite_border_rounded,
                size: 17, color: c.textSecondary),
          ],
        ),
      );
}

class _TargetProgress extends StatelessWidget {
  const _TargetProgress({required this.rec, required this.colors});

  final AnalystRecommendation rec;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final hit = rec.targetsHit;
    final slHit = rec.status == RecommendationStatus.slHit;

    Widget node(int index, bool reached) {
      final isNext = !reached &&
          hit == index &&
          (rec.status == RecommendationStatus.active ||
              rec.status == RecommendationStatus.tp1Hit ||
              rec.status == RecommendationStatus.tp2Hit);
      final color = reached
          ? colors.success
          : slHit
              ? colors.danger
              : isNext
                  ? colors.primary
                  : colors.textMuted;
      return Column(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color:
                  reached ? colors.successContainer : colors.surfaceSecondary,
              border: Border.all(
                color: color.withValues(alpha: reached ? 0.8 : 0.45),
                width: isNext && !reached ? 1.6 : 1,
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
