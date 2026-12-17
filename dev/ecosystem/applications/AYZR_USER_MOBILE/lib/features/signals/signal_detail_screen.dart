import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/recommendation_model.dart';
import 'signals_controller.dart';
import 'widgets/recommendation_card.dart';

/// Signal detail (U11/U12): full card + analyst note + vertical timeline.
class SignalDetailScreen extends StatelessWidget {
  const SignalDetailScreen({super.key, required this.signalId});

  final String signalId;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final rec = context.watch<SignalsController>().byId(signalId);

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: rec == null
              ? const ErrorState()
              : Column(
                  children: [
                    _DetailHeader(title: l.t(S.recDetails), colors: c),
                    Expanded(
                      child: ListView(
                        physics: const BouncingScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(
                            AyzrSpacing.edge, AyzrSpacing.lg, AyzrSpacing.edge, 32),
                        children: [
                          RecommendationCard(rec: rec, expanded: true),
                          if (rec.note != null && rec.note!.isNotEmpty) ...[
                            const SizedBox(height: AyzrSpacing.lg),
                            _AnalystNote(colors: c, text: rec.note!),
                          ],
                          if (rec.timeline.isNotEmpty) ...[
                            const SizedBox(height: AyzrSpacing.xl),
                            Text(
                              l.t(S.timelineTitle),
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.sectionTitle,
                                  fontWeight: FontWeight.w700,
                                  color: c.textPrimary),
                            ),
                            const SizedBox(height: AyzrSpacing.lg),
                            TimelineComponent(events: rec.timeline),
                          ],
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
          _BackTile(colors: colors),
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

class _BackTile extends StatelessWidget {
  const _BackTile({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Material(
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
    );
  }
}

class _AnalystNote extends StatelessWidget {
  const _AnalystNote({required this.colors, required this.text});

  final AyzrColors colors;
  final String text;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: colors.cardElevated,
        border: Border.all(color: colors.primary.withValues(alpha: 0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.sticky_note_2_outlined,
                  size: 18, color: colors.cyan),
              const SizedBox(width: 8),
              Text(
                l.t(S.analystNote),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    fontWeight: FontWeight.w700,
                    color: colors.textSecondary),
              ),
            ],
          ),
          const SizedBox(height: AyzrSpacing.sm),
          Text(
            text,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.body,
                height: 1.7,
                color: colors.textPrimary),
          ),
        ],
      ),
    );
  }
}

/// Vertical timeline (U12): event dots + times (LTR) + labels, RTL aware.
class TimelineComponent extends StatelessWidget {
  const TimelineComponent({super.key, required this.events});

  final List<TimelineEvent> events;

  Color _colorFor(AyzrColors c, String kind) => switch (kind) {
        'created' => c.primary,
        'tp1' || 'tp2' || 'tp3' => c.success,
        'sl' => c.danger,
        'be_secured' => c.warning,
        'be_hit' => c.ice,
        'closed' => c.neutral,
        _ => c.textMuted,
      };

