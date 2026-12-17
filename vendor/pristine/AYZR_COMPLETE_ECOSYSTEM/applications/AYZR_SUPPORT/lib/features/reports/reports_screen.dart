import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/permissions/permissions.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';

/// Reports & statistics — management-scoped summaries computed from trusted
/// backend data. Recorded financial volumes are explicitly labeled as
/// recorded volumes (not final revenue) unless system accounting says so.
class ReportsScreen extends StatefulWidget {
  const ReportsScreen({super.key});

  @override
  State<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends State<ReportsScreen> {
  String _range = 'last30';
  ReportSummary? _report;
  bool _loading = true;
  bool _failed = false;
  bool _exporting = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    final repo = context.read<SupportRepository>();
    try {
      final r = await repo.reports(range: _range);
      if (!mounted) return;
      setState(() {
        _report = r;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  Future<void> _export(String format) async {
    if (_exporting) return;
    setState(() => _exporting = true);
    final repo = context.read<SupportRepository>();
    try {
      await repo.exportReport(report: 'summary', range: _range, format: format);
      if (!mounted) return;
      setState(() => _exporting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(context.t(S.exportedLogged),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: context.colors.textPrimary))));
    } catch (_) {
      if (!mounted) return;
      setState(() => _exporting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(context.t(S.networkError),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: context.colors.danger))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;
    final r = _report;
    final canExport =
        context.employee?.can(Permission.reportExport) ?? false;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.reportsTitle),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle,
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
        actions: [
          if (canExport)
            IconButton(
              onPressed: _exporting ? null : () => _export('csv'),
              icon: Icon(Icons.table_view_rounded,
                  size: 20, color: c.textSecondary),
              tooltip: l(S.exportCsv),
            ),
          if (canExport)
            IconButton(
              onPressed: _exporting ? null : () => _export('pdf'),
              icon: Icon(Icons.picture_as_pdf_rounded,
                  size: 20, color: c.textSecondary),
              tooltip: l(S.exportPdf),
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
            AyzrSpacing.edge, 0, AyzrSpacing.edge, AyzrSpacing.xxxl),
        children: [
          SizedBox(
            height: 38,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                for (final (key, label) in [
                  ('week', l(S.thisWeek)),
                  ('month', l(S.thisMonth)),
                  ('last30', l(S.last30Days)),
                ])
                  Padding(
                    padding: const EdgeInsetsDirectional.only(end: AyzrSpacing.sm),
                    child: GestureDetector(
                      onTap: () {
                        setState(() => _range = key);
                        _load();
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 13, vertical: 8),
                        decoration: BoxDecoration(
                          borderRadius:
                              BorderRadius.circular(AyzrRadii.pill),
                          color: _range == key
                              ? c.primary.withValues(alpha: 0.16)
                              : c.card,
                          border: Border.all(
                              color: _range == key
                                  ? c.primary.withValues(alpha: 0.7)
                                  : c.border),
                        ),
                        child: Text(label,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.caption + 0.5,
                                fontWeight: _range == key
                                    ? FontWeight.w700
                                    : FontWeight.w500,
                                color: _range == key
                                    ? c.cyan
                                    : c.textSecondary)),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          if (_loading)
            const LoadingBlock()
          else if (_failed || r == null)
            ErrorRetry(message: l(S.networkError), onRetry: _load)
          else ...[
            SectionCard(
              title: l(S.teamPerformance),
              icon: Icons.groups_rounded,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _metricRow(
                      l(S.ticketsReceived), Fmt.count(r.ticketsReceived), c),
                  _metricRow(
                      l(S.ticketsResolved), Fmt.count(r.ticketsResolved), c),
                  _metricRow(l(S.avgFirstResponse),
                      '${_mins(r.avgFirstResponseMin)} ${l(S.page)}', c),
                  _metricRow(l(S.avgResolution),
                      '${_mins(r.avgResolutionMin)} ${l(S.page)}', c),
                  _metricRow(
                      l(S.activatedSubs), Fmt.count(r.activatedSubs), c),
                  _metricRow(
                      l(S.suspendedSubs2), Fmt.count(r.suspendedSubs), c),
                ],
              ),
            ),
            const SizedBox(height: AyzrSpacing.md),
            SectionCard(
              title: l(S.tierDistribution),
              icon: Icons.donut_small_rounded,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _distribution(
                      'Pro', r.proCount, r.proCount + r.vipCount, c.cyan, c),
                  _distribution('VIP Gold', r.vipCount,
                      r.proCount + r.vipCount, const Color(0xFFB06AFF), c),
                ],
              ),
            ),
            const SizedBox(height: AyzrSpacing.md),
            SectionCard(
              title: l(S.paymentsByCurrency),
              icon: Icons.account_balance_wallet_rounded,
              trailing: Text(l(S.recordedVolumes),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption - 1,
                      color: c.textMuted)),
              child: r.byCurrency.isEmpty
                  ? Text(l(S.none),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 0.5,
                          color: c.textMuted))
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        for (final cv in r.byCurrency) ...[
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Row(
                              children: [
                                LtrText(cv.currency,
                                    style: TextStyle(
                                        fontFamily: 'AYZR Sans',
                                        fontSize: AyzrType.caption + 1,
                                        fontWeight: FontWeight.w800,
                                        color: c.textPrimary)),
                                const Spacer(),
                                LtrText(
                                    Fmt.amount(cv.rechargesTotal, cv.currency),
                                    style: TextStyle(
                                        fontFamily: 'AYZR Sans',
                                        fontSize: AyzrType.caption + 1,
                                        fontWeight: FontWeight.w800,
                                        color: c.success)),
                              ],
                            ),
                          ),
                          Text(
                            [
                              '${l(S.rechargesInPeriod)}: ${Fmt.count(cv.rechargesCount)}',
                              '${l(S.pending)}: ${Fmt.count(cv.pendingCount)}',
                              '${l(S.failed)}: ${Fmt.count(cv.failedCount)}',
                            ].join(' · '),
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.caption - 0.5,
                                color: c.textMuted),
                          ),
                          const SizedBox(height: 6),
                        ],
                      ],
                    ),
            ),
            if (r.team.isNotEmpty) ...[
              const SizedBox(height: AyzrSpacing.md),
              SectionCard(
                title: l(S.teamPerformance),
                icon: Icons.leaderboard_rounded,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final op in r.team)
                      Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(op.name,
                                  style: TextStyle(
                                      fontFamily: 'AYZR Sans',
                                      fontSize: AyzrType.bodySm,
                                      fontWeight: FontWeight.w700,
                                      color: c.textPrimary)),
                            ),
                            Text(
                                '${l(S.ticketsReceived)} ${Fmt.count(op.received)} · ${l(S.ticketsResolved)} ${Fmt.count(op.resolved)}',
                                style: TextStyle(
                                    fontFamily: 'AYZR Sans',
                                    fontSize: AyzrType.caption,
                                    color: c.textMuted)),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }

  String _mins(num v) => v < 60
      ? '${v.toStringAsFixed(v == v.roundToDouble() ? 0 : 1)} د'
      : '${(v / 60).toStringAsFixed(1)} س';

  Widget _metricRow(String k, String v, AyzrColors c) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(
          children: [
            Text(k,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textSecondary)),
            const Spacer(),
            LtrText(v,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    fontWeight: FontWeight.w800,
                    color: c.textPrimary)),
          ],
        ),
      );

  Widget _distribution(
      String label, int count, int total, Color color, AyzrColors c) {
    final frac = total > 0 ? count / total : 0.0;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          SizedBox(
            width: 72,
            child: Text(label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary)),
          ),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: frac,
                minHeight: 8,
                backgroundColor: c.surfaceSecondary,
                valueColor: AlwaysStoppedAnimation(color),
              ),
            ),
          ),
          const SizedBox(width: 8),
          LtrText('${Fmt.count(count)} (${(frac * 100).toStringAsFixed(0)}%)',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption,
                  color: c.textMuted)),
        ],
      ),
    );
  }
}
