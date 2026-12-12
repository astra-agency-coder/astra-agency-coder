import 'package:flutter/material.dart';

import '../core/l10n/app_localizations.dart';
import '../core/theme/ayzr_theme.dart';
import '../models/models.dart';

/// Visual Timeline ("الشريط الزمني المرئي") — chronological analyst events
/// (🎯 TP hits, 🔒 Break-Even secured, 🛡️ BE hit) exactly like the approved
/// detail screen.
class TimelineView extends StatelessWidget {
  const TimelineView({super.key, required this.updates});

  final List<SignalUpdate> updates;

  IconData _iconFor(String eventType) {
    switch (eventType) {
      case 'TP1_HIT':
      case 'TP2_HIT':
      case 'TP3_HIT':
        return Icons.emoji_events_rounded;
      case 'BREAK_EVEN_SECURED':
        return Icons.lock_rounded;
      case 'BE_HIT':
        return Icons.shield_rounded;
      case 'SL_HIT':
        return Icons.warning_amber_rounded;
      default:
        return Icons.check_circle_rounded;
    }
  }

  Color _colorFor(String eventType) {
    switch (eventType) {
      case 'TP1_HIT':
      case 'TP2_HIT':
      case 'TP3_HIT':
        return AyzrColors.emerald;
      case 'BREAK_EVEN_SECURED':
      case 'BE_HIT':
        return AyzrColors.goldBright;
      case 'SL_HIT':
        return AyzrColors.crimson;
      default:
        return AyzrColors.gold;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (updates.isEmpty) return const SizedBox.shrink();
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < updates.length; i++) ...[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Column(
                children: [
                  Container(
                    width: 30,
                    height: 30,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _colorFor(updates[i].eventType).withValues(alpha: 0.15),
                      border: Border.all(color: _colorFor(updates[i].eventType).withValues(alpha: 0.6)),
                    ),
                    child: Icon(
                      _iconFor(updates[i].eventType),
                      size: 15,
                      color: _colorFor(updates[i].eventType),
                    ),
                  ),
                  if (i < updates.length - 1)
                    Container(width: 2, height: 26, color: AyzrColors.gold.withValues(alpha: 0.35)),
                ],
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    color: isDark ? AyzrColors.obsidian : AyzrColors.alabaster,
                    border: Border.all(
                      color: _colorFor(updates[i].eventType).withValues(alpha: 0.3),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        updates[i].messageAr,
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        _hhmm(updates[i].createdAt),
                        textDirection: TextDirection.ltr,
                        style: TextStyle(
                          fontSize: 10,
                          color: isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  static String _hhmm(DateTime dt) {
    final local = dt.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }
}

/// Small session pulse pill for the home header ("نبض جلسات الذهب").
class SessionPulsePill extends StatelessWidget {
  const SessionPulsePill({super.key, required this.pulse});

  final SessionPulse? pulse;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final isArabic = l.isArabic;
    final session = pulse?.session;
    final key = (session?['key'] ?? 'closed') as String;
    final peak = (session?['peakLiquidity'] ?? false) as bool;

    final name = key == 'closed'
        ? l.marketClosed
        : isArabic
            ? ((session?['nameAr'] ?? '') as String)
            : ((session?['nameEn'] ?? '') as String);

    final color = key == 'closed'
        ? (Theme.of(context).brightness == Brightness.dark
            ? AyzrColors.textMutedDark
            : AyzrColors.textMutedLight)
        : (peak ? AyzrColors.goldBright : AyzrColors.emerald);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: color.withValues(alpha: 0.10),
        border: Border.all(color: color.withValues(alpha: 0.45)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(key == 'closed' ? Icons.nightlight_round : Icons.local_fire_department_rounded,
              size: 14, color: color),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              name,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: color),
            ),
          ),
        ],
      ),
    );
  }
}