  IconData _iconFor(String kind) => switch (kind) {
        'created' => Icons.outlined_flag_rounded,
        'tp1' || 'tp2' || 'tp3' => Icons.check_rounded,
        'sl' => Icons.close_rounded,
        'be_secured' => Icons.shield_moon_rounded,
        'be_hit' => Icons.health_and_safety_outlined,
        'closed' => Icons.lock_outline_rounded,
        _ => Icons.info_outline_rounded,
      };

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (int i = 0; i < events.length; i++)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Time column stays LTR.
                SizedBox(
                  width: 52,
                  child: Align(
                    alignment: AlignmentDirectional.topStart,
                    child: Directionality(
                      textDirection: TextDirection.ltr,
                      child: Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Text(
                          Formatters.timeOfDay(events[i].time),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.label,
                              fontWeight: FontWeight.w600,
                              color: c.textMuted),
                        ),
                      ),
                    ),
                  ),
                ),
                // Rail.
                Column(
                  children: [
                    Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: _colorFor(c, events[i].kind)
                            .withValues(alpha: 0.14),
                        border: Border.all(
                            color: _colorFor(c, events[i].kind)
                                .withValues(alpha: 0.7)),
                      ),
                      child: Icon(_iconFor(events[i].kind),
                          size: 14, color: _colorFor(c, events[i].kind)),
                    ),
                    if (i != events.length - 1)
                      Expanded(
                        child: Container(width: 2, color: c.border),
                      ),
                  ],
                ),
                const SizedBox(width: AyzrSpacing.md),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsetsDirectional.only(bottom: 20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          events[i].label ??
                              switch (events[i].kind) {
                                'created' => l.t(S.entry),
                                'tp1' => '${l.t(S.target)} 1 — ${l.t(S.hit)}',
                                'tp2' => '${l.t(S.target)} 2 — ${l.t(S.hit)}',
                                'tp3' => '${l.t(S.target)} 3 — ${l.t(S.hit)}',
                                'sl' => l.t(S.statusSlHit),
                                'be_secured' => l.t(S.statusBeSecured),
                                'be_hit' => l.t(S.beHitMsg),
                                'closed' => l.t(S.statusClosedManual),
                                _ => l.t(S.finalResult),
                              },
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.bodySm,
                              fontWeight: FontWeight.w700,
                              color: c.textPrimary),
                        ),
                        if (events[i].detail != null &&
                            events[i].detail!.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              events[i].detail!,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.caption,
                                  color: c.textSecondary),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Lot & risk calculator bottom sheet (U13/U14) — empty state first, result
/// card after calculation, validation errors shown inline.
Future<void> showLotCalculatorSheet(
    BuildContext context, RecommendationModel rec) {
  return showAppBottomSheet(context, builder: (_) => _LotCalculatorSheet(rec: rec));
}

class _LotCalculatorSheet extends StatefulWidget {
  const _LotCalculatorSheet({required this.rec});

  final RecommendationModel rec;

  @override
  State<_LotCalculatorSheet> createState() => _LotCalculatorSheetState();
}

class _LotCalculatorSheetState extends State<_LotCalculatorSheet> {
  final _balance = TextEditingController();
  final _risk = TextEditingController(text: '1');
  final _formKey = GlobalKey<FormState>();

  ({double lot, double distance, double riskAmount, double loss})? result;
  String? validationError;

  @override
  void dispose() {
    _balance.dispose();
    _risk.dispose();
    super.dispose();
  }

