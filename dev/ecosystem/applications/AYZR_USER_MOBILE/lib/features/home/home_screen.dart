import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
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
import '../../data/models/common_models.dart';
import 'home_controller.dart';

/// Home (U01) — exact approved structure:
/// header → session pulse → upcoming news strip → banners carousel →
/// platform numbers (3 columns) → live broadcast title → VIP hint card.
/// NO balances, NO deposits, NO charts, NO signal list on home.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.navController});

  final NavVisibilityController navController;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen>
    with NavScrollHideMixin, SingleTickerProviderStateMixin {
  @override
  NavVisibilityController get navController => widget.navController;

  late final TickerProvider vsync = this;
  Timer? _countdownTick;
  Duration? _newsCountdown;

  @override
  void initState() {
    super.initState();
    _countdownTick = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      final news = context.read<HomeController>().news;
      final target = news?.publishedAt;
      if (target != null) {
        setState(() => _newsCountdown = target.difference(DateTime.now()));
      }
    });
  }

  @override
  void dispose() {
    _countdownTick?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final home = context.watch<HomeController>();

    return SafeArea(
      bottom: false,
      child: CustomScrollView(
        controller: scrollController,
        physics: const BouncingScrollPhysics(),
        slivers: [
          SliverToBoxAdapter(
            child: AppHeader(
              onSettings: () =>
                  Navigator.of(context, rootNavigator: true).pushNamed('/settings'),
            ),
          ),
          SliverToBoxAdapter(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SizedBox(height: AyzrSpacing.lg),
                // 1. Session pulse / market state
                _SessionPulse(session: home.session, colors: c),
                // 2. Upcoming news strip (when present)
                if (home.news != null) ...[
                  const SizedBox(height: AyzrSpacing.md),
                  _NewsStrip(
                      colors: c,
                      title: '${l.t(S.upcomingNews)}: ${home.news!.title}',
                      countdown: _newsCountdown),
                ],
                // 3. Banners carousel (with graceful no-banners state)
                const SizedBox(height: AyzrSpacing.lg),
                _BannersCarousel(
                    banners: home.banners,
                    colors: c,
                    loading: home.phase == Phase.loading),
                // 4. Platform numbers
                const SizedBox(height: AyzrSpacing.xl),
                _PlatformNumbers(stats: home.stats, colors: c, l: l),
                // 5. AYZR AI Analysis entry (أمر التنفيذ قسم 10 — شاشة حقيقية)
                const SizedBox(height: AyzrSpacing.xl),
                _SectionTitle(colors: c, title: l.t(S.aiTitle)),
                const SizedBox(height: AyzrSpacing.md),
                GestureDetector(
                  onTap: () => Navigator.of(context, rootNavigator: true)
                      .pushNamed('/ai-analysis'),
                  child: Container(
                    padding: const EdgeInsets.all(AyzrSpacing.lg),
                    decoration: BoxDecoration(
                      color: c.card,
                      borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
                      border: Border.all(color: c.border),
                    ),
                    child: Row(children: [
                      Icon(Icons.auto_awesome_rounded, color: c.primary),
                      const SizedBox(width: AyzrSpacing.md),
                      Expanded(
                        child: Text(l.t(S.aiNote),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontSize: AyzrType.bodySm,
                                color: c.textSecondary)),
                      ),
                      Icon(Icons.chevron_right_rounded,
                          color: c.textSecondary),
                    ]),
                  ),
                ),
                // 6. Live broadcast section
                const SizedBox(height: AyzrSpacing.xl),
                _SectionTitle(colors: c, title: l.t(S.liveBroadcastTitle)),
                const SizedBox(height: AyzrSpacing.md),
                _LiveStreamHint(colors: c, l: l),
                const SizedBox(height: 120),
              ],
            ).paddingH(),
          ),
        ],
      ),
    );
  }
}

extension on Widget {
  Widget paddingH() => Padding(
        padding: const EdgeInsets.symmetric(horizontal: AyzrSpacing.edge),
        child: this,
      );
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.colors, required this.title});

  final AyzrColors colors;
  final String title;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.sectionTitle,
                fontWeight: FontWeight.w700,
                color: colors.textPrimary),
          ),
        ),
        _LiveBadge(colors: colors),
      ],
    );
  }
}

