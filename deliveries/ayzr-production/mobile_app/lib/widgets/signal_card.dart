import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/l10n/app_localizations.dart';
import '../core/theme/ayzr_theme.dart';
import '../core/utils/trading.dart';
import '../models/models.dart';
import 'lot_calculator_sheet.dart';

/// The approved signal card (02/05 references): metallic gold BUY header,
/// crimson SELL header, structured Entry/TP1/TP2/TP3/SL boxes with live status
/// badges, the Break-Even secured banner, the calculator icon, and — MANDATORY
/// — the on-card interactive footer with "أحببته" / "سجلت التوصية" counters.
class SignalCard extends StatelessWidget {
  const SignalCard({
    super.key,
    required this.signal,
    required this.onLike,
    required this.onRegister,
    required this.onOpenDetails,
    this.showFooterCaption = true,
  });

  final Signal signal;
  final VoidCallback onLike;
  final ValueChanged<double?> onRegister;
  final VoidCallback onOpenDetails;
  final bool showFooterCaption;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isBuy = signal.isBuy;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        color: isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
        border: Border(
          top: BorderSide(
            color: isBuy ? AyzrColors.gold : AyzrColors.crimson,
            width: 2.5,
          ),
          left: BorderSide(color: isDark ? Colors.white.withValues(alpha: 0.06) : Colors.black.withValues(alpha: 0.05)),
          right: BorderSide(color: isDark ? Colors.white.withValues(alpha: 0.06) : Colors.black.withValues(alpha: 0.05)),
          bottom: BorderSide(color: isDark ? Colors.white.withValues(alpha: 0.06) : Colors.black.withValues(alpha: 0.05)),
        ),
        boxShadow: [
          BoxShadow(
            color: (isBuy ? AyzrColors.gold : AyzrColors.crimson).withValues(alpha: 0.12),
            blurRadius: 22,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _header(context, isBuy, l),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
            child: Column(
              children: [
                PriceRow(
                  label: l.entry,
                  value: signal.entryPrice,
                  kind: PriceKind.entry,
                  trailing: _calcButton(context),
                ),
                const SizedBox(height: 6),
                PriceRow(
                  label: l.target1,
                  value: signal.tp1Price,
                  kind: PriceKind.tpHit,
                  state: signal.levelStateFor(signal.tp1Price, 1),
                  trailing: _levelBadge(context, signal.levelStateFor(signal.tp1Price, 1),
                      '+${Trading.pipsForDirection(signal.symbol, signal.direction, signal.entryPrice, signal.tp1Price)}'),
                ),
                if (signal.tp2Price != null) ...[
                  const SizedBox(height: 6),
                  PriceRow(
                    label: l.target2,
                    value: signal.tp2Price,
                    kind: PriceKind.tp,
                    state: signal.levelStateFor(signal.tp2Price, 2),
                    trailing: _levelBadge(context, signal.levelStateFor(signal.tp2Price, 2), null),
                  ),
                ],
                if (signal.tp3Price != null) ...[
                  const SizedBox(height: 6),
                  PriceRow(
                    label: l.target3,
                    value: signal.tp3Price,
                    kind: PriceKind.tp,
                    state: signal.levelStateFor(signal.tp3Price, 3),
                    trailing: _levelBadge(context, signal.levelStateFor(signal.tp3Price, 3), null),
                  ),
                ],
                const SizedBox(height: 6),
                PriceRow(label: l.stopLoss, value: signal.slPrice, kind: PriceKind.sl),
                if (signal.breakEvenPrice != null &&
                    (signal.status == 'BREAK_EVEN_SECURED' || signal.status == 'TP1_HIT' || signal.status == 'TP2_HIT' || signal.status == 'TP3_HIT'))
                  Container(
                    margin: const EdgeInsets.only(top: 10),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      color: AyzrColors.gold.withValues(alpha: 0.10),
                      border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.45)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.lock_rounded, size: 16, color: AyzrColors.goldBright),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            '${l.breakEvenSecured} ${_fmt(signal.breakEvenPrice!)}',
                            style: const TextStyle(
                              color: AyzrColors.goldBright,
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          _interactiveFooter(context, l, isDark),
          if (showFooterCaption)
            Padding(
              padding: const EdgeInsets.fromLTRB(0, 0, 0, 12),
              child: Text(
                '${l.likesCount(_n(signal.likes))} • ${l.registeredCount(_n(signal.registrations))}',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11,
                  color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _header(BuildContext context, bool isBuy, AppLocalizations l) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final accent = isBuy ? AyzrColors.gold : AyzrColors.crimson;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: accent.withValues(alpha: 0.15),
              border: Border.all(color: accent.withValues(alpha: 0.6)),
            ),
            child: Icon(
              isBuy ? Icons.trending_up_rounded : Icons.trending_down_rounded,
              color: accent,
              size: 19,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isBuy ? l.buySignal : l.sellSignal,
                  style: TextStyle(
                    color: accent,
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${signal.symbol} • ${_time(signal.publishedAt)} • VIP',
                  style: TextStyle(
                    fontSize: 11,
                    color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
                  ),
                ),
              ],
            ),
          ),
          // Anti-leak watermark: subtle per-user short hash on VIP cards.
          if (signal.watermark.isNotEmpty)
            Text(
              signal.watermark,
              style: TextStyle(
                fontSize: 9,
                letterSpacing: 1.2,
                color: (isDark ? Colors.white : Colors.black).withValues(alpha: 0.18),
              ),
            ),
        ],
      ),
    );
  }

  Widget _calcButton(BuildContext context) {
    return GestureDetector(
      onTap: () => showLotCalculatorSheet(context, signal),
      child: Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: AyzrColors.gold.withValues(alpha: 0.12),
          border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.45)),
        ),
        child: const Icon(Icons.calculate_outlined, size: 16, color: AyzrColors.goldBright),
      ),
    );
  }

  Widget _levelBadge(BuildContext context, String state, String? pips) {
    final l = context.l10n;
    final Color color;
    final String label;
    switch (state) {
      case 'hit':
        color = AyzrColors.emerald;
        label = '${l.statusReached}${pips != null ? ' $pips' : ''}';
      case 'active':
        color = AyzrColors.goldBright;
        label = l.statusActive;
      default:
        color = Theme.of(context).brightness == Brightness.dark
            ? AyzrColors.textMutedDark
            : AyzrColors.textMutedLight;
        label = l.statusTarget;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withValues(alpha: 0.5)),
        color: color.withValues(alpha: 0.10),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: color),
      ),
    );
  }

  Widget _interactiveFooter(BuildContext context, AppLocalizations l, bool isDark) {
    return Container(
      margin: const EdgeInsets.fromLTRB(12, 10, 12, 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: isDark ? AyzrColors.obsidian : AyzrColors.alabaster,
        border: Border.all(color: AyzrColors.gold.withValues(alpha: 0.25)),
      ),
      child: Column(
        children: [
          // ON-CARD INTERACTIVE FOOTER — embedded, never a detached floating bar.
          Row(
            children: [
              Expanded(
                child: _FooterButton(
                  icon: Icons.favorite_rounded,
                  iconColor: signal.likedByMe ? AyzrColors.crimson : (isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight),
                  fill: signal.likedByMe,
                  label: l.likedBy(_n(signal.likes)),
                  color: AyzrColors.crimson,
                  onTap: onLike,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                flex: 2,
                child: _FooterButton(
                  icon: signal.registeredByMe
                      ? Icons.check_circle_rounded
                      : Icons.bookmark_add_rounded,
                  iconColor: signal.registeredByMe ? AyzrColors.emerald : (isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight),
                  fill: signal.registeredByMe,
                  label: l.registeredBy(_n(signal.registrations)),
                  color: AyzrColors.emerald,
                  onTap: () => onRegister(null),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  static String _n(int v) {
    final s = v.toString();
    final b = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      final posFromEnd = s.length - i;
      b.write(s[i]);
      if (posFromEnd > 1 && posFromEnd % 3 == 1) b.write(',');
    }
    return b.toString();
  }

  static String _time(DateTime dt) {
    final local = dt.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }

  static String _fmt(double v) {
    final s = v.toStringAsFixed(2);
    return s;
  }
}

class _FooterButton extends StatelessWidget {
  const _FooterButton({
    required this.icon,
    required this.iconColor,
    required this.fill,
    required this.label,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final Color iconColor;
  final bool fill;
  final String label;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () {
          HapticFeedback.lightImpact();
          onTap();
        },
        borderRadius: BorderRadius.circular(12),
        child: Container(
          height: 42,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: color.withValues(alpha: fill ? 0.8 : 0.35)),
            color: color.withValues(alpha: fill ? 0.15 : 0.06),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 17, color: iconColor),
              const SizedBox(width: 7),
              Flexible(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: color),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Structured price box row (Entry / TP / SL).
class PriceRow extends StatelessWidget {
  const PriceRow({
    super.key,
    required this.label,
    required this.value,
    required this.kind,
    this.state,
    this.trailing,
  });

  final String label;
  final double? value;
  final PriceKind kind;
  final String? state;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final (border, fill, textColor) = switch (kind) {
      PriceKind.entry => (
          Colors.white.withValues(alpha: 0.10),
          isDark ? Colors.white.withValues(alpha: 0.04) : Colors.black.withValues(alpha: 0.03),
          isDark ? Colors.white : AyzrColors.slateInk,
        ),
      PriceKind.tp || PriceKind.tpHit => (
          AyzrColors.emerald.withValues(alpha: state == 'hit' ? 0.85 : 0.35),
          AyzrColors.emerald.withValues(alpha: state == 'hit' ? 0.16 : 0.07),
          AyzrColors.emerald,
        ),
      PriceKind.sl => (
          AyzrColors.crimson.withValues(alpha: 0.55),
          AyzrColors.crimson.withValues(alpha: 0.10),
          AyzrColors.crimson,
        ),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: border),
        color: fill,
      ),
      child: Row(
        children: [
          Text(
            '$label:',
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              value?.toStringAsFixed(2) ?? '—',
              textDirection: TextDirection.ltr,
              textAlign: TextAlign.start,
              style: TextStyle(
                fontSize: 14.5,
                fontWeight: FontWeight.w800,
                color: textColor,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

enum PriceKind { entry, tp, tpHit, sl }
