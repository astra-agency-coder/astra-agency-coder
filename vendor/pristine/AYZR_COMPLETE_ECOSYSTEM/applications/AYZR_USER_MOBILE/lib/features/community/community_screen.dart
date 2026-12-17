import 'package:flutter/services.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/app_header.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/state/phase.dart';
import '../../core/widgets/curved_bottom_nav.dart';
import '../../data/models/common_models.dart';
import 'community_controller.dart';

/// Community (U15) — read-only leaderboard: my public ID + performance badge,
/// top traders podium, ranked list. No friends/chat/profiles (spec limit).
class CommunityScreen extends StatelessWidget {
  const CommunityScreen({super.key, required this.navController});

  final NavVisibilityController navController;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final community = context.watch<CommunityController>();

    return SafeArea(
      bottom: false,
      child: community.phase == Phase.loading
          ? const LoadingState()
          : community.phase == Phase.error
              ? ErrorState(onRetry: () => context.read<CommunityController>().load())
              : CustomScrollView(
                  physics: const BouncingScrollPhysics(),
                  slivers: [
                    const SliverToBoxAdapter(child: AppHeader()),
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: AyzrSpacing.edge),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const SizedBox(height: AyzrSpacing.lg),
                            Text(
                              l.t(S.communityTitle),
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.screenTitle,
                                  fontWeight: FontWeight.w800,
                                  color: c.textPrimary),
                            ),
                            const SizedBox(height: AyzrSpacing.lg),
                            _MyPublicId(colors: c, summary: community.me),
                            const SizedBox(height: AyzrSpacing.lg),
                            Text(
                              l.t(S.topTraders),
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.sectionTitle,
                                  fontWeight: FontWeight.w700,
                                  color: c.textPrimary),
                            ),
                            const SizedBox(height: AyzrSpacing.md),
                          ],
                        ),
                      ),
                    ),
                    if (community.top.isEmpty)
                      const SliverFillRemaining(
                        hasScrollBody: false,
                        child: EmptyState(icon: Icons.emoji_events_outlined),
                      )
                    else
                      SliverPadding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: AyzrSpacing.edge),
                        sliver: SliverList.separated(
                          itemCount: community.top.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(height: AyzrSpacing.sm),
                          itemBuilder: (context, i) =>
                              _TraderRow(trader: community.top[i]),
                        ),
                      ),
                    const SliverToBoxAdapter(child: SizedBox(height: 130)),
                  ],
                ),
    );
  }
}

class _MyPublicId extends StatelessWidget {
  const _MyPublicId({required this.colors, required this.summary});

  final AyzrColors colors;
  final CommunitySummary? summary;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final s = summary;
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: colors.card,
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.badge_outlined, size: 20, color: colors.cyan),
              const SizedBox(width: 10),
              Text(
                l.t(S.publicId),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: FontWeight.w600,
                    color: colors.textSecondary),
              ),
              const Spacer(),
              Text(
                s?.publicId ?? '—',
                textDirection: TextDirection.ltr,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1,
                    color: colors.textPrimary),
              ),
              const SizedBox(width: 10),
              _CopyButton(value: s?.publicId ?? ''),
            ],
          ),
          const SizedBox(height: AyzrSpacing.md),
          Divider(color: colors.border),
          const SizedBox(height: AyzrSpacing.md),
          Row(
            children: [
              _perf(Formatters.percent(s?.winRate ?? 0), l.t(S.winRate)),
              _vline(),
              _perf(Formatters.pips(s?.netPoints ?? 0), l.t(S.netPoints),
                  color: (s?.netPoints ?? 0) >= 0 ? colors.success : colors.danger),
              _vline(),
              _perf('${s?.streak ?? 0}', l.t(S.streak)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _perf(String value, String label, {Color? color}) => Expanded(
        child: Column(
          children: [
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                value,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.price - 2,
                    fontWeight: FontWeight.w800,
                    color: color ?? colors.textPrimary),
              ),
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption - 0.5,
                  color: colors.textMuted),
            ),
          ],
        ),
      );

  Widget _vline() => Container(width: 1, height: 36, color: colors.border);
}

class _CopyButton extends StatelessWidget {
  const _CopyButton({required this.value});

  final String value;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: value.isEmpty
            ? null
            : () async {
                await Clipboard.setData(ClipboardData(text: value));
                if (context.mounted) {
                  AppSnackbars.success(context, l.t(S.copied));
                }
              },
        child: Padding(
          padding: const EdgeInsets.all(6),
          child:
              Icon(Icons.copy_rounded, size: 16, color: c.textSecondary),
        ),
      ),
    );
  }
}

class _TraderRow extends StatelessWidget {
  const _TraderRow({required this.trader});

  final CommunityTrader trader;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final positive = trader.pips >= 0;
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.md),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          // Rank + initials avatar.
          Stack(
            alignment: AlignmentDirectional.bottomStart,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: c.primary.withValues(alpha: 0.12),
                  border:
                      Border.all(color: c.primary.withValues(alpha: 0.5)),
                ),
                child: Center(
                  child: Text(
                    trader.initials ?? '?',
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.body,
                        fontWeight: FontWeight.w800,
                        color: c.cyan),
                  ),
                ),
              ),
              PositionedDirectional(
                start: -2,
                bottom: -2,
                child: Container(
                  width: 18,
                  height: 18,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: trader.rank <= 3
                        ? c.warning
                        : c.surfaceSecondary,
                    border: Border.all(color: c.border),
                  ),
                  child: Center(
                    child: Text(
                      '${trader.rank}',
                      textDirection: TextDirection.ltr,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          color:
                              trader.rank <= 3 ? c.bgBase : c.textSecondary),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(width: AyzrSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        trader.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            fontWeight: FontWeight.w700,
                            color: c.textPrimary),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(AyzrRadii.pill),
                        border: Border.all(color: c.border),
                        color: c.surfaceSecondary,
                      ),
                      child: Text(
                        trader.tier,
                        textDirection: TextDirection.ltr,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: 9.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.5,
                            color: c.textSecondary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Text(
                      l.t(S.pips),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption,
                          color: c.textMuted),
                    ),
                    const SizedBox(width: 6),
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        '${Formatters.pips(trader.pips)}  •  ${trader.trades} ${l.t(S.trades)}  •  ${Formatters.percent(trader.winRate)}',
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            fontWeight: FontWeight.w600,
                            color: c.textSecondary),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              Formatters.pips(trader.pips),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  fontWeight: FontWeight.w800,
                  color: positive ? c.success : c.danger),
            ),
          ),
        ],
      ),
    );
  }
}