class _LiveBadge extends StatelessWidget {
  const _LiveBadge({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.pill),
        border: Border.all(color: colors.success.withValues(alpha: 0.6)),
        color: colors.successContainer,
      ),
      child: Row(
        children: [
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: colors.success,
              boxShadow: [
                BoxShadow(color: colors.success.withValues(alpha: 0.6), blurRadius: 6),
              ],
            ),
          ),
          const SizedBox(width: 6),
          Text(
            l.t(S.live),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.label + 0.5,
                fontWeight: FontWeight.w700,
                color: colors.success),
          ),
        ],
      ),
    );
  }
}

class _SessionPulse extends StatelessWidget {
  const _SessionPulse({required this.session, required this.colors});

  final MarketSessionModel? session;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final active = session?.isActive ?? false;
    final name = session == null || session!.name.isEmpty
        ? (active ? l.t(S.live) : l.t(S.marketClosed))
        : '${session!.name} – ${session!.detail}';
    return Center(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.pill),
          border: Border.all(
              color: active
                  ? colors.success.withValues(alpha: 0.6)
                  : colors.border),
          color: active ? colors.successContainer : colors.surfaceSecondary,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              active ? Icons.bolt_rounded : Icons.nights_stay_rounded,
              size: 16,
              color: active ? colors.success : colors.textMuted,
            ),
            const SizedBox(width: 8),
            Text(
              active ? name : l.t(S.marketClosed),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w600,
                  color: active ? colors.success : colors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}

class _NewsStrip extends StatelessWidget {
  const _NewsStrip({
    required this.colors,
    required this.title,
    required this.countdown,
  });

  final AyzrColors colors;
  final String title;
  final Duration? countdown;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: colors.dangerContainer.withValues(alpha: 0.6),
        border: Border.all(color: colors.danger.withValues(alpha: 0.5)),
      ),
      child: Row(
        children: [
          Icon(Icons.campaign_rounded, size: 18, color: colors.danger),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w600,
                  color: colors.textPrimary),
            ),
          ),
          if (countdown != null)
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                Formatters.countdown(countdown!),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    fontWeight: FontWeight.w800,
                    color: colors.danger),
              ),
            ),
        ],
      ),
    );
  }
}

class _BannersCarousel extends StatefulWidget {
  const _BannersCarousel({
    required this.banners,
    required this.colors,
    required this.loading,
  });

  final List<BannerModel> banners;
  final AyzrColors colors;
  final bool loading;

  @override
  State<_BannersCarousel> createState() => _BannersCarouselState();
}

class _BannersCarouselState extends State<_BannersCarousel> {
  final PageController _page = PageController(viewportFraction: 1, initialPage: 0);
  int _current = 0;
  Timer? _autoRotate;

  @override
  void initState() {
    super.initState();
    _restartAutoRotate();
  }

  /// Auto-advance to the next banner every 3 seconds (wraps around).
  /// A manual swipe restarts the countdown so the user keeps control.
  void _restartAutoRotate() {
    _autoRotate?.cancel();
    _autoRotate = Timer.periodic(const Duration(seconds: 3), (_) {
      if (!mounted || widget.banners.length < 2) return;
      final next = (_current + 1) % widget.banners.length;
      _page.animateToPage(
        next,
        duration: AyzrDurations.pageFade,
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  void dispose() {
    _autoRotate?.cancel();
    _page.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.colors;
    if (widget.loading) {
      return const LoadingState(height: 190);
    }
    if (widget.banners.isEmpty) {
      // Approved no-banners state: keep composition, no unexplained void.
      return _BannerCard(
        banner: const BannerModel(
          id: 'default',
          title: '',
          subtitle: '',
        ),
        fallbackTitleKey: S.joinVipBannerTitle,
        fallbackSubKey: S.joinVipBannerSub,
        colors: c,
      );
    }
    return Column(
      children: [
        SizedBox(
          height: 230,
          child: PageView.builder(
            controller: _page,
            itemCount: widget.banners.length,
            onPageChanged: (i) {
              setState(() => _current = i);
              _restartAutoRotate();
            },
            itemBuilder: (context, i) =>
                _BannerCard(banner: widget.banners[i], colors: c),
          ),
        ),
        const SizedBox(height: AyzrSpacing.md),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (int i = 0; i < widget.banners.length; i++)
              AnimatedContainer(
                duration: AyzrDurations.pageFade,
                margin: const EdgeInsets.symmetric(horizontal: 4),
                height: 6,
                width: i == _current ? 22 : 6,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(99),
                  color:
                      i == _current ? c.primary : c.border,

               ),
              ),
          ],
        ),
      ],
    );
  }
}

class _BannerCard extends StatelessWidget {
  const _BannerCard({
    required this.banner,
    required this.colors,
    this.fallbackTitleKey,
    this.fallbackSubKey,
  });

