import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../models/models.dart';
import '../../providers/auth_provider.dart';
import '../../providers/signals_provider.dart';
import '../../widgets/signal_card.dart';
import 'signal_detail_screen.dart';

/// Recommendations Feed (02 reference): today's active signals, historical
/// lock banner, tier-aware list with the on-card interactive footer.
class SignalsFeedScreen extends ConsumerStatefulWidget {
  const SignalsFeedScreen({super.key});

  @override
  ConsumerState<SignalsFeedScreen> createState() => _SignalsFeedScreenState();
}

class _SignalsFeedScreenState extends ConsumerState<SignalsFeedScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(signalsProvider.notifier).load();
    });
  }

  Future<void> _registerTrade(Signal signal) async {
    final ok = await ref.read(signalsProvider.notifier).registerTrade(signal.id);
    if (!mounted) return;
    final l = context.l10n;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(ok ? '✅ ${l.registeredBy("")} — ${l.performanceLedger}' : l.networkError),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final signals = ref.watch(signalsProvider);
    final auth = ref.watch(authProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  '${l.recommendations} | ${l.todaysSignals}',
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                ),
              ),
              // Historical visibility rule note.
              Icon(Icons.lock_clock_rounded, size: 15, color: muted),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              color: AyzrColors.gold.withValues(alpha: 0.08),
              border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.45)),
            ),
            child: Row(
              children: [
                const Icon(Icons.lock_rounded, size: 15, color: AyzrColors.goldBright),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    l.oldSignalsLocked,
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: AyzrColors.goldBright,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        Expanded(
          child: signals.loading && signals.today.isEmpty
              ? const Center(
                  child: CircularProgressIndicator(color: AyzrColors.gold),
                )
              : signals.error != null && signals.today.isEmpty
                  ? _errorBox(context, signals.error!, () => ref.read(signalsProvider.notifier).load())
                  : signals.today.isEmpty
                      ? Center(
                          child: Text(
                            l.noSignalsToday,
                            textAlign: TextAlign.center,
                            style: TextStyle(color: muted),
                          ),
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.only(bottom: 16),
                          itemCount: signals.today.length,
                          itemBuilder: (context, i) {
                            final s = signals.today[i];
                            return GestureDetector(
                              onTap: () => openSignalDetail(context, ref, s),
                              child: SignalCard(
                                signal: s,
                                onLike: () => ref.read(signalsProvider.notifier).toggleLike(s.id),
                                onRegister: (_) => _registerTrade(s),
                                onOpenDetails: () => openSignalDetail(context, ref, s),
                                showFooterCaption: true,
                              ),
                            );
                          },
                        ),
        ),
      ],
    );
  }

  Widget _errorBox(BuildContext context, String message, VoidCallback retry) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(message, textAlign: TextAlign.center, style: const TextStyle(color: AyzrColors.crimson)),
            const SizedBox(height: 12),
            OutlinedButton(
              style: OutlinedButton.styleFrom(
                side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
                foregroundColor: AyzrColors.goldBright,
              ),
              onPressed: retry,
              child: Text(context.l10n.retry),
            ),
          ],
        ),
      ),
    );
  }
}

/// Opens the detail screen — helper used by the card tap.
Future<void> openSignalDetail(BuildContext context, WidgetRef ref, Signal signal) async {
  await Navigator.of(context).push(
    MaterialPageRoute(builder: (_) => SignalDetailScreen(signalId: signal.id)),
  );
}
