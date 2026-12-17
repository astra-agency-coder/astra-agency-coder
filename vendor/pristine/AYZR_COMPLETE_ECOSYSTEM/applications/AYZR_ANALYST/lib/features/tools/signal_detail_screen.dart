import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/models.dart';
import '../../data/models/signal_guard.dart';
import '../channel/widgets/analyst_signal_card.dart';
import '../controllers.dart';

/// A06 — Signal details + analyst tools panel. The tools panel renders ONLY
/// actions allowed by [SignalActionGuard] in the current state; unavailable
/// ones are hidden/disabled visually per the approved A06 reference.
class SignalDetailScreen extends StatelessWidget {
  const SignalDetailScreen({super.key, required this.signalId});

  final String signalId;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final rec = context.watch<ChannelController>().recommendationById(signalId);

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: rec == null
              ? ErrorState(onRetry: () => Navigator.of(context).maybePop())
              : Column(
                  children: [
                    _DetailHeader(title: l.t(S.recDetails), colors: c),
                    Expanded(
                      child: ListView(
                        physics: const BouncingScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(AyzrSpacing.edge,
                            AyzrSpacing.md, AyzrSpacing.edge, 32),
                        children: [
                          AnalystSignalCard(rec: rec),
                          const SizedBox(height: AyzrSpacing.xl),
                          AnalystToolsPanel(rec: rec),
                        ],
                      ),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}

class _DetailHeader extends StatelessWidget {
  const _DetailHeader({required this.title, required this.colors});

  final String title;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
          horizontal: AyzrSpacing.edge, vertical: AyzrSpacing.sm),
      child: Row(
        children: [
          Material(
            color: Colors.transparent,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AyzrRadii.inner),
              side: BorderSide(color: colors.border),
            ),
            child: InkWell(
              onTap: () => Navigator.of(context).maybePop(),
              customBorder: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
              ),
              child: const Padding(
                padding: EdgeInsets.all(10),
                child: Icon(Icons.arrow_back_rounded, size: 20),
              ),
            ),
          ),
          const Spacer(),
          Text(
            title,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle - 1,
                fontWeight: FontWeight.w700,
                color: colors.textPrimary),
          ),
          const SizedBox(width: 52),
        ],
      ),
    );
  }
}

/// Approved A06 tools card: pill-outline chips in semantic colors; disabled
/// actions render muted with lock semantics. Single tap-guard via
/// [SignalToolsController.run] (double-tap safe).
class AnalystToolsPanel extends StatelessWidget {
  const AnalystToolsPanel({super.key, required this.rec});

  final AnalystRecommendation rec;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final tools = context.watch<SignalToolsController>();
    final auth = context.watch<AnalystAuthController>();
    final allowed = SignalActionGuard.allowed(rec.status);