  final BannerModel banner;
  final AyzrColors colors;
  final S? fallbackTitleKey;
  final S? fallbackSubKey;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final title =
        banner.title.isEmpty && fallbackTitleKey != null
            ? l.t(fallbackTitleKey!)
            : banner.title;
    final subtitle =
        banner.subtitle.isEmpty && fallbackSubKey != null
            ? l.t(fallbackSubKey!)
            : banner.subtitle;
    final hasCta = banner.hasCta;

    return ClipRRect(
      borderRadius: BorderRadius.circular(AyzrRadii.card),
      child: Container(
        height: 230,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topRight,
            end: Alignment.bottomLeft,
            colors: [
              colors.cardElevated,
              colors.bgBase,
            ],
          ),
          border: Border.all(color: colors.border),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (banner.imageUrl != null && banner.imageUrl!.isNotEmpty)
              CachedNetworkImage(
                imageUrl: banner.imageUrl!,
                fit: BoxFit.cover,
                errorWidget: (_, __, ___) => const SizedBox.shrink(),
              )
            else
              _AbstractBannerArt(colors: colors),
            // Contrast layer (approved banner anatomy).
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.bottomRight,
                  end: Alignment.topLeft,
                  stops: const [0, 0.55],
                  colors: [colors.scrim, Colors.transparent],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(AyzrSpacing.xl),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const Spacer(),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(AyzrRadii.pill),
                          border: Border.all(
                              color: colors.ice.withValues(alpha: 0.7)),
                          color: colors.bgBase.withValues(alpha: 0.55),
                        ),
                        child: Text(
                          l.t(S.featuredBanner),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.label,
                              fontWeight: FontWeight.w600,
                              color: colors.ice),
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Text(
                    title,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.screenTitle,
                        fontWeight: FontWeight.w800,
                        color: colors.textPrimary),
                  ),
                  const SizedBox(height: AyzrSpacing.sm),
                  Text(
                    subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        color: colors.textSecondary),
                  ),
                  const SizedBox(height: AyzrSpacing.lg),
                  if (hasCta)
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: _BannerCta(
                        label: banner.ctaLabel!,
                        colors: colors,
                        onTap: () {
                          final route = banner.ctaRoute;
                          if (route != null && route.isNotEmpty) {
                            Navigator.of(context, rootNavigator: true)
                                .pushNamed(route);
                          }
                        },
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _BannerCta extends StatelessWidget {
  const _BannerCta({
    required this.label,
    required this.colors,
    required this.onTap,
  });

  final String label;
  final AyzrColors colors;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(AyzrRadii.button + 2),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AyzrRadii.button + 2),
        child: Container(
          padding:
              const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.button + 2),
            gradient: colors.primaryGradient,
            boxShadow: [
              BoxShadow(color: colors.glow, blurRadius: 12, offset: const Offset(0, 4)),
            ],
          ),
          child: Text(
            label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.body,
                fontWeight: FontWeight.w700,
                color: colors.onPrimary),
          ),
        ),
      ),
    );
  }
}

/// Abstract gradient art for banners without an image (approved U02 variant):
/// soft blue flow lines + small dots, no external assets.
class _AbstractBannerArt extends StatelessWidget {
  const _AbstractBannerArt({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _BannerArtPainter(colors: colors),
    );
  }
}

class _BannerArtPainter extends CustomPainter {
  _BannerArtPainter({required this.colors});

  final AyzrColors colors;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..color = colors.primary.withValues(alpha: 0.35);
    for (final dy in [size.height * 0.28, size.height * 0.5, size.height * 0.72]) {
      final path = Path()
        ..moveTo(0, dy)
        ..cubicTo(size.width * 0.3, dy - 26, size.width * 0.6, dy + 22,
            size.width, dy - 12);
      canvas.drawPath(path, paint);
    }
    final dot = Paint()..color = colors.cyan.withValues(alpha: 0.5);
    canvas.drawCircle(Offset(size.width * 0.22, size.height * 0.3), 2, dot);
    canvas.drawCircle(Offset(size.width * 0.7, size.height * 0.24), 1.6,
        dot..color = colors.ice.withValues(alpha: 0.6));
    canvas.drawCircle(Offset(size.width * 0.5, size.height * 0.78), 1.8, dot);
  }

  @override
  bool shouldRepaint(covariant _BannerArtPainter old) => false;
}

