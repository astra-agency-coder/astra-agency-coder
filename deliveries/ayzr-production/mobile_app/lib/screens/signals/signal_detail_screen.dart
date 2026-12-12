import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/socket_service.dart';
import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../models/models.dart';
import '../../providers/signals_provider.dart';
import '../../widgets/signal_card.dart';
import '../../widgets/timeline_view.dart';

/// Signal detail (04 reference, screen 5): full card + "الشريط الزمني المرئي"
/// with live analyst updates arriving over Socket.IO in real time.
class SignalDetailScreen extends ConsumerStatefulWidget {
  const SignalDetailScreen({super.key, required this.signalId});

  final String signalId;

  @override
  ConsumerState<SignalDetailScreen> createState() => _SignalDetailScreenState();
}

class _SignalDetailScreenState extends ConsumerState<SignalDetailScreen> {
  StreamSubscription<Map<String, dynamic>>? _timelineSub;
  StreamSubscription<Map<String, dynamic>>? _statusSub;
  Signal? _signal;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final detail = await ref.read(signalsProvider.notifier).loadDetail(widget.signalId);
      if (mounted) setState(() => _signal = detail);

      _timelineSub = SocketService.instance.timeline.listen((payload) {
        if ((payload['signalId'] as String?) != widget.signalId) return;
        if (!mounted) return;
        final update = SignalUpdate.fromMap(
          Map<String, dynamic>.from(payload['update'] as Map),
        );
        final current = _signal;
        if (current == null) return;
        setState(() {
          _signal = _withTimeline(current, [...current.timeline, update]);
        });
      });

      _statusSub = SocketService.instance.status.listen((payload) {
        if ((payload['signalId'] as String?) != widget.signalId) return;
        if (!mounted) return;
        final current = _signal;
        if (current == null) return;
        setState(() {
          _signal = _withStatus(
            current,
            (payload['status'] ?? '') as String,
            (payload['pipsResult'] ?? current.pipsResult) as int,
          );
        });
      });
    });
  }

  @override
  void dispose() {
    _timelineSub?.cancel();
    _statusSub?.cancel();
    ref.read(signalsProvider.notifier).leaveSignal(widget.signalId);
    super.dispose();
  }

  Signal _withTimeline(Signal s, List<SignalUpdate> timeline) {
    return Signal(
      id: s.id,
      symbol: s.symbol,
      direction: s.direction,
      status: s.status,
      entryPrice: s.entryPrice,
      tp1Price: s.tp1Price,
      tp2Price: s.tp2Price,
      tp3Price: s.tp3Price,
      slPrice: s.slPrice,
      breakEvenPrice: s.breakEvenPrice,
      pipsResult: s.pipsResult,
      minTier: s.minTier,
      publishedAt: s.publishedAt,
      likes: s.likes,
      registrations: s.registrations,
      likedByMe: s.likedByMe,
      registeredByMe: s.registeredByMe,
      watermark: s.watermark,
      analystNoteAr: s.analystNoteAr,
      analystNoteEn: s.analystNoteEn,
      timeline: timeline,
      myLotSize: s.myLotSize,
      myRealizedPips: s.myRealizedPips,
    );
  }

  Signal _withStatus(Signal s, String status, int pips) {
    return Signal(
      id: s.id,
      symbol: s.symbol,
      direction: s.direction,
      status: status.isEmpty ? s.status : status,
      entryPrice: s.entryPrice,
      tp1Price: s.tp1Price,
      tp2Price: s.tp2Price,
      tp3Price: s.tp3Price,
      slPrice: s.slPrice,
      breakEvenPrice: s.breakEvenPrice,
      pipsResult: pips,
      minTier: s.minTier,
      publishedAt: s.publishedAt,
      likes: s.likes,
      registrations: s.registrations,
      likedByMe: s.likedByMe,
      registeredByMe: s.registeredByMe,
      watermark: s.watermark,
      analystNoteAr: s.analystNoteAr,
      analystNoteEn: s.analystNoteEn,
      timeline: s.timeline,
      myLotSize: s.myLotSize,
      myRealizedPips: s.myRealizedPips,
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final s = _signal;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return Scaffold(
      appBar: AppBar(title: Text(l.signalDetails)),
      body: s == null
          ? const Center(child: CircularProgressIndicator(color: AyzrColors.gold))
          : SingleChildScrollView(
              padding: const EdgeInsets.only(bottom: 32),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SignalCard(
                    signal: s,
                    onLike: () => ref.read(signalsProvider.notifier).toggleLike(s.id),
                    onRegister: (lot) async {
                      final ok = await ref.read(signalsProvider.notifier).registerTrade(s.id, lotSize: lot);
                      if (!mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(ok ? '✅ ${l.saved} — ${l.performanceLedger}' : l.networkError)),
                      );
                    },
                    onOpenDetails: () {},
                    showFooterCaption: true,
                  ),

                  // Analyst note
                  if ((context.l10n.isArabic ? s.analystNoteAr : s.analystNoteEn) != null)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
                      child: Text(
                        '📊 ${context.l10n.isArabic ? s.analystNoteAr : s.analystNoteEn}',
                        style: TextStyle(fontSize: 12.5, height: 1.7, color: muted),
                      ),
                    ),

                  const SizedBox(height: 16),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    child: Text(l.visualTimeline, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
                  ),
                  const SizedBox(height: 10),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    child: TimelineView(updates: s.timeline),
                  ),

                  const SizedBox(height: 18),
                  Center(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.verified_user_rounded, size: 14, color: AyzrColors.emerald),
                        const SizedBox(width: 6),
                        Text(
                          l.copyProtected,
                          style: TextStyle(fontSize: 11, color: muted),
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