    final rows = <List<(SignalAction, String, IconData, Color)>>[
      [
        (SignalAction.hitTp1, l.t(S.hitTp1), Icons.check_rounded, c.success),
        (SignalAction.hitTp2, l.t(S.hitTp2), Icons.flag_rounded, c.success),
        (SignalAction.hitTp3, l.t(S.hitTp3), Icons.emoji_events_rounded, c.success),
      ],
      [
        (SignalAction.secureTrade, l.t(S.secureTrade), Icons.shield_moon_rounded,
            c.warning),
        (
          SignalAction.editTargets,
          l.t(S.editTargets),
          Icons.edit_rounded,
          c.primary
        ),
      ],
      [
        (
          SignalAction.boostCounters,
          l.t(S.boostCounters),
          Icons.groups_rounded,
          c.cyan
        ),
        (SignalAction.hitSl, l.t(S.hitSl), Icons.warning_amber_rounded, c.danger),
        (
          SignalAction.closeManual,
          l.t(S.closeManual),
          Icons.close_rounded,
          c.neutral
        ),
      ],
    ];

    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: c.card,
        border: Border.all(color: c.primary.withValues(alpha: 0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.construction_rounded, size: 20, color: c.cyan),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  l.t(S.analystTools),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.cardTitle,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary),
                ),
              ),
              Text(
                switch (rec.status) {
                  RecommendationStatus.active => l.t(S.statusActive),
                  RecommendationStatus.tp1Hit => l.t(S.statusTp1Hit),
                  RecommendationStatus.tp2Hit => l.t(S.statusTp2Hit),
                  RecommendationStatus.tp3Completed => l.t(S.statusTp3Completed),
                  RecommendationStatus.slHit => l.t(S.statusSlHit),
                  RecommendationStatus.closedManual => l.t(S.statusClosedManual),
                  RecommendationStatus.beSecured => l.t(S.statusBeSecured),
                  RecommendationStatus.beHit => l.t(S.statusBeHit),
                },
                textDirection: TextDirection.ltr,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.label + 0.5,
                    fontWeight: FontWeight.w700,
                    color: c.textMuted),
              ),
            ],
          ),
          const SizedBox(height: AyzrSpacing.lg),
          for (final row in rows) ...[
            Wrap(
              spacing: AyzrSpacing.md,
              runSpacing: AyzrSpacing.sm,
              textDirection: TextDirection.rtl,
              alignment: WrapAlignment.start,
              children: [
                for (final (action, label, icon, color) in row)
                  _ToolChip(
                    label: label,
                    icon: icon,
                    color: color,
                    colors: c,
                    enabled: allowed.contains(action) &&
                        (action != SignalAction.boostCounters ||
                            (auth.user?.canBoostCounters ?? false)),
                    busy: tools.isBusy(action),
                    onTap: () => _run(context, action, rec),
                  ),
              ],
            ),
            const SizedBox(height: AyzrSpacing.sm),
          ],
          if (tools.lastFailed != null) ...[
            const SizedBox(height: AyzrSpacing.xs),
            Text(
              l.t(S.actionFailed),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption,
                  fontWeight: FontWeight.w600,
                  color: c.danger),
            ),
          ],
        ],
      ),
    );
  }

  AyzrColors colors(BuildContext context) => context.colors;

  Future<void> _run(BuildContext context, SignalAction action,
      AnalystRecommendation rec) async {
    final tools = context.read<SignalToolsController>();
    final l = context.read<LocalizationController>();
    bool ok = false;
    switch (action) {
      case SignalAction.hitTp1:
        ok = await _confirmThen(
          context,
          danger: false,
          title: l.t(S.confirmTitle),
          body: '${l.t(S.hitTp1)} — ${l.t(S.confirmBody)}',
          action: () => tools.run(action, rec, target: 1),
        );
      case SignalAction.hitTp2:
        ok = await _confirmThen(
          context,
          danger: false,
          title: l.t(S.confirmTitle),
          body: '${l.t(S.hitTp2)} — ${l.t(S.confirmBody)}',
          action: () => tools.run(action, rec, target: 2),
        );
      case SignalAction.hitTp3:
        ok = await _confirmThen(
          context,
          danger: false,
          title: l.t(S.confirmTitle),
          body: '${l.t(S.hitTp3)} — ${l.t(S.confirmBody)}',
          action: () => tools.run(action, rec, target: 3),
        );
      case SignalAction.secureTrade:
        final price = await showSecureTradeDialog(context, rec);
        if (price == null) return;
        ok = await tools.run(action, rec, securePrice: price);
      case SignalAction.editTargets:
        ok = await showEditTargetsDialog(context, rec) ?? false;
      case SignalAction.hitSl:
        ok = await _confirmThen(
          context,
          danger: true,
          title: l.t(S.slTitle),
          body: l.t(S.slBody),
          action: () => tools.run(action, rec),
        );
      case SignalAction.closeManual:
        ok = await _confirmThen(
          context,
          danger: false,
          neutral: true,
          title: l.t(S.closeTitle),
          body: l.t(S.closeBody),
          action: () => tools.run(action, rec),
        );
      case SignalAction.boostCounters:
        final counters = await showBoostDialog(context, rec);
        if (counters == null) return;
        ok = await tools.run(action, rec,
            likes: counters.$1, registrations: counters.$2);
    }
    if (context.mounted) {
      ok
          ? AppSnackbars.success(context, l.t(S.actionDone))
          : AppSnackbars.error(context, l.t(S.actionFailed));
    }
  }

  Future<bool> _confirmThen(
    BuildContext context, {
    required bool danger,
    required String title,
    required String body,
    required Future<bool> Function() action,
    bool neutral = false,
  }) async {
    final confirmed = await showAppConfirmDialog(
      context,
      title: title,
      message: body,
      confirmLabel: neutral
          ? context.read<LocalizationController>().t(S.closeManual)
          : context.read<LocalizationController>().t(S.confirmAction),
      danger: danger,
    );
    if (confirmed != true) return false;
    return action();
  }
}