class _PlatformNumbers extends StatelessWidget {
  const _PlatformNumbers({
    required this.stats,
    required this.colors,
    required this.l,
  });

  final PlatformStatsModel? stats;
  final AyzrColors colors;
  final LocalizationController l;

  @override
  Widget build(BuildContext context) {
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
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  color: colors.primary.withValues(alpha: 0.15),
                  border:
                      Border.all(color: colors.primary.withValues(alpha: 0.5)),
                ),
                child: Icon(Icons.bar_chart_rounded, size: 18, color: colors.cyan),
              ),
              const SizedBox(width: AyzrSpacing.md),
              Expanded(
                child: Text(
                  l.t(S.platformNumbers),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.sectionTitle,
                      fontWeight: FontWeight.w700,
                      color: colors.textPrimary),
                ),
              ),
              _FromManagementPill(colors: colors, label: l.t(S.fromManagement)),
            ],
          ),
          const SizedBox(height: AyzrSpacing.lg),
          Divider(color: colors.border),
          const SizedBox(height: AyzrSpacing.lg),
          _StatColumns(stats: stats, colors: colors),
        ],
      ),
    );
  }
}

class _FromManagementPill extends StatelessWidget {
  const _FromManagementPill({required this.colors, required this.label});

  final AyzrColors colors;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.pill),
        border: Border.all(color: colors.success.withValues(alpha: 0.55)),
        color: colors.successContainer,
      ),
      child: Text(
        label,
        style: TextStyle(
            fontFamily: 'AYZR Sans',
            fontSize: AyzrType.label + 0.5,
            fontWeight: FontWeight.w700,
            color: colors.success),
      ),
    );
  }
}

class _StatColumns extends StatelessWidget {
  const _StatColumns({required this.stats, required this.colors});

  final PlatformStatsModel? stats;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final s = stats;
    return SizedBox(
      height: 78,
      child: Row(
        children: [
          _col(
            icon: Icons.group_outlined,
            value: s == null ? '—' : Formatters.grouped(s.usersCount, suffix: '+'),
            valueColor: colors.textPrimary,
            label: l.t(S.usersCount),
          ),
          _vline(),
          _col(
            icon: Icons.trending_up_rounded,
            value: s == null ? '—' : Formatters.compactMoney(s.totalUserProfits),
            valueColor: colors.success,
            label: l.t(S.totalUserProfits),
          ),
          _vline(),
          _col(
            icon: Icons.workspace_premium_outlined,
            value:
                s == null ? '—' : Formatters.percent(s.avgVipProfitPercent),
            valueColor: colors.textPrimary,
            label: l.t(S.avgVipProfit),
          ),
        ],
      ),
    );
  }

  Widget _vline() => Container(
        width: 1,
        margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
        color: colors.border,
      );

  Widget _col({
    required IconData icon,
    required String value,
    required Color valueColor,
    required String label,
  }) =>
      Expanded(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(icon, size: 18, color: colors.textSecondary),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.price + 2,
                    fontWeight: FontWeight.w800,
                    color: valueColor),
              ),
            ),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption - 0.5,
                  color: colors.textMuted),
            ),
          ],
        ),
      );
}

class _LiveStreamHint extends StatelessWidget {
  const _LiveStreamHint({required this.colors, required this.l});

  final AyzrColors colors;
  final LocalizationController l;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: colors.surfaceSecondary,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              color: colors.primary.withValues(alpha: 0.14),
              border: Border.all(color: colors.primary.withValues(alpha: 0.5)),
            ),
            child: Icon(Icons.verified_user_outlined, size: 20, color: colors.cyan),
          ),
          const SizedBox(width: AyzrSpacing.md),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l.t(S.subscribersOnlyContent),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm + 0.5,
                      fontWeight: FontWeight.w700,
                      color: colors.textPrimary),
                ),
                const SizedBox(height: 3),
                Text(
                  l.t(S.interactionsOnlyOnSignals),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: colors.textMuted),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AyzrRadii.pill),
              border: Border.all(color: colors.primary.withValues(alpha: 0.8)),
              color: colors.primary.withValues(alpha: 0.1),
            ),
            child: Row(children: [
              Icon(Icons.workspace_premium_outlined, size: 13, color: colors.cyan),
              const SizedBox(width: 4),
              Text('VIP',
                  textDirection: TextDirection.ltr,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.label + 0.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 1,
                      color: colors.textPrimary)),
            ]),
          ),
        ],
      ),
    );
  }
}
