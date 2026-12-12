import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../models/models.dart';
import '../../providers/home_provider.dart';
import '../../widgets/timeline_view.dart';

/// Home screen (03 reference): session pulse pill, interactive promo banner
/// carousel, daily report card with one-tap PDF download, live feed hints.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final home = ref.watch(homeProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return RefreshIndicator(
      color: AyzrColors.gold,
      onRefresh: () => ref.read(homeProvider.notifier).loadAll(),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.only(top: 6, bottom: 24),
        children: [
          Center(child: SessionPulsePill(pulse: home.pulse)),
          const SizedBox(height: 4),
          if (home.pulse?.nextEvents.isNotEmpty ?? false) ...[
            const SizedBox(height: 10),
            _nextNewsStrip(context, home.pulse!, muted),
          ],

          // Featured banners carousel (admin-managed promotions).
          if (home.banners.isNotEmpty) ...[
            const SizedBox(height: 14),
            BannerCarousel(banners: home.banners),
          ],

          // Daily Market Report card with PDF download.
          if (home.report != null) ...[
            const SizedBox(height: 16),
            _dailyReportCard(context, ref, home.report!, isDark, muted),
          ],

          const SizedBox(height: 18),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text(
              l.activeTradingFeed,
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
            ),
          ),
          const SizedBox(height: 6),
          _marketHintCard(context, isDark, muted),
        ],
      ),
    );
  }

  Widget _nextNewsStrip(BuildContext context, SessionPulse pulse, Color muted) {
    final l = context.l10n;
    final event = pulse.nextEvents.first;
    final mins = (event.secondsRemaining / 60).ceil();
    final countdown = mins >= 1440
        ? '${(mins / 1440).ceil()} ${l.days}'
        : mins >= 60
            ? '${(mins / 60).ceil()} ${l.hours}'
            : '$mins ${l.minutes}';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: AyzrColors.crimson.withValues(alpha: 0.08),
          border: Border.all(color: AyzrColors.crimson.withValues(alpha: 0.4)),
        ),
        child: Row(
          children: [
            const Icon(Icons.warning_amber_rounded, size: 16, color: AyzrColors.crimson),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                '${l.nextNews}: ${context.l10n.isArabic ? event.titleAr : event.titleEn}',
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
              ),
            ),
            Text(
              countdown,
              textDirection: TextDirection.ltr,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w900,
                color: AyzrColors.crimson,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _dailyReportCard(
      BuildContext context, WidgetRef ref, DailyReport report, bool isDark, Color muted) {
    final l = context.l10n;
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        color: isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
        border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.4)),
        boxShadow: [
          BoxShadow(color: AyzrColors.gold.withValues(alpha: 0.12), blurRadius: 20),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    color: AyzrColors.gold.withValues(alpha: 0.14),
                    border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.5)),
                  ),
                  child: const Icon(Icons.picture_as_pdf_rounded,
                      size: 19, color: AyzrColors.goldBright),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(l.dailyReport,
                          style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w900)),
                      Text(l.dailyReportSubtitle, style: TextStyle(fontSize: 11, color: muted)),
                    ],
                  ),
                ),
                Text(
                  _date(report.reportDate),
                  textDirection: TextDirection.ltr,
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: muted),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text('${l.todaySummary}:', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            Text(
              context.l10n.isArabic ? report.summaryAr : report.summaryEn,
              style: TextStyle(fontSize: 12.5, height: 1.7, color: muted),
            ),
            if (report.supports.isNotEmpty || report.resistances.isNotEmpty) ...[
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _levelsBox(context, l.support, report.supports, AyzrColors.emerald),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _levelsBox(context, l.resistance, report.resistances, AyzrColors.crimson),
                  ),
                ],
              ),
            ],
            if ((context.l10n.isArabic ? report.outlookAr : report.outlookEn) != null) ...[
              const SizedBox(height: 10),
              Text(
                '📊 ${l.analystBrief}: ${context.l10n.isArabic ? report.outlookAr : report.outlookEn}',
                style: TextStyle(fontSize: 11.5, height: 1.6, color: muted),
              ),
            ],
            const SizedBox(height: 14),
            FilledButton.icon(
              style: FilledButton.styleFrom(
                backgroundColor: AyzrColors.gold.withValues(alpha: 0.14),
                foregroundColor: AyzrColors.goldBright,
                side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
                minimumSize: const Size.fromHeight(46),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              icon: const Icon(Icons.download_rounded, size: 19),
              label: Text(l.downloadReportPdf,
                  style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 13.5)),
              onPressed: () => _downloadPdf(context, ref),
            ),
          ],
        ),
      ),
    );
  }

  Widget _levelsBox(BuildContext context, String title, List<String> levels, Color color) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: color.withValues(alpha: 0.08),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: color)),
          const SizedBox(height: 4),
          for (final lv in levels.take(3))
            Text(
              lv,
              textDirection: TextDirection.ltr,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
            ),
        ],
      ),
    );
  }

  Widget _marketHintCard(BuildContext context, bool isDark, Color muted) {
    final l = context.l10n;
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
        border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.25)),
      ),
      child: Row(
        children: [
          const Icon(Icons.lock_clock_rounded, color: AyzrColors.goldBright, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l.copyProtected, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800)),
                const SizedBox(height: 2),
                Text(
                  l.interactionsExclusive,
                  style: TextStyle(fontSize: 11, color: muted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _downloadPdf(BuildContext context, WidgetRef ref) async {
    final messenger = ScaffoldMessenger.of(context);
    final bytes = await ref.read(homeProvider.notifier).downloadReportPdf();
    if (bytes == null || bytes.isEmpty) {
      messenger.showSnackBar(SnackBar(content: Text(context.l10n.networkError)));
      return;
    }
    // Persist to a shareable temp file and hand it to the OS viewer.
    final dir = Directory.systemTemp;
    final file = File('${dir.path}/AYZR-Daily-Report-${DateTime.now().millisecondsSinceEpoch}.pdf');
    await file.writeAsBytes(bytes);
    messenger.showSnackBar(
      SnackBar(content: Text('${context.l10n.saved}: ${file.path}')),
    );
  }

  static String _date(DateTime dt) => '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
}

/// Interactive carousel of the admin-managed promotional banners.
class BannerCarousel extends StatefulWidget {
  const BannerCarousel({super.key, required this.banners});

  final List<PromoBanner> banners;

  @override
  State<BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends State<BannerCarousel> {
  final PageController _controller = PageController(viewportFraction: 0.92);
  int _page = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      children: [
        SizedBox(
          height: 128,
          child: PageView.builder(
            controller: _controller,
            itemCount: widget.banners.length,
            onPageChanged: (i) => setState(() => _page = i),
            itemBuilder: (context, i) {
              final b = widget.banners[i];
              final title = context.l10n.isArabic ? b.titleAr : b.titleEn;
              final subtitle = context.l10n.isArabic ? (b.subtitleAr ?? '') : (b.subtitleEn ?? '');
              final cta = context.l10n.isArabic ? (b.ctaTextAr ?? '') : (b.ctaTextEn ?? '');
              return Container(
                margin: const EdgeInsets.symmetric(horizontal: 6),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20),
                  gradient: LinearGradient(
                    begin: AlignmentDirectional.centerStart,
                    end: AlignmentDirectional.centerEnd,
                    colors: [
                      AyzrColors.gold.withValues(alpha: 0.16),
                      (isDark ? AyzrColors.glassDark : AyzrColors.cardLight),
                    ],
                  ),
                  border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.55)),
                  boxShadow: [
                    BoxShadow(color: AyzrColors.gold.withValues(alpha: 0.18), blurRadius: 24),
                  ],
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            '${l.featured} ${i + 1}',
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            title,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w900, height: 1.3),
                          ),
                          if (subtitle.isNotEmpty)
                            Text(
                              subtitle,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 10.5,
                                color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
                              ),
                            ),
                        ],
                      ),
                    ),
                    if (cta.isNotEmpty)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(12),
                          color: AyzrColors.gold.withValues(alpha: 0.2),
                          border: Border.all(color: AyzrColors.gold),
                        ),
                        child: Text(
                          cta,
                          style: const TextStyle(
                            color: AyzrColors.goldBright,
                            fontWeight: FontWeight.w900,
                            fontSize: 12,
                          ),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: List.generate(widget.banners.length, (i) {
            return Container(
              width: _page == i ? 16 : 6,
              height: 6,
              margin: const EdgeInsets.symmetric(horizontal: 3),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                color: _page == i ? AyzrColors.goldBright : AyzrColors.gold.withValues(alpha: 0.3),
              ),
            );
          }),
        ),
      ],
    );
  }
}
