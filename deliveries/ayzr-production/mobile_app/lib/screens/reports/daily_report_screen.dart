import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../providers/home_provider.dart';

/// Daily Market Report screen (03 reference): full summary, key levels,
/// analyst outlook, one-tap watermarked PDF download button.
class DailyReportScreen extends ConsumerWidget {
  const DailyReportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final home = ref.watch(homeProvider);
    final report = home.report;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    if (report == null) {
      return RefreshIndicator(
        color: AyzrColors.gold,
        onRefresh: () => ref.read(homeProvider.notifier).loadReport(),
        child: ListView(
          children: [
            SizedBox(
              height: MediaQuery.of(context).size.height * 0.6,
              child: Center(
                child: Text(l.empty, style: TextStyle(color: muted)),
              ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      color: AyzrColors.gold,
      onRefresh: () => ref.read(homeProvider.notifier).loadReport(),
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        children: [
          // Header
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(20),
              color: AyzrColors.obsidian,
              border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.5)),
              boxShadow: [BoxShadow(color: AyzrColors.gold.withValues(alpha: 0.15), blurRadius: 24)],
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l.dailyReport,
                        style: const TextStyle(
                          color: AyzrColors.goldBright,
                          fontSize: 16,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        l.dailyReportSubtitle,
                        style: const TextStyle(color: Colors.white70, fontSize: 11),
                      ),
                    ],
                  ),
                ),
                Text(
                  _date(report.reportDate),
                  textDirection: TextDirection.ltr,
                  style: const TextStyle(
                    color: AyzrColors.goldBright,
                    fontWeight: FontWeight.w900,
                    fontSize: 13,
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),
          _section(context, l.todaySummary, l.isArabic ? report.summaryAr : report.summaryEn),

          if (report.supports.isNotEmpty || report.resistances.isNotEmpty) ...[
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(child: _levels(context, l.support, report.supports, AyzrColors.emerald)),
                const SizedBox(width: 10),
                Expanded(child: _levels(context, l.resistance, report.resistances, AyzrColors.crimson)),
              ],
            ),
          ],

          if ((l.isArabic ? report.outlookAr : report.outlookEn) != null) ...[
            const SizedBox(height: 14),
            _section(context, l.analystBrief, l.isArabic ? report.outlookAr! : report.outlookEn!),
          ],

          const SizedBox(height: 18),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: AyzrColors.gold.withValues(alpha: 0.14),
              foregroundColor: AyzrColors.goldBright,
              side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
              minimumSize: const Size.fromHeight(50),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            icon: const Icon(Icons.download_rounded),
            label: Text(
              l.downloadReportPdf,
              style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 14),
            ),
            onPressed: () => _downloadPdf(context, ref),
          ),
          const SizedBox(height: 8),
          Center(
            child: Text(
              l.copyProtected,
              style: TextStyle(fontSize: 10.5, color: muted),
            ),
          ),
        ],
      ),
    );
  }

  Widget _section(BuildContext context, String title, String body) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: Theme.of(context).cardTheme.color,
        border: Border.all(color: Theme.of(context).dividerColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w900)),
          const SizedBox(height: 6),
          Text(body, style: const TextStyle(fontSize: 12.5, height: 1.75)),
        ],
      ),
    );
  }

  Widget _levels(BuildContext context, String title, List<String> levels, Color color) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        color: color.withValues(alpha: 0.08),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: color)),
          const SizedBox(height: 6),
          for (final lv in levels)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 1.5),
              child: Text(
                lv,
                textDirection: TextDirection.ltr,
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800),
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
    final file = File(
        '${Directory.systemTemp.path}/AYZR-Daily-Report-${DateTime.now().millisecondsSinceEpoch}.pdf');
    await file.writeAsBytes(bytes);
    messenger.showSnackBar(
      SnackBar(content: Text('${context.l10n.saved} ✓')),
    );
  }

  static String _date(DateTime dt) =>
      '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
}
