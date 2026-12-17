import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/api_client.dart';
import '../../core/theme/design_tokens.dart';

/// AYZR AI Analysis للمستخدم (أمر التنفيذ قسم 10 + الجولة البصرية):
/// التحليلات المنشورة فقط حسب الخطة واللغة — الملخص مترجم، التصريح دائماً ظاهر،
/// شروط التفعيل والإبطال لكل سيناريو، وحداثة البيانات معروضة بصدق.
class AiAnalysisScreen extends StatelessWidget {
  const AiAnalysisScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.watch<LocalizationController>();
    final api = context.read<ApiClient>();
    final c = context.colors;
    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        elevation: 0,
        centerTitle: true,
        title: Text(l.t(S.aiTitle),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
      ),
      body: FutureBuilder<List<dynamic>>(
        future: api.get('/ai/analyses').then((r) =>
            ((r.data?['items'] as List?) ?? []).toList()),
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return Center(
                child: CircularProgressIndicator(color: c.primary));
          }
          final items = (snap.data ?? []).cast<Map<String, dynamic>>();
          if (items.isEmpty) {
            return Center(
              child: Text(l.t(S.aiEmpty),
                  style: TextStyle(color: c.textSecondary, fontSize: 14)),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: items.length,
            separatorBuilder: (_, __) => const SizedBox(height: 12),
            itemBuilder: (context, i) {
              final a = items[i];
              final scenarios =
                  ((a['scenarios'] as List?) ?? []).cast<Map<String, dynamic>>();
              final sr = (a['support_resistance'] as Map?)?.cast<String, dynamic>();
              return Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: c.card,
                  borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
                  border: Border.all(color: c.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(children: [
                      Expanded(
                        child: Text(
                          '${a['trend'] ?? ''} · XAUUSD',
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.screenTitle - 6,
                              fontWeight: FontWeight.w800,
                              color: c.textPrimary),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(AyzrRadii.pill),
                          border: Border.all(color: c.border),
                        ),
                        child: Text(
                          '${l.t(S.aiFreshness)}: ${a['data_freshness'] ?? '—'}',
                          style: TextStyle(
                              fontSize: AyzrType.label,
                              color: c.textSecondary),
                        ),
                      ),
                    ]),
                    const SizedBox(height: AyzrSpacing.md),
                    Text('${a['summary'] ?? ''}',
                        style: TextStyle(
                            height: 1.7,
                            fontSize: AyzrType.body,
                            color: c.textPrimary)),
                    if ((a['key_levels'] as List?)?.isNotEmpty == true) ...[
                      const SizedBox(height: AyzrSpacing.md),
                      Text('${l.t(S.aiLevels)}: ${(a['key_levels'] as List).take(4).join(' · ')}',
                          style: TextStyle(
                              fontSize: AyzrType.bodySm,
                              color: c.textSecondary)),
                    ],
                    if (sr != null) ...[
                      const SizedBox(height: AyzrSpacing.sm),
                      Text(
                          '${l.t(S.aiSr)}: S ${(sr['support'] as List?)?.take(2).join(' · ') ?? '—'} · R ${(sr['resistance'] as List?)?.take(2).join(' · ') ?? '—'}',
                          style: TextStyle(
                              fontSize: AyzrType.bodySm,
                              color: c.textSecondary)),
                    ],
                    if (scenarios.isNotEmpty) ...[
                      const SizedBox(height: AyzrSpacing.lg),
                      Text(l.t(S.aiScenarios),
                          style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: AyzrType.body,
                              color: c.textPrimary)),
                      const SizedBox(height: AyzrSpacing.sm),
                      for (final s in scenarios) ...[
                        Text('${s['name'] ?? ''} — ${s['direction'] ?? ''}',
                            style: TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: AyzrType.bodySm,
                                color: c.textPrimary)),
                        const SizedBox(height: 4),
                        Text('▲ ${l.t(S.aiActivation)}: ${s['conditions_activation'] ?? ''}',
                            style: TextStyle(
                                fontSize: AyzrType.bodySm,
                                color: c.textSecondary)),
                        Text('✖ ${l.t(S.aiInvalidation)}: ${s['conditions_invalidation'] ?? ''}',
                            style: TextStyle(
                                fontSize: AyzrType.bodySm,
                                color: c.textSecondary)),
                        const SizedBox(height: AyzrSpacing.sm),
                      ],
                    ],
                    const SizedBox(height: AyzrSpacing.md),
                    Text(l.t(S.aiNote),
                        style: TextStyle(
                            fontSize: AyzrType.label,
                            color: c.textSecondary)),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}
