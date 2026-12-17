import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/app_header.dart';
import '../../core/widgets/common_widgets.dart';
import '../../core/widgets/curved_bottom_nav.dart';
import '../../data/models/common_models.dart';
import '../../data/models/user_model.dart';
import '../../core/state/phase.dart';
import '../../core/widgets/profit_curve_chart.dart';
import '../community/community_controller.dart';

/// Account (U16/U17): tier-aware profile card (FREE/PLUS/PRO/VIP approved
/// visuals), performance ledger, last-5 trades, USDT (TRC20) wallet card,
/// support + settings buttons, logout. Shows only fields the system has.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key, required this.navController});

  final NavVisibilityController navController;

  @override
  Widget build(BuildContext context) {
    final profile = context.watch<ProfileController>();
    final user = profile.user;

    return SafeArea(
      bottom: false,
      child: user == null
          ? const LoadingState()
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
                        _TierProfileCard(user: user),
                        const SizedBox(height: AyzrSpacing.lg),
                        _PerformanceCard(
                            stats: profile.performance,
                            phase: profile.phase),
                        const SizedBox(height: AyzrSpacing.lg),
                        const _WalletCard(),
                        const SizedBox(height: AyzrSpacing.md),
                        _ActionButtons(),
                        const SizedBox(height: AyzrSpacing.md),
                        SecondaryButton(
                          label: context
                              .read<LocalizationController>()
                              .t(S.logout),
                          icon: Icons.logout_rounded,
                          danger: true,
                          expand: true,
                          onPressed: () => _confirmLogout(context),
                        ),
                        const SizedBox(height: 130),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }

  Future<void> _confirmLogout(BuildContext context) async {
    final l = context.read<LocalizationController>();
    final confirmed = await showAppConfirmDialog(
      context,
      title: l.t(S.logoutConfirmTitle),
      message: l.t(S.logoutConfirmMsg),
      confirmLabel: l.t(S.logout),
      danger: true,
    );
    if (confirmed == true && context.mounted) {
      await context.read<ProfileController>().logout();
      if (context.mounted) {
        Navigator.of(context, rootNavigator: true)
            .pushNamedAndRemoveUntil('/login', (_) => false);
      }
    }
  }
}

/// Tier personalities (brief 6): same page, different badge/material.
class _TierProfileCard extends StatelessWidget {
  const _TierProfileCard({required this.user});

  final UserModel user;

  TierVisual get _visual => switch (user.tier) {
        SubscriptionTier.free => TierVisual.free,
        SubscriptionTier.plus => TierVisual.plus,
        SubscriptionTier.pro => TierVisual.pro,
        SubscriptionTier.vip => TierVisual.vip,
      };

  String _tierLabel(LocalizationController l) => switch (user.tier) {
        SubscriptionTier.free => l.t(S.tierFree),
        SubscriptionTier.plus => l.t(S.tierPlus),
        SubscriptionTier.pro => l.t(S.tierPro),
        SubscriptionTier.vip => l.t(S.tierVip),
      };

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final visual = _visual;
    final accent = visual.accent(c.isDark);

    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.xl),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        gradient: c.tierGradient(visual),
        border: Border.all(color: accent.withValues(alpha: 0.55)),
        boxShadow: [
          BoxShadow(color: accent.withValues(alpha: 0.18), blurRadius: 24),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Avatar with tier icon.
          Center(
            child: Container(
              width: 86,
              height: 86,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: c.bgBase.withValues(alpha: 0.35),
                border: Border.all(color: accent.withValues(alpha: 0.8), width: 1.5),
                boxShadow: [
                  BoxShadow(
                      color: accent.withValues(alpha: 0.35), blurRadius: 18),
                ],
              ),
              child: Icon(_tierIcon, size: 36, color: accent),
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          Center(
            child: Text(
              user.name,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.sectionTitle + 1,
                  fontWeight: FontWeight.w800,
                  color: c.textPrimary),
            ),
          ),
          const SizedBox(height: 4),
          Center(
            child: Text(
              user.email,
              textDirection: TextDirection.ltr,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: c.textSecondary),
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          Center(
            child: Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.pill),
                border: Border.all(color: accent.withValues(alpha: 0.85)),
                color: accent.withValues(alpha: 0.14),
                boxShadow: [
                  BoxShadow(
                      color: accent.withValues(alpha: 0.25), blurRadius: 10),
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(_tierIcon, size: 15, color: accent),
                  const SizedBox(width: 6),
                  Text(
                    _tierLabel(l),
                    textDirection: TextDirection.ltr,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.5,
                        color: c.textPrimary),
                  ),
                ],
              ),
            ),
          ),
          if (user.renewalDate != null) ...[
            const SizedBox(height: AyzrSpacing.md),
            Center(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.autorenew_rounded,
                      size: 14, color: c.textMuted),
                  const SizedBox(width: 6),
                  Text(
                    '${l.t(S.renewsOn)} ',
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption,
                        color: c.textMuted),
                  ),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      Formatters.dateYMD(user.renewalDate!),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption,
                          fontWeight: FontWeight.w700,
                          color: c.textSecondary),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  IconData get _tierIcon => switch (_visual) {
        TierVisual.free => Icons.person_outline_rounded,
        TierVisual.plus => Icons.add_circle_outline_rounded,
        TierVisual.pro => Icons.flash_on_rounded,
        TierVisual.vip => Icons.workspace_premium_rounded,
      };
}

class _PerformanceCard extends StatelessWidget {
  const _PerformanceCard({required this.stats, required this.phase});

