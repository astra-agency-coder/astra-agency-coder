import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../models/models.dart';
import '../../providers/home_provider.dart';

/// Analyst Broadcasts (05 reference): certified analyst badge, bilingual
/// posts, 🔥/👍 live reaction counters, real-time insertion of new posts.
class BroadcastsScreen extends ConsumerStatefulWidget {
  const BroadcastsScreen({super.key});

  @override
  ConsumerState<BroadcastsScreen> createState() => _BroadcastsScreenState();
}

class _BroadcastsScreenState extends ConsumerState<BroadcastsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(broadcastsProvider.notifier).load();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final state = ref.watch(broadcastsProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return Column(
      children: [
        // Certified analyst header badge.
        Container(
          margin: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            color: AyzrColors.emerald.withValues(alpha: 0.1),
            border: Border.all(color: AyzrColors.emerald.withValues(alpha: 0.45)),
          ),
          child: Row(
            children: [
              const Icon(Icons.verified_rounded, size: 17, color: AyzrColors.emerald),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  l.certifiedAnalyst,
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w900,
                    color: AyzrColors.emerald,
                  ),
                ),
              ),
              Icon(Icons.circle, size: 8, color: AyzrColors.emerald),
              const SizedBox(width: 4),
              Text(
                l.navBroadcasts,
                style: TextStyle(fontSize: 10.5, color: muted),
              ),
            ],
          ),
        ),
        Expanded(
          child: state.loading && state.items.isEmpty
              ? const Center(child: CircularProgressIndicator(color: AyzrColors.gold))
              : state.items.isEmpty
                  ? Center(child: Text(l.noBroadcasts, style: TextStyle(color: muted)))
                  : RefreshIndicator(
                      color: AyzrColors.gold,
                      onRefresh: () => ref.read(broadcastsProvider.notifier).load(),
                      child: ListView.builder(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsets.only(bottom: 16),
                        itemCount: state.items.length,
                        itemBuilder: (context, i) {
                          final b = state.items[i];
                          return _broadcastCard(context, b, isDark, muted);
                        },
                      ),
                    ),
        ),
      ],
    );
  }

  Widget _broadcastCard(BuildContext context, Broadcast b, bool isDark, Color muted) {
    final l = context.l10n;
    final title = l.isArabic ? b.titleAr : b.titleEn;
    final body = l.isArabic ? b.bodyAr : b.bodyEn;
    final icon = switch (b.category) {
      'news' => Icons.newspaper_rounded,
      'signal' => Icons.bolt_rounded,
      _ => Icons.campaign_rounded,
    };
    final accent = switch (b.category) {
      'news' => AyzrColors.crimson,
      'signal' => AyzrColors.goldBright,
      _ => AyzrColors.emerald,
    };

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 4),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        color: isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
        border: Border.all(color: accent.withValues(alpha: 0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 30,
                height: 30,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: accent.withValues(alpha: 0.15),
                  border: Border.all(color: accent.withValues(alpha: 0.5)),
                ),
                child: Icon(icon, size: 15, color: accent),
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w900),
                ),
              ),
              Text(
                _hhmm(b.createdAt),
                textDirection: TextDirection.ltr,
                style: TextStyle(fontSize: 10, color: muted),
              ),
            ],
          ),
          const SizedBox(height: 9),
          Text(
            body,
            style: TextStyle(fontSize: 12.5, height: 1.75),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              _reactionChip(
                context,
                icon: Icons.local_fire_department_rounded,
                label: '${b.fires}',
                active: b.myReaction == 'fire',
                color: AyzrColors.crimson,
                onTap: () => ref.read(broadcastsProvider.notifier).react(b.id, 'fire'),
              ),
              const SizedBox(width: 8),
              _reactionChip(
                context,
                icon: Icons.thumb_up_rounded,
                label: '${b.likes}',
                active: b.myReaction == 'like',
                color: AyzrColors.goldBright,
                onTap: () => ref.read(broadcastsProvider.notifier).react(b.id, 'like'),
              ),
              const Spacer(),
              Text(b.analystName, style: TextStyle(fontSize: 10, color: muted)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _reactionChip(
    BuildContext context, {
    required IconData icon,
    required String label,
    required bool active,
    required Color color,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: color.withValues(alpha: active ? 0.16 : 0.07),
          border: Border.all(color: color.withValues(alpha: active ? 0.7 : 0.3)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 13, color: color),
            const SizedBox(width: 5),
            Text(
              label,
              textDirection: TextDirection.ltr,
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: color),
            ),
          ],
        ),
      ),
    );
  }

  static String _hhmm(DateTime dt) {
    final local = dt.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }
}