  void _calculate() {
    final l = context.read<LocalizationController>();
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final balance = double.tryParse(_balance.text.replaceAll(',', '')) ?? 0;
    final risk = double.tryParse(_risk.text) ?? 0;
    if (balance <= 0) {
      setState(() => validationError = l.t(S.enterValidBalance));
      return;
    }
    if (risk <= 0 || risk > 100) {
      setState(() => validationError = l.t(S.enterValidRisk));
      return;
    }
    final lot = LotCalculator.recommendedLot(
      balance: balance,
      riskPercent: risk,
      entry: widget.rec.entry ?? 0,
      stopLoss: widget.rec.stopLoss ?? 0,
    );
    if (lot == null) {
      setState(() => validationError = l.t(S.errorGeneric));
      return;
    }
    setState(() {
      validationError = null;
      final distance =
          (widget.rec.entry! - widget.rec.stopLoss!).abs();
      final riskAmount = balance * risk / 100;
      final loss = lot * (distance / LotCalculator.pipSize) *
          LotCalculator.pipSize *
          LotCalculator.contractSizeOunces;
      result = (
        lot: lot,
        distance: distance,
        riskAmount: riskAmount,
        loss: loss,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();

    return Padding(
      padding: EdgeInsets.only(
        left: AyzrSpacing.xl,
        right: AyzrSpacing.xl,
        top: AyzrSpacing.md,
        bottom:
            MediaQuery.viewInsetsOf(context).bottom + AyzrSpacing.xl,
      ),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header.
              Row(
                children: [
                  Icon(Icons.calculate_rounded, size: 22, color: c.cyan),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      l.t(S.lotCalcTitle),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.sectionTitle,
                          fontWeight: FontWeight.w700,
                          color: c.textPrimary),
                    ),
                  ),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Text(
                      widget.rec.symbol,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.bodySm,
                          fontWeight: FontWeight.w700,
                          color: c.textSecondary),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AyzrSpacing.lg),
              // Entry/SL info.
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.inner),
                  color: c.surfaceSecondary,
                  border: Border.all(color: c.border),
                ),
                child: Row(
                  children: [
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        Formatters.price(widget.rec.entry),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.body,
                            fontWeight: FontWeight.w800,
                            color: c.textPrimary),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(l.t(S.entry),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textMuted)),
                    const Spacer(),
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        Formatters.price(widget.rec.stopLoss),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.body,
                            fontWeight: FontWeight.w800,
                            color: c.danger),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(l.t(S.stopLoss),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textMuted)),
                  ],
                ),
              ),
              const SizedBox(height: AyzrSpacing.lg),
              TextFormField(
                controller: _balance,
                keyboardType: const TextInputType.numberWithOptions(
                    decimal: true),
                textInputAction: TextInputAction.next,
                style: TextStyle(color: c.textPrimary),
                decoration: InputDecoration(
                  labelText: l.t(S.accountBalance),
                  prefixIcon: Icon(Icons.account_balance_wallet_outlined,
                      size: 20, color: c.textMuted),
                ),
                validator: (v) =>
                    (double.tryParse(v?.replaceAll(',', '') ?? '') ?? 0) > 0
                        ? null
                        : l.t(S.enterValidBalance),
              ),
              const SizedBox(height: AyzrSpacing.md),
              TextFormField(
                controller: _risk,
                keyboardType: const TextInputType.numberWithOptions(
                    decimal: true),
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _calculate(),
                style: TextStyle(color: c.textPrimary),
                decoration: InputDecoration(
                  labelText: l.t(S.riskPercent),
                  prefixIcon: Icon(Icons.percent_rounded,
                      size: 20, color: c.textMuted),
                ),
                validator: (v) {
                  final r = double.tryParse(v ?? '') ?? 0;
                  return (r > 0 && r <= 100)
                      ? null
                      : l.t(S.enterValidRisk);
                },
              ),
              const SizedBox(height: AyzrSpacing.lg),
              PrimaryButton(
                  label: l.t(S.calcNow), onPressed: _calculate),
              if (validationError != null)
                Padding(
                  padding: const EdgeInsets.only(top: AyzrSpacing.md),
                  child: Text(
                    validationError!,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        color: c.danger),
                  ),
                ),
              // Result card (only after calculate — approved U13 rule).
              if (result != null) ...[
                const SizedBox(height: AyzrSpacing.xl),
                Container(
                  padding: const EdgeInsets.all(AyzrSpacing.lg),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
                    color: c.cardEntryHighlight,
                    border: Border.all(
                        color: c.primary.withValues(alpha: 0.55)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        l.t(S.lotResult),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            fontWeight: FontWeight.w600,
                            color: c.textSecondary),
                      ),
                      const SizedBox(height: 6),
                      Directionality(
                        textDirection: TextDirection.ltr,
                        child: Text(
                          result!.lot.toStringAsFixed(2),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.heroNumber,
                              fontWeight: FontWeight.w800,
                              color: c.cyan),
                        ),
                      ),
                      const SizedBox(height: AyzrSpacing.md),
                      _ResultRow(
                          label: l.t(S.slDistance),
                          value: Formatters.price(result!.distance),
                          colors: c),
                      _ResultRow(
                          label: l.t(S.riskAmount),
                          value: Formatters.price(result!.riskAmount),
                          colors: c),
                      _ResultRow(
                          label: l.t(S.lossAtSl),
                          value: Formatters.price(result!.loss),
                          colors: c,
                          danger: true),
                      const SizedBox(height: AyzrSpacing.md),
                      SecondaryButton(
                        label: l.t(S.useThisLot),
                        icon: Icons.check_rounded,
                        expand: true,
                        onPressed: () => Navigator.of(context).pop(result!.lot),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  AyzrColors colors(BuildContext context) => context.colors;
}

class _ResultRow extends StatelessWidget {
  const _ResultRow({
    required this.label,
    required this.value,
    required this.colors,
    this.danger = false,
  });

  final String label;
  final String value;
  final AyzrColors colors;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: colors.textSecondary),
            ),
          ),
          Directionality(
            textDirection: TextDirection.ltr,
            child: Text(
              value,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  fontWeight: FontWeight.w800,
                  color: danger ? colors.danger : colors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}