  final PerformanceStats? stats;
  final Phase phase;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();

    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  l.t(S.performanceHistory),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.sectionTitle - 1,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary),
                ),
              ),
              Icon(Icons.insert_chart_outlined_rounded,
                  size: 18, color: c.textMuted),
            ],
          ),
          const SizedBox(height: AyzrSpacing.lg),
          if (phase == Phase.loading)
            const LoadingState(height: 110)
          else if (stats == null)
            SizedBox(
              height: 110,
              child: EmptyState(title: l.t(S.emptyGeneric)),
            )
          else ...[
            // User profit curve — cumulative pips over the recorded trades,
            // neon-blue line with glow + soft fill (approved accent).
            ProfitCurveChart(trades: stats!.lastTrades),
            const SizedBox(height: AyzrSpacing.lg),
            // 4 stats box.
            Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                color: c.surfaceSecondary,
                border: Border.all(color: c.border),
              ),
              child: Row(
                children: [
                  _stat(c, Formatters.pips(stats!.netPoints),
                      stats!.netPoints >= 0 ? c.success : c.danger, l.t(S.netPoints)),
                  _line(c),
                  _stat(c, Formatters.percent(stats!.winRate), c.primary, l.t(S.winRate)),
                  _line(c),
                  _stat(c, '${stats!.streak}', c.success, l.t(S.streak)),
                  _line(c),
                  _stat(c, '${stats!.trades}', c.ice, l.t(S.trades)),
                ],
              ),
            ),
            if (stats!.lastTrades.isNotEmpty) ...[
              const SizedBox(height: AyzrSpacing.lg),
              Text(
                l.t(S.last5Trades),
                textAlign: TextAlign.end,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    fontWeight: FontWeight.w600,
                    color: c.textMuted),
              ),
              const SizedBox(height: AyzrSpacing.sm),
              for (final t in stats!.lastTrades.take(5))
                _TradeRow(trade: t),
            ],
          ],
        ],
      ),
    );
  }

  Widget _stat(AyzrColors colors, String v, Color color, String label) => Expanded(
        child: Column(
          children: [
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                v,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.price - 3,
                    fontWeight: FontWeight.w800,
                    color: color),
              ),
            ),
            const SizedBox(height: 3),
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

  Widget _line(AyzrColors colors) => Container(
        width: 1,
        height: 32,
        color: colors.border,
        margin: const EdgeInsets.symmetric(horizontal: 2),
      );
}

class _TradeRow extends StatelessWidget {
  const _TradeRow({required this.trade});

  final PastTrade trade;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final isBuy = trade.direction;
    final positive = trade.pips >= 0;
    return Container(
      margin: const EdgeInsets.only(bottom: 6),
      padding:
          const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: c.surfaceSecondary,
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              color:
                  isBuy ? c.successContainer : c.dangerContainer,
            ),
            child: Icon(
              isBuy
                  ? Icons.trending_up_rounded
                  : Icons.trending_down_rounded,
              size: 16,
              color: isBuy ? c.success : c.danger,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              '${trade.symbol} • ${isBuy ? 'BUY' : 'SELL'}',
              textDirection: TextDirection.ltr,
              textAlign: TextAlign.start,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w700,
                  color: c.textPrimary),
            ),
          ),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              Formatters.pips(trade.pips),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w800,
                  color: positive ? c.success : c.danger),
            ),
          ),
        ],
      ),
    );
  }
}

class _WalletCard extends StatelessWidget {
  const _WalletCard();

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: c.primary.withValues(alpha: 0.14),
              border: Border.all(color: c.primary.withValues(alpha: 0.6)),
            ),
            child: Icon(Icons.currency_exchange_rounded,
                size: 20, color: c.cyan),
          ),
          const SizedBox(width: AyzrSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l.t(S.paymentWallet),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm + 0.5,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary),
                ),
                const SizedBox(height: 3),
                Text(
                  l.t(S.walletSub),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: c.textMuted),
                ),
              ],
            ),
          ),
          Text(
            'TRC20',
            textDirection: TextDirection.ltr,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.label,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.5,
                color: c.textMuted),
          ),
        ],
      ),
    );
  }
}

class _ActionButtons extends StatelessWidget {
  const _ActionButtons();

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Row(
      children: [
        Expanded(
          child: _IconAction(
            icon: Icons.help_outline_rounded,
            label: l.t(S.helpTitle),
            colors: c,
            onTap: () =>
                Navigator.of(context, rootNavigator: true).pushNamed('/help'),
          ),
        ),
        const SizedBox(width: AyzrSpacing.md),
        Expanded(
          child: _IconAction(
            icon: Icons.headset_mic_outlined,
            label: l.t(S.support),
            colors: c,
            onTap: () =>
                Navigator.of(context, rootNavigator: true).pushNamed('/support'),
          ),
        ),
        const SizedBox(width: AyzrSpacing.md),
        Expanded(
          child: _IconAction(
            icon: Icons.settings_outlined,
            label: l.t(S.settingsTitle),
            colors: c,
            onTap: () =>
                Navigator.of(context, rootNavigator: true).pushNamed('/settings'),
          ),
        ),
      ],
    );
  }
}

class _IconAction extends StatelessWidget {
  const _IconAction({
    required this.icon,
    required this.label,
    required this.colors,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final AyzrColors colors;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: colors.card,
      borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        child: Container(
          height: 74,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
            border: Border.all(color: colors.border),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 20, color: colors.cyan),
              const SizedBox(height: 6),
              Text(
                label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: FontWeight.w600,
                    color: colors.textPrimary),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
