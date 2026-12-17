import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/models.dart';
import '../../data/models/signal_guard.dart';
import '../controllers.dart';

/// Symbols supported by the system. The backend list is authoritative —
/// extend here once confirmed with the existing project (single place).
const List<String> kSupportedSymbols = ['XAUUSD'];

// ---------------------------------------------------------------------------
// A03 — Audience selection sheet
// ---------------------------------------------------------------------------
Future<void> showAudienceSheet(BuildContext context) {
  return showAppBottomSheet(context, builder: (_) => const _AudienceSheet());
}

class _AudienceSheet extends StatefulWidget {
  const _AudienceSheet();

  @override
  State<_AudienceSheet> createState() => _AudienceSheetState();
}

class _AudienceSheetState extends State<_AudienceSheet> {
  late Set<AudienceSegment> _selected =
      Set<AudienceSegment>.from(context.read<ChannelController>().audience);
  bool saving = false;
  String? error;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();

    final rows = <(AudienceSegment, String, String)>[
      (AudienceSegment.free, l.t(S.audienceFree), l.t(S.audienceFreeDesc)),
      (AudienceSegment.pro, l.t(S.audiencePro), l.t(S.audienceProDesc)),
      (
        AudienceSegment.vipGold,
        l.t(S.audienceVipGold),
        l.t(S.audienceVipGoldDesc)
      ),
    ];

    return Padding(
      padding: EdgeInsets.only(
        left: AyzrSpacing.xl,
        right: AyzrSpacing.xl,
        top: AyzrSpacing.md,
        bottom: MediaQuery.viewInsetsOf(context).bottom + AyzrSpacing.xl,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.people_alt_rounded, size: 22, color: c.cyan),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  l.t(S.audienceTitle),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.sectionTitle,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary),
                ),
              ),
              TextButton(
                onPressed: () => setState(() {
                  _selected = <AudienceSegment>{...AudienceSegment.values};
                  error = null;
                }),
                child: Text(l.t(S.selectAll),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        color: c.primary)),
              ),
              TextButton(
                onPressed: () => setState(() {
                  _selected.clear();
                  error = null;
                }),
                child: Text(l.t(S.clearAll),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        color: c.textSecondary)),
              ),
            ],
          ),
          const SizedBox(height: AyzrSpacing.md),
          for (final (seg, title, desc) in rows)
            _AudienceRow(
              title: title,
              desc: desc,
              selected: _selected.contains(seg),
              colors: c,
              onTap: () => setState(() {
                _selected.contains(seg)
                    ? _selected.remove(seg)
                    : _selected.add(seg);
                error = null;
              }),
            ),
          // Empty-validation state (approved A03 variant).
          AnimatedSize(
            duration: AyzrDurations.pageFade,
            child: _selected.isEmpty
                ? Container(
                    margin: const EdgeInsets.only(top: AyzrSpacing.md),
                    padding: const EdgeInsets.all(AyzrSpacing.md),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(AyzrRadii.inner),
                      color: c.dangerContainer,
                      border: Border.all(
                          color: c.danger.withValues(alpha: 0.6)),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.error_outline_rounded,
                            size: 20, color: c.danger),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            l.t(S.valAudienceRequired),
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                color: c.danger),
                          ),
                        ),
                      ],
                    ),
                  )
                : const SizedBox(width: double.infinity),
          ),
          const SizedBox(height: AyzrSpacing.lg),
          PrimaryButton(
            label: saving
                ? l.t(S.saving)
                : '${l.t(S.apply)} · ${_selected.length} ${l.t(S.audienceSelectedCount)}',
            busy: saving,
            onPressed: () async {
              if (_selected.isEmpty) {
                setState(() => error = 'valAudienceRequired');
                return;
              }
              setState(() => saving = true);
              final ok = await context
                  .read<ChannelController>()
                  .saveAudience(_selected.toList());
              if (!mounted) return;
              setState(() => saving = false);
              final l2 = context.read<LocalizationController>();
              if (ok) {
                Navigator.of(context).pop();
                AppSnackbars.success(context, l2.t(S.appliedOk));
              } else {
                AppSnackbars.error(context, l2.t(S.errorGeneric));
              }
            },
          ),
        ],
      ),
    );
  }
}

