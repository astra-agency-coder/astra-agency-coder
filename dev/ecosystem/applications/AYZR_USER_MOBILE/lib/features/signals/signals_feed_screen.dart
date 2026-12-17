import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/state/phase.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/app_header.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/curved_bottom_nav.dart';
import '../../data/models/recommendation_model.dart';
import '../../data/models/user_model.dart';
import '../auth/auth_controller.dart';
import 'signal_detail_screen.dart' show showLotCalculatorSheet;
import 'signals_controller.dart';
import 'widgets/recommendation_card.dart';

/// Signals feed (U03/U04): VIP contact (VIP only) → analyst messages &
/// recommendation cards (newest at bottom, chat-style). Edited signals are
/// re-surfaced at the top as a linked copy (see SignalsController).
class SignalsFeedScreen extends StatefulWidget {
  const SignalsFeedScreen({super.key, required this.navController});

  final NavVisibilityController navController;

  @override
  State<SignalsFeedScreen> createState() => _SignalsFeedScreenState();
}

class _SignalsFeedScreenState extends State<SignalsFeedScreen>
    with NavScrollHideMixin {
  @override
  NavVisibilityController get navController => widget.navController;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final signals = context.watch<SignalsController>();
    final user = context.watch<AuthController>().user;
    final isVip = user?.tier == SubscriptionTier.vip;

    return SafeArea(
      bottom: false,
      child: signals.phase == Phase.loading && signals.items.isEmpty
          ? const LoadingState()
          : signals.phase == Phase.error && signals.items.isEmpty
              ? ErrorState(
                  onRetry: () => context.read<SignalsController>().load())
              : CustomScrollView(
                  controller: scrollController,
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
                            if (isVip)
                              PrimaryButton(
                                label: l.t(S.contactAnalyst),
                                icon: Icons.support_agent_rounded,
                                height: 50,
                                onPressed: () => Navigator.of(context,
                                        rootNavigator: true)
                                    .pushNamed('/vip-chat'),
                              ),
                            const SizedBox(height: AyzrSpacing.lg),
                          ],
                        ),
                      ),
                    ),
                    if (signals.items.isEmpty)
                      const SliverFillRemaining(
                        child: EmptyState(
                          icon: Icons.show_chart_rounded,
                        ),
                      )
                    else
                      SliverPadding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: AyzrSpacing.edge),
                        sliver: SliverList.separated(
                          itemCount: signals.items.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(height: AyzrSpacing.lg),
                          itemBuilder: (context, i) {
                            final rec =
                                signals.items[signals.items.length - 1 - i];
                            return _FeedItem(rec: rec);
                          },
                        ),
                      ),
                    const SliverToBoxAdapter(
                        child: SizedBox(height: 120)),
                  ],
                ),
    );
  }
}

class _FeedItem extends StatelessWidget {
  const _FeedItem({required this.rec});

  final RecommendationModel rec;

  @override
  Widget build(BuildContext context) {
    if (rec.isLocked) return _LockedCard(rec: rec);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (rec.isLinkedCopy) _LinkedBadge(rec: rec),
        if (rec.note != null && rec.note!.isNotEmpty)
          AnalystBubble(text: rec.note!, time: rec.createdAt),
        RecommendationCard(
          rec: rec,
          onOpenDetails: () => Navigator.of(context, rootNavigator: true)
              .pushNamed('/signal-detail', arguments: rec.id),
          onOpenCalculator: () => showLotCalculatorSheet(context, rec),
          onToggleLike: () =>
              context.read<SignalsController>().toggleLike(rec.id),
          onToggleRegister: () =>
              context.read<SignalsController>().toggleRegister(rec.id),
        ),
      ],
    );
  }
}

/// Linked-edit badge: shown above the fresh copy that re-surfaced at the
/// top after the analyst edited the original recommendation.
class _LinkedBadge extends StatelessWidget {
  const _LinkedBadge({required this.rec});

  final RecommendationModel rec;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Container(
      margin: const EdgeInsets.only(bottom: AyzrSpacing.sm),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.pill),
        color: c.primary.withValues(alpha: 0.10),
        border: Border.all(color: c.primary.withValues(alpha: 0.6)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.link_rounded, size: 14, color: c.primary),
          const SizedBox(width: 6),
          Text(
            '${l.t(S.recLinkedTo)} ${rec.watermark.isEmpty ? rec.id : rec.watermark}',
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: FontWeight.w700,
                color: c.primary),
          ),
        ],
      ),
    );
  }
}

/// Locked old signal — compact, respects composition, no content leak.
class _LockedCard extends StatelessWidget {
  const _LockedCard({required this.rec});

  final RecommendationModel rec;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: context.colors.card,
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: c.surfaceSecondary,
            ),
            child: Icon(Icons.lock_rounded, size: 18, color: c.textMuted),
          ),
          const SizedBox(width: AyzrSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  '${l.t(S.recDetails)} • ${rec.watermark}',
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      fontWeight: FontWeight.w600,
                      color: c.textSecondary),
                ),
                const SizedBox(height: 4),
                Text(
                  Formatters.timeOfDay(rec.createdAt),
                  textDirection: TextDirection.ltr,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: c.textMuted),
                ),
              ],
            ),
          ),
          Icon(Icons.chevron_left_rounded, size: 22, color: c.textMuted),
        ],
      ),
    );
  }

  AyzrColors colors(BuildContext context) => context.colors;
}

/// Analyst text bubble (RTL: from the reading start; LTR mirrored).
class AnalystBubble extends StatelessWidget {
  const AnalystBubble({super.key, required this.text, required this.time});

  final String text;
  final DateTime time;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: Container(
        margin: const EdgeInsets.only(bottom: AyzrSpacing.lg),
        padding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        constraints: BoxConstraints(
            maxWidth: MediaQuery.sizeOf(context).width * 0.78),
        decoration: BoxDecoration(
          color: context.colors.cardElevated,
          borderRadius: BorderRadiusDirectional.only(
            topStart: const Radius.circular(AyzrRadii.inner + 2),
            topEnd: const Radius.circular(AyzrRadii.inner + 2),
            bottomStart: const Radius.circular(4),
            bottomEnd: Radius.circular(AyzrRadii.inner + 2),
          ),
          border: Border.all(color: c.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              text,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  height: 1.6,
                  color: c.textPrimary),
            ),
            const SizedBox(height: 6),
            Text(
              Formatters.timeOfDay(time),
              textDirection: TextDirection.ltr,
              textAlign: TextAlign.end,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.label,
                  color: c.textMuted),
            ),
          ],
        ),
      ),
    );
  }

  AyzrColors colors(BuildContext context) => context.colors;
}
