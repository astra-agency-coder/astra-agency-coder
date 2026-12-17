import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../l10n/app_strings.dart';
import '../l10n/localization_controller.dart';
import '../theme/design_tokens.dart';
import '../../data/models/user_model.dart';
import '../../features/community/community_controller.dart';

/// Top bar used on Home / Signals / Community / Account (approved U01):
/// [settings tile] ......... [symbol + AYZR wordmark + tier badge] in RTL.
class AppHeader extends StatelessWidget {
  const AppHeader({super.key, this.onSettings});

  final VoidCallback? onSettings;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final user = context.watch<ProfileController>().user;
    return Padding(
      padding:
          const EdgeInsets.fromLTRB(AyzrSpacing.edge, AyzrSpacing.sm, AyzrSpacing.edge, 0),
      child: Row(
        children: [
          // Direction-aware leading slot = settings tile.
          _SettingsTile(onTap: onSettings),
          const Spacer(),
          // Tier badge sits on the text-start side of the wordmark.
          if (user != null) ...[
            TierChip(tier: user.tier),
            const SizedBox(width: AyzrSpacing.sm),
          ],
          Text(
            'AYZR FX',
            style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.brandName,
              fontWeight: FontWeight.w800,
              letterSpacing: 3.2,
              color: c.textPrimary,
            ),
          ),
          const SizedBox(width: AyzrSpacing.sm),
          _LogoSymbol(size: 34),
        ],
      ),
    );
  }
}

class _LogoSymbol extends StatelessWidget {
  const _LogoSymbol({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Image.asset(
      'assets/brand/AYZR_Logo_Symbol_Only.png',
      width: size,
      height: size,
      fit: BoxFit.contain,
    );
  }
}

class _SettingsTile extends StatelessWidget {
  const _SettingsTile({this.onTap});

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Material(
      color: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        side: BorderSide(color: c.border),
      ),
      child: InkWell(
        onTap: onTap ??
            () => Navigator.of(context, rootNavigator: true)
                .pushNamed('/settings'),
        customBorder: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
        ),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Icon(Icons.settings_outlined, size: 20, color: c.textSecondary),
        ),
      ),
    );
  }
}

/// Compact tier chip (VIP badge approved in U01 header).
class TierChip extends StatelessWidget {
  const TierChip({super.key, required this.tier, this.compact = true});

  final SubscriptionTier tier;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final label = switch (tier) {
      SubscriptionTier.free => l.t(S.tierFree),
      SubscriptionTier.plus => l.t(S.tierPlus),
      SubscriptionTier.pro => l.t(S.tierPro),
      SubscriptionTier.vip => l.t(S.tierVip),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.pill),
        border: Border.all(color: c.primary.withValues(alpha: 0.8)),
        color: c.primary.withValues(alpha: 0.10),
        boxShadow: [
          BoxShadow(color: c.glowSoft, blurRadius: 10, spreadRadius: 1),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.workspace_premium_outlined,
              size: 14, color: c.cyan),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.label + 1,
              fontWeight: FontWeight.w700,
              letterSpacing: 1,
              color: c.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