class _AudienceRow extends StatelessWidget {
  const _AudienceRow({
    required this.title,
    required this.desc,
    required this.selected,
    required this.colors,
    required this.onTap,
  });

  final String title;
  final String desc;
  final bool selected;
  final AyzrColors colors;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AyzrSpacing.md),
      child: Material(
        color: selected
            ? colors.primary.withValues(alpha: 0.10)
            : colors.surfaceSecondary,
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
          child: Container(
            padding:
                const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
              border: Border.all(
                  color: selected
                      ? colors.primary
                      : colors.border,
                  width: selected ? 1.4 : 1),
            ),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: selected
                        ? colors.primary.withValues(alpha: 0.16)
                        : colors.card,
                    border: Border.all(color: colors.border),
                  ),
                  child: Icon(
                    switch (title) {
                      'Free' => Icons.person_outline_rounded,
                      'Pro' => Icons.flash_on_rounded,
                      _ => Icons.workspace_premium_rounded,
                    },
                    size: 20,
                    color: selected ? colors.primary : colors.textSecondary,
                  ),
                ),
                const SizedBox(width: AyzrSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        title,
                        textDirection: TextDirection.ltr,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.body,
                            fontWeight: FontWeight.w700,
                            color: colors.textPrimary),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        desc,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: colors.textMuted),
                      ),
                    ],
                  ),
                ),
                SizedBox(
                  width: 26,
                  height: 26,
                  child: Checkbox(
                    value: selected,
                    onChanged: (_) => onTap(),
                    shape: const CircleBorder(),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// A02 — Create recommendation sheet
// ---------------------------------------------------------------------------
Future<void> showCreateSignalSheet(BuildContext context) {
  return showAppBottomSheet(
    context,
    isScrollControlled: true,
    builder: (_) => const _CreateSignalSheet(),
  );
}

class _CreateSignalSheet extends StatefulWidget {
  const _CreateSignalSheet();

  @override
  State<_CreateSignalSheet> createState() => _CreateSignalSheetState();
}

class _CreateSignalSheetState extends State<_CreateSignalSheet> {
  TradeDirection _direction = TradeDirection.buy;
  String _symbol = kSupportedSymbols.first;
  final _entry = TextEditingController();
  final _tp1 = TextEditingController();
  final _tp2 = TextEditingController();
  final _tp3 = TextEditingController();
  final _sl = TextEditingController();
  final _secure = TextEditingController();
  final _note = TextEditingController();
  bool _secureEnabled = false;
  bool publishing = false;
  List<String> _errors = [];

  @override
  void dispose() {
    _entry.dispose();
    _tp1.dispose();
    _tp2.dispose();
    _tp3.dispose();
    _sl.dispose();
    _secure.dispose();
    _note.dispose();
    super.dispose();
  }

  double? _num(TextEditingController c) {
    final raw = c.text.trim().replaceAll(',', '');
    if (raw.isEmpty) return null;
    return double.tryParse(raw);
  }

  void _publish() {
    final channel = context.read<ChannelController>();
    setState(() => _errors = []);

    // Audience gate (spec: منع النشر بدون جمهور).
    if (!channel.hasAudience) {
      setState(() => _errors = ['valAudienceRequired']);
      return;
    }
    final entry = _num(_entry);
    final tp1 = _num(_tp1);
    final tp2 = _num(_tp2);
    final tp3 = _num(_tp3);
    final sl = _num(_sl);
    final secure = _secureEnabled ? _num(_secure) : null;

    // Numeric sanity.
    if (entry == null ||
        tp1 == null ||
        sl == null ||
        (_tp2.text.isNotEmpty && tp2 == null) ||
        (_tp3.text.isNotEmpty && tp3 == null) ||
        (_secureEnabled && _secure.text.isNotEmpty && secure == null)) {
      setState(() => _errors = ['valEnterNumbers']);
      return;
    }

    // BUY/SELL price-order rules (SignalValidator — unit tested).
    final orderError = SignalValidator.validate(
      direction: _direction,
      entry: entry,
      tp1: tp1,
      tp2: _tp2.text.isNotEmpty ? tp2 : null,
      tp3: _tp3.text.isNotEmpty ? tp3 : null,
      stopLoss: sl,
    );
    if (orderError != null) {
      setState(() => _errors = [orderError]);
      return;
    }

    final draft = AnalystRecommendation(
      id: '',
      symbol: _symbol,
      direction: _direction,
      status: RecommendationStatus.active,
      createdAt: DateTime.now(),
      watermark: '',
      likes: 0,
      registrations: 0,
      audiences: channel.audience,
      entry: entry,
      tp1: tp1,
      tp2: _tp2.text.isNotEmpty ? tp2 : null,
      tp3: _tp3.text.isNotEmpty ? tp3 : null,
      stopLoss: sl,
      securedAt: _secureEnabled && _secure.text.isNotEmpty ? secure : null,
      note: _note.text.trim(),
    );

    unawaited(channel.publishRecommendation(draft).then((ok) {
      if (!mounted) return;
      if (ok) {
        Navigator.of(context).pop();
        AppSnackbars.success(
            context, context.read<LocalizationController>().t(S.publishedOk));
      } else {
        setState(() => _errors = ['errorGeneric']);
      }
    }));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final channel = context.watch<ChannelController>();
    final audLabel = channel.audience.isEmpty
        ? '—'
        : channel.audience
            .map((a) => switch (a) {
                  AudienceSegment.free => l.t(S.audienceFree),
                  AudienceSegment.pro => l.t(S.audiencePro),
                  AudienceSegment.vipGold => l.t(S.audienceVipGold),
                })
            .join(' · ');

    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.94,
      minChildSize: 0.6,
      maxChildSize: 0.98,
      builder: (context, scrollController) => Container(
        decoration: BoxDecoration(
          color: c.cardElevated,
          borderRadius: const BorderRadius.vertical(
              top: Radius.circular(AyzrRadii.sheet)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Header (approved A02): lightning tile + title + close.
            Padding(
              padding: const EdgeInsets.fromLTRB(
                  AyzrSpacing.lg, AyzrSpacing.md, AyzrSpacing.lg, 0),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(AyzrRadii.inner),
                      color: c.primary.withValues(alpha: 0.14),
                      border: Border.all(
                          color: c.primary.withValues(alpha: 0.6)),
                    ),
                    child: Icon(Icons.bolt_rounded, size: 24, color: c.cyan),
                  ),
                  const SizedBox(width: AyzrSpacing.md),
                  Expanded(
                    child: Text(
                      l.t(S.newRecommendation),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.screenTitle - 1,
                          fontWeight: FontWeight.w800,
                          color: c.textPrimary),
                    ),
                  ),
                  _CloseTile(colors: c),
                ],
              ),
            ),
            Divider(color: c.border, height: 24),
            Expanded(
              child: ListView(
                controller: scrollController,
                physics: const BouncingScrollPhysics(),
                padding: const EdgeInsets.symmetric(
                    horizontal: AyzrSpacing.lg),
                children: [
                  // Audience card.
                  Material(
                    color: Colors.transparent,
                    borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
                    child: InkWell(
                      onTap: () => showAudienceSheet(context),
                      borderRadius:
                          BorderRadius.circular(AyzrRadii.inner + 2),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 14),
                        decoration: BoxDecoration(
                          borderRadius:
                              BorderRadius.circular(AyzrRadii.inner + 2),
                          color: c.cardEntryHighlight,
                          border: Border.all(
                              color: c.primary.withValues(alpha: 0.6)),
                        ),
                        child: Row(
                          children: [
                            Icon(Icons.people_alt_rounded,
                                size: 20, color: c.primary),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                '${l.t(S.to)} $audLabel',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textAlign: TextAlign.end,
                                style: TextStyle(
                                    fontFamily: 'AYZR Sans',
                                    fontSize: AyzrType.body,
                                    fontWeight: FontWeight.w700,
                                    color: c.textPrimary),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Icon(Icons.chevron_left_rounded,
                                size: 22, color: c.textSecondary),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: AyzrSpacing.md),
                  // Symbol selector.
                  Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 14, vertical: 12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
                      color: c.surfaceSecondary,
                      border: Border.all(color: c.border),
                    ),
                    child: Row(
                      children: [
                        PopupMenuButton<String>(
                          initialValue: _symbol,
                          onSelected: (s) => setState(() => _symbol = s),
                          itemBuilder: (ctx) => [
                            for (final s in kSupportedSymbols)
                              PopupMenuItem(value: s, child: Text(s)),
                          ],
                          child: Row(
                            children: [
                              Icon(Icons.monetization_on_rounded,
                                  size: 20, color: c.warning),
                              const SizedBox(width: 8),
                              Text(
                                _symbol,
                                textDirection: TextDirection.ltr,
                                style: TextStyle(
                                    fontFamily: 'AYZR Sans',
                                    fontSize: AyzrType.body + 1,
                                    fontWeight: FontWeight.w800,
                                    color: c.textPrimary),
                              ),
                              Icon(Icons.keyboard_arrow_down_rounded,
                                  size: 20, color: c.textSecondary),
                            ],
                          ),
                        ),
                        const Spacer(),
                        Text(
                          l.t(S.symbolLabel),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption,
                              color: c.textMuted),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: AyzrSpacing.md),
                  // BUY / SELL.
                  Row(
                    children: [
                      Expanded(
                        child: _DirectionButton(
                          label: l.t(S.directionSell),
                          icon: Icons.trending_down_rounded,
                          isBuy: false,
                          selected: _direction == TradeDirection.sell,
                          colors: c,
                          onTap: () =>
                              setState(() => _direction = TradeDirection.sell),
                        ),
                      ),
                      const SizedBox(width: AyzrSpacing.md),
                      Expanded(
                        child: _DirectionButton(
                          label: l.t(S.directionBuy),
                          icon: Icons.trending_up_rounded,
                          isBuy: true,
                          selected: _direction == TradeDirection.buy,
                          colors: c,
                          onTap: () =>
                              setState(() => _direction = TradeDirection.buy),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AyzrSpacing.md),
                  // Price grid (approved A02 layout).
                  Row(
                    children: [
                      Expanded(
                          child: _PriceField(
                        controller: _sl,
                        label: l.t(S.stopLoss),
                        required_: true,
                        icon: Icons.shield_outlined,
                        colors: c,
                      )),
                      const SizedBox(width: AyzrSpacing.md),
                      Expanded(
                          child: _PriceField(
                        controller: _entry,
                        label: l.t(S.entryPrice),
                        required_: true,
                        icon: Icons.trending_up_rounded,
                        colors: c,
                      )),
                    ],
                  ),
                  const SizedBox(height: AyzrSpacing.md),
                  Row(
                    children: [
                      Expanded(
                          child: _PriceField(
                        controller: _tp3,
                        label: l.t(S.target3),
                        icon: Icons.outlined_flag_rounded,
                        colors: c,
                      )),
                      const SizedBox(width: AyzrSpacing.md),
                      Expanded(
                          child: _PriceField(
                        controller: _tp2,
                        label: l.t(S.target2),
                        icon: Icons.outlined_flag_rounded,
                        colors: c,
                      )),
                    ],
                  ),
                  const SizedBox(height: AyzrSpacing.md),
                  Row(
                    children: [
                      Expanded(
                          child: _PriceField(
                        controller: _secure,
                        label: l.t(S.secureEntry),
                        icon: Icons.lock_open_rounded,
                        colors: c,
                        enabled: _secureEnabled,
                        trailing: Switch(
                          value: _secureEnabled,
                          onChanged: (v) => setState(() {
                            _secureEnabled = v;
                            if (v && _secure.text.isEmpty) {
                              _secure.text = _entry.text;
                            }
                          }),
                          activeColor: c.primary,
                        ),
                      )),
                      const SizedBox(width: AyzrSpacing.md),
                      Expanded(
                          child: _PriceField(
                        controller: _tp1,
                        label: l.t(S.target1),
                        required_: true,
                        icon: Icons.flag_rounded,
                        colors: c,
                      )),
                    ],
                  ),
                  const SizedBox(height: AyzrSpacing.md),
                  // Analyst note (≤2000).
                  TextField(
                    controller: _note,
                    maxLength: AppConfig.analystNoteMaxLength,
                    minLines: 3,
                    maxLines: 5,
                    style: TextStyle(color: c.textPrimary),
                    buildCounter: (context,
                            {required currentLength,
                            required isFocused,
                            maxLength}) =>
                        null,
                    decoration: InputDecoration(
                      hintText: l.t(S.noteHint),
                      hintStyle: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.bodySm,
                          color: c.textMuted),
                    ),
                  ),
                  // Validation errors (approved A02 error state).
                  if (_errors.isNotEmpty)
                    Container(
                      margin: const EdgeInsets.only(top: AyzrSpacing.sm),
                      padding: const EdgeInsets.all(AyzrSpacing.md),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(AyzrRadii.inner),
                        color: c.dangerContainer,
                        border: Border.all(
                            color: c.danger.withValues(alpha: 0.6)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          for (final key in _errors)
                            Padding(
                              padding:
                                  const EdgeInsets.symmetric(vertical: 2),
                              child: Row(
                                children: [
                                  Icon(Icons.error_outline_rounded,
                                      size: 17, color: c.danger),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      l.t(S.values.firstWhere(
                                          (s) => s.name == key,
                                          orElse: () => S.errorGeneric)),
                                      style: TextStyle(
                                          fontFamily: 'AYZR Sans',
                                          fontSize: AyzrType.bodySm,
                                          color: c.danger),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                  const SizedBox(height: AyzrSpacing.lg),
                ],
              ),
            ),
            // Fixed publish button (approved: ثابت أسفل الشيت).
            Padding(
              padding: EdgeInsets.fromLTRB(
                  AyzrSpacing.lg,
                  AyzrSpacing.md,
                  AyzrSpacing.lg,
                  AyzrSpacing.lg +
                      MediaQuery.paddingOf(context).bottom * 0.3),
              child: PrimaryButton(
                label: publishing ? l.t(S.publishing) : l.t(S.publishRec),
                busy: publishing || channel.publishing,
                icon: Icons.bolt_rounded,
                onPressed: _publish,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CloseTile extends StatelessWidget {
  const _CloseTile({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      borderRadius: BorderRadius.circular(AyzrRadii.inner),
      child: InkWell(
        onTap: () => Navigator.of(context).pop(),
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        child: Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner),
            border: Border.all(color: colors.border),
          ),
          child: Icon(Icons.close_rounded, size: 20, color: colors.textSecondary),
        ),
      ),
    );
  }
}

class _DirectionButton extends StatelessWidget {
  const _DirectionButton({
    required this.label,
    required this.icon,
    required this.isBuy,
    required this.selected,
    required this.colors,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool isBuy;
  final bool selected;
  final AyzrColors colors;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = isBuy ? colors.success : colors.danger;
    return Material(
      color: selected
          ? color.withValues(alpha: 0.10)
          : colors.surfaceSecondary,
      borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        child: Container(
          height: 56,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
            border: Border.all(
                color: selected ? color : colors.border,
                width: selected ? 1.6 : 1),
            boxShadow: selected
                ? [
                    BoxShadow(
                        color: color.withValues(alpha: 0.25), blurRadius: 12),
                  ]
                : null,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon,
                  size: 20,
                  color: selected ? color : colors.textMuted),
              const SizedBox(width: 10),
              Text(
                '$label ${isBuy ? 'BUY' : 'SELL'}',
                textDirection: TextDirection.ltr,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body + 1,
                    fontWeight: FontWeight.w800,
                    color:
                        selected ? color : colors.textSecondary),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Price field tile matching the approved A02 boxes: icon + label above value.
class _PriceField extends StatelessWidget {
  const _PriceField({
    required this.controller,
    required this.label,
    required this.icon,
    required this.colors,
    this.required_ = false,
    this.enabled = true,
    this.trailing,
  });

  final TextEditingController controller;
  final String label;
  final IconData icon;
  final AyzrColors colors;
  final bool required_;
  final bool enabled;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        color: enabled ? colors.surfaceSecondary : colors.surfaceSecondary,
        border: Border.all(
            color:
                enabled ? colors.border : colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(icon, size: 15, color: colors.textMuted),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  required_ ? '$label *' : label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.start,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      fontWeight: FontWeight.w600,
                      color: colors.textSecondary),
                ),
              ),
              if (trailing != null)
                Transform.scale(scale: 0.72, child: trailing!),
            ],
          ),
          SizedBox(
            height: 30,
            child: TextField(
              controller: controller,
              enabled: enabled,
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              textAlign: TextAlign.end,
              maxLines: 1,
              textDirection: TextDirection.ltr,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.price - 2,
                  fontWeight: FontWeight.w800,
                  color: colors.textPrimary),
              decoration: const InputDecoration(
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                isDense: true,
                contentPadding: EdgeInsets.zero,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
