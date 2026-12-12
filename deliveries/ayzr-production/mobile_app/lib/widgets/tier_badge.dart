import 'package:flutter/material.dart';

import '../core/theme/ayzr_theme.dart';

/// VIP tier pill matching the approved identity (metallic gold glass).
class TierBadge extends StatelessWidget {
  const TierBadge({super.key, required this.tier, this.compact = false});

  final String tier; // FREE | PRO | VIP_GOLD
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final (label, color, icon) = switch (tier) {
      'VIP_GOLD' => ('VIP Gold', AyzrColors.goldBright, Icons.workspace_premium_rounded),
      'PRO' => ('Pro', const Color(0xFF38BDF8), Icons.workspace_premium_outlined),
      _ => ('Free', AyzrColors.textMutedDark, Icons.person_outline),
    };

    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 12 : 16, vertical: compact ? 6 : 9),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: color.withValues(alpha: 0.12),
        border: Border.all(color: color.withValues(alpha: 0.55)),
        boxShadow: tier == 'VIP_GOLD'
            ? [BoxShadow(color: color.withValues(alpha: 0.25), blurRadius: 18)]
            : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: compact ? 13 : 16, color: color),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: compact ? 11 : 13,
              fontWeight: FontWeight.w900,
              letterSpacing: 0.6,
            ),
          ),
        ],
      ),
    );
  }
}