/// One tools chip — outline pill with icon; disabled state is clearly muted.
class _ToolChip extends StatelessWidget {
  const _ToolChip({
    required this.label,
    required this.icon,
    required this.color,
    required this.colors,
    required this.enabled,
    required this.busy,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final Color color;
  final AyzrColors colors;
  final bool enabled;
  final bool busy;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final effective = enabled ? color : colors.textMuted;
    return Material(
      color: enabled
          ? color.withValues(alpha: 0.08)
          : colors.surfaceSecondary,
      borderRadius: BorderRadius.circular(AyzrRadii.pill),
      child: InkWell(
        onTap: enabled && !busy ? onTap : null,
        borderRadius: BorderRadius.circular(AyzrRadii.pill),
        child: Container(
          padding:
              const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.pill),
            border: Border.all(
                color: enabled
                    ? color.withValues(alpha: 0.75)
                    : colors.border),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              busy
                  ? SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(
                          strokeWidth: 1.8, color: effective))
                  : Icon(icon, size: 16, color: effective),
              const SizedBox(width: 8),
              Text(
                label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: FontWeight.w700,
                    color: enabled ? effective : colors.textMuted),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// A07 — Secure trade dialog
// ---------------------------------------------------------------------------
Future<double?> showSecureTradeDialog(
    BuildContext context, AnalystRecommendation rec) {
  final controller =
      TextEditingController(text: Formatters.price(rec.entry));
  final l = context.read<LocalizationController>();
  return showDialog<double>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Row(
        children: [
          Icon(Icons.shield_moon_rounded,
              size: 22, color: context.colors.warning),
          const SizedBox(width: 10),
          Expanded(child: Text(l.t(S.secureTitle))),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l.t(S.secureHelper),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                color: context.colors.textSecondary),
          ),
          const SizedBox(height: AyzrSpacing.lg),
          TextField(
            controller: controller,
            keyboardType:
                const TextInputType.numberWithOptions(decimal: true),
            textDirection: TextDirection.ltr,
            textAlign: TextAlign.end,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.price,
                fontWeight: FontWeight.w800,
                color: context.colors.textPrimary),
            decoration: InputDecoration(labelText: l.t(S.securePriceLabel)),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: Text(l.t(S.cancel)),
        ),
        FilledButton(
          style: FilledButton.styleFrom(
              backgroundColor: context.colors.warning,
              foregroundColor: context.colors.onPrimary),
          onPressed: () {
            final v =
                double.tryParse(controller.text.trim().replaceAll(',', ''));
            if (v == null || v <= 0) return;
            Navigator.of(ctx).pop(v);
          },
          child: Text(l.t(S.secureConfirm)),
        ),
      ],
    ),
  );
}

