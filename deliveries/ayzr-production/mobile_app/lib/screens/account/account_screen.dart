import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../providers/account_provider.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/tier_badge.dart';
import '../settings/settings_screen.dart';
import '../support/support_screen.dart';

/// Account screen (04 reference, screens 9): profile + tier, payment wallet,
/// Personal Trader Performance Ledger statistics, links to support/settings.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final auth = ref.watch(authProvider);
    final account = ref.watch(accountProvider);
    final ledger = account.ledger;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;
    final user = auth.user;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // Profile header card
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            gradient: LinearGradient(
              begin: AlignmentDirectional.topStart,
              end: AlignmentDirectional.bottomEnd,
              colors: [
                AyzrColors.gold.withValues(alpha: 0.18),
                isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
              ],
            ),
            border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.55)),
            boxShadow: [BoxShadow(color: AyzrColors.gold.withValues(alpha: 0.18), blurRadius: 26)],
          ),
          child: Column(
            children: [
              Container(
                width: 62,
                height: 62,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AyzrColors.gold.withValues(alpha: 0.16),
                  border: Border.all(color: AyzrColors.gold, width: 1.6),
                ),
                child: Icon(
                  user?.isVip == true ? Icons.workspace_premium_rounded : Icons.person_rounded,
                  color: AyzrColors.goldBright,
                  size: 30,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                user?.fullName ?? 'AYZR',
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 2),
              Text(user?.email ?? '', textDirection: TextDirection.ltr, style: TextStyle(fontSize: 11.5, color: muted)),
              const SizedBox(height: 10),
              TierBadge(tier: user?.tier ?? 'FREE'),
              if (user?.tierExpiresAt != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    '${l.renewsOn} ${_date(user!.tierExpiresAt!)}',
                    style: TextStyle(fontSize: 11, color: muted),
                  ),
                ),
            ],
          ),
        ),

        const SizedBox(height: 16),
        _sectionTitle(context, l.performanceLedger),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: _cardDecoration(isDark),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.ledgerHint, style: TextStyle(fontSize: 11.5, height: 1.6, color: muted)),
              const SizedBox(height: 14),
              if (ledger == null)
                Center(child: Text(l.noLedgerYet, style: TextStyle(fontSize: 12, color: muted)))
              else ...[
                Row(
                  children: [
                    _statCell(l.netPips, '${ledger.netPips >= 0 ? '+' : ''}${ledger.netPips}',
                        ledger.netPips >= 0 ? AyzrColors.emerald : AyzrColors.crimson),
                    _statCell(l.winRate, '${ledger.winRate.toStringAsFixed(1)}%', AyzrColors.goldBright),
                    _statCell(l.streak, '${ledger.streak}', AyzrColors.emerald),
                    _statCell(l.trades, '${ledger.trades}', null),
                  ],
                ),
                if (ledger.entries.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  ...ledger.entries.take(5).map(
                        (e) => Padding(
                          padding: const EdgeInsets.symmetric(vertical: 3),
                          child: Row(
                            children: [
                              Icon(
                                e.outcome == 'WIN'
                                    ? Icons.trending_up_rounded
                                    : e.outcome == 'LOSS'
                                        ? Icons.trending_down_rounded
                                        : Icons.shield_rounded,
                                size: 14,
                                color: e.outcome == 'WIN'
                                    ? AyzrColors.emerald
                                    : e.outcome == 'LOSS'
                                        ? AyzrColors.crimson
                                        : AyzrColors.goldBright,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  '${e.symbol} • ${e.direction}',
                                  textDirection: TextDirection.ltr,
                                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                                ),
                              ),
                              Text(
                                '${e.realizedPips >= 0 ? '+' : ''}${e.realizedPips}',
                                textDirection: TextDirection.ltr,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w900,
                                  color: e.realizedPips >= 0 ? AyzrColors.emerald : AyzrColors.crimson,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                ],
              ],
            ],
          ),
        ),

        const SizedBox(height: 16),
        _sectionTitle(context, l.paymentWallet),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: _cardDecoration(isDark),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  color: AyzrColors.gold.withValues(alpha: 0.12),
                  border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.5)),
                ),
                child: const Icon(Icons.currency_bitcoin_rounded, color: AyzrColors.goldBright, size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(l.usdtTrc20, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 2),
                    Text(l.cryptoOnlyNote, style: TextStyle(fontSize: 10.5, color: muted)),
                  ],
                ),
              ),
            ],
          ),
        ),

        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _actionButton(
                context,
                icon: Icons.headset_mic_rounded,
                label: l.supportTitle,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const SupportScreen()),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _actionButton(
                context,
                icon: Icons.settings_rounded,
                label: l.settingsTitle,
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(builder: (_) => const SettingsScreen()),
                ),
              ),
            ),
          ],
        ),

        const SizedBox(height: 16),
        OutlinedButton.icon(
          style: OutlinedButton.styleFrom(
            foregroundColor: AyzrColors.crimson,
            side: BorderSide(color: AyzrColors.crimson.withValues(alpha: 0.5)),
            minimumSize: const Size.fromHeight(46),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          icon: const Icon(Icons.logout_rounded, size: 18),
          label: Text(l.logout, style: const TextStyle(fontWeight: FontWeight.w800)),
          onPressed: () async {
            await ref.read(authProvider.notifier).logout();
            if (!context.mounted) return;
          },
        ),
      ],
    );
  }

  BoxDecoration _cardDecoration(bool isDark) => BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
        border: Border.all(
          color: isDark ? Colors.white.withValues(alpha: 0.07) : Colors.black.withValues(alpha: 0.06),
        ),
      );

  Widget _sectionTitle(BuildContext context, String title) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
      );

  Widget _statCell(String label, String value, Color? color) {
    return Expanded(
      child: Column(
        children: [
          Text(
            value,
            textDirection: TextDirection.ltr,
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w900,
              color: color ?? AyzrColors.goldBright,
            ),
          ),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 10)),
        ],
      ),
    );
  }

  Widget _actionButton(BuildContext context,
      {required IconData icon, required String label, required VoidCallback onTap}) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            color: Theme.of(context).cardTheme.color,
            border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.35)),
          ),
          child: Row(
            children: [
              Icon(icon, size: 18, color: AyzrColors.goldBright),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static String _date(DateTime dt) =>
      '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
}
