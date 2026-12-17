import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/network/api_client.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../data/repositories/repositories.dart';

/// AYZR AI Market Analysis (أمر التنفيذ قسم 10):
/// طلب تحليل (سريع/متوسط/عميق + أطر) → توليد على بيانات الذهب الحقيقية →
/// مراجعة المحلل (اعتماد/رفض) → نشر للجمهور. التحليل ليس توصية ولا يتحول لصفقة.
class AiAnalysisScreen extends StatefulWidget {
  const AiAnalysisScreen({super.key});

  @override
  State<AiAnalysisScreen> createState() => _AiAnalysisScreenState();
}

class _AiAnalysisScreenState extends State<AiAnalysisScreen> {
  String _depth = 'medium';
  String _status = 'idle'; // idle | requested | generating | ready | published | failed
  String? _requestId;
  Map<String, dynamic>? _result;
  String? _error;
  bool _busy = false;

  String _t(BuildContext c, S k) => c.read<LocalizationController>().t(k);

  Future<void> _request() async {
    setState(() { _busy = true; _status = 'generating'; _error = null; _result = null; });
    try {
      final api = context.read<ApiClient>();
      final r = await api.post('/analyst/ai/request',
          body: {'depth': _depth, 'timeframes': ['daily', '4h'], 'audiences': ['all']});
      _requestId = (r.data?['request']?['id'] ?? '').toString();
      // متابعة دورية حتى ready/failed (الخادم يعالج في الخلفية)
      for (int i = 0; i < 40; i++) {
        await Future.delayed(const Duration(seconds: 3));
        final d = await api.get('/analyst/ai/$_requestId');
        final st = (d.data?['request']?['status'] ?? '').toString();
        if (st == 'ready' || st == 'failed') {
          setState(() {
            _status = st;
            if (st == 'ready') _result = Map<String, dynamic>.from(d.data?['request']?['result'] as Map);
            if (st == 'failed') _error = (d.data?['request']?['error'] ?? '').toString();
          });
          break;
        }
      }
    } catch (e) {
      setState(() { _status = 'failed'; _error = e.toString(); });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _review(String decision) async {
    if (_requestId == null) return;
    setState(() => _busy = true);
    try {
      final api = context.read<ApiClient>();
      final r = await api.post('/analyst/ai/$_requestId/review',
          body: {'decision': decision, 'edited_summary': _result?['market_summary']});
      if (r.statusCode == 200) {
        setState(() => _status = decision == 'approve' ? 'published' : 'rejected');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
              content: Text(_t(context, decision == 'approve' ? S.aiPublished : S.aiReject))));
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.watch<LocalizationController>();
    final c = context.colors;
    return Scaffold(
      appBar: AppBar(title: Text(l.t(S.aiRequest))),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(l.t(S.aiDepth), style: TextStyle(color: c.textSecondary, fontSize: 13)),
          const SizedBox(height: 8),
          SegmentedButton<String>(
            segments: [
              ButtonSegment(value: 'quick', label: Text(l.t(S.aiDepthQuick))),
              ButtonSegment(value: 'medium', label: Text(l.t(S.aiDepthMedium))),
              ButtonSegment(value: 'deep', label: Text(l.t(S.aiDepthDeep))),
            ],
            selected: {_depth},
            onSelectionChanged: (s) => setState(() => _depth = s.first),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: _busy ? null : _request,
            icon: _busy
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.auto_awesome_rounded),
            label: Text(l.t(S.aiGenerate)),
          ),
          const SizedBox(height: 8),
          Text(l.t(S.aiNote), style: TextStyle(color: c.textSecondary, fontSize: 11.5)),
          if (_error != null) ...[
            const SizedBox(height: 14),
            Text('${l.t(S.aiFailed)}: $_error',
                style: TextStyle(color: c.danger, fontSize: 13)),
          ],
          if (_result != null) ...[
            const SizedBox(height: 18),
            Row(children: [
              Text(l.t(S.aiFreshness),
                  style: TextStyle(color: c.textSecondary, fontSize: 12)),
              const SizedBox(width: 8),
              Chip(label: Text('${_result?['data_freshness'] ?? '—'}'),
                  visualDensity: VisualDensity.compact),
            ]),
            const SizedBox(height: 10),
            Text('${_result?['market_summary'] ?? ''}',
                style: const TextStyle(height: 1.7)),
            const SizedBox(height: 14),
            Text(l.t(S.aiScenarios), style: const TextStyle(fontWeight: FontWeight.w700)),
            ...(((_result?['scenarios'] as List?) ?? []).map((s0) {
              final s = Map<String, dynamic>.from(s0 as Map);
              return Card(
                margin: const EdgeInsets.symmetric(vertical: 6),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Text('${s['name'] ?? ''}',
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(width: 8),
                      Chip(label: Text('${s['direction'] ?? ''}'),
                          visualDensity: VisualDensity.compact),
                    ]),
                    const SizedBox(height: 6),
                    Text('▲ ${s['conditions_activation'] ?? ''}',
                        style: TextStyle(fontSize: 12.5, color: c.textSecondary)),
                    Text('✖ ${s['conditions_invalidation'] ?? ''}',
                        style: TextStyle(fontSize: 12.5, color: c.textSecondary)),
                  ]),
                ),
              );
            })),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: _busy ? null : () => _review('approve'),
                  icon: const Icon(Icons.check_rounded),
                  label: Text(l.t(S.aiApprove)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _busy ? null : () => _review('reject'),
                  icon: const Icon(Icons.close_rounded),
                  label: Text(l.t(S.aiReject)),
                ),
              ),
            ]),
          ],
        ]),
      ),
    );
  }
}