// ---------------------------------------------------------------------------
// A08 — Edit targets dialog
// ---------------------------------------------------------------------------
Future<bool?> showEditTargetsDialog(
    BuildContext context, AnalystRecommendation rec) {
  final l = context.read<LocalizationController>();
  final tp1 = TextEditingController(text: Formatters.price(rec.tp1));
  final tp2 = TextEditingController(
      text: rec.tp2 == null ? '' : Formatters.price(rec.tp2));
  final tp3 = TextEditingController(
      text: rec.tp3 == null ? '' : Formatters.price(rec.tp3));
  final sl = TextEditingController(text: Formatters.price(rec.stopLoss));
  String? errorKey;

  return showDialog<bool>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setState) => AlertDialog(
        title: Row(
          children: [
            Icon(Icons.edit_rounded, size: 22, color: context.colors.primary),
            const SizedBox(width: 10),
            Expanded(child: Text(l.t(S.editTargetsTitle))),
          ],
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _targetField(ctx, l.t(S.target1), tp1, true),
              const SizedBox(height: AyzrSpacing.md),
              _targetField(ctx, l.t(S.target2), tp2, false),
              const SizedBox(height: AyzrSpacing.md),
              _targetField(ctx, l.t(S.target3), tp3, false),
              const SizedBox(height: AyzrSpacing.md),
              _targetField(ctx, l.t(S.stopLoss), sl, true),
              if (errorKey != null) ...[
                const SizedBox(height: AyzrSpacing.md),
                Text(
                  l.t(S.values
                      .firstWhere((s) => s.name == errorKey, orElse: () => S.errorGeneric)),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      color: context.colors.danger),
                ),
              ],
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l.t(S.cancel)),
          ),
          FilledButton(
            onPressed: () async {
              double? d(TextEditingController c) => c.text.trim().isEmpty
                  ? null
                  : double.tryParse(c.text.trim().replaceAll(',', ''));
              final newTp1 = d(tp1);
              final newTp2 = d(tp2);
              final newTp3 = d(tp3);
              final newSl = d(sl);
              final orderError = SignalValidator.validate(
                direction: rec.direction,
                entry: rec.entry,
                tp1: newTp1,
                tp2: newTp2,
                tp3: newTp3,
                stopLoss: newSl,
              );
              if (newTp1 == null || newSl == null) {
                setState(() => errorKey = newTp1 == null
                    ? 'valTp1Required'
                    : 'valSlRequired');
                return;
              }
              if (orderError != null) {
                setState(() => errorKey = orderError);
                return;
              }
              final ok = await context
                  .read<SignalToolsController>()
                  .run(SignalAction.editTargets, rec,
                      tp1: newTp1,
                      tp2: newTp2,
                      tp3: newTp3,
                      sl: newSl);
              if (ctx.mounted) Navigator.of(ctx).pop(ok);
            },
            child: Text(l.t(S.saveTargets)),
          ),
        ],
      ),
    ),
  );
}

Widget _targetField(
    BuildContext context, String label, TextEditingController controller,
    bool required) {
  return TextField(
    controller: controller,
    keyboardType: const TextInputType.numberWithOptions(decimal: true),
    textDirection: TextDirection.ltr,
    textAlign: TextAlign.end,
    style: TextStyle(
        fontFamily: 'AYZR Sans',
        fontWeight: FontWeight.w700,
        color: context.colors.textPrimary),
    decoration: InputDecoration(
      labelText: required ? '$label *' : label,
    ),
  );
}

// ---------------------------------------------------------------------------
// A10 — Boost counters dialog (permission-gated tool)
// ---------------------------------------------------------------------------
Future<(int, int)?> showBoostDialog(
    BuildContext context, AnalystRecommendation rec) {
  final l = context.read<LocalizationController>();
  final likes =
      TextEditingController(text: rec.likes.toString());
  final regs = TextEditingController(text: rec.registrations.toString());

  return showDialog<(int, int)>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Row(
        children: [
          Icon(Icons.groups_rounded, size: 22, color: context.colors.cyan),
          const SizedBox(width: 10),
          Expanded(child: Text(l.t(S.boostTitle))),
        ],
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l.t(S.boostHelper),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                color: context.colors.textSecondary),
          ),
          const SizedBox(height: AyzrSpacing.lg),
          _targetField(ctx, l.t(S.likesLabel), likes, true),
          const SizedBox(height: AyzrSpacing.md),
          _targetField(ctx, l.t(S.registrationsLabel), regs, true),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: Text(l.t(S.cancel)),
        ),
        FilledButton(
          onPressed: () {
            final l2v = int.tryParse(likes.text.trim());
            final r = int.tryParse(regs.text.trim());
            if (l2v == null || r == null || l2v < 0 || r < 0) return;
            Navigator.of(ctx).pop((l2v, r));
          },
          child: Text(l.t(S.apply)),
        ),
      ],
    ),
  );
}
