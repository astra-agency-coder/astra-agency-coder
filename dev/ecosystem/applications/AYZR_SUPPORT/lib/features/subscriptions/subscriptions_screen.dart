import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/network/api_client.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/permissions/permissions.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';
import 'subscription_history_screen.dart';

/// Subscription management hub — activate (Pro / VIP Gold), suspend, and the
/// subscription history. Only employees holding the matching server-granted
/// permission can perform each operation (guards + server enforcement).
class SubscriptionsScreen extends StatefulWidget {
  const SubscriptionsScreen({super.key});

  @override
  State<SubscriptionsScreen> createState() => _SubscriptionsScreenState();
}

class _SubscriptionsScreenState extends State<SubscriptionsScreen>
    with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final c = context.colors;
    final l = context.t;
    final employee = context.employee;

    final canActivatePro =
        employee?.can(Permission.subscriptionsActivatePro) ?? false;
    final canActivateVip =
        employee?.can(Permission.subscriptionsActivateVip) ?? false;
    final canSuspend = employee?.can(Permission.subscriptionsSuspend) ?? false;

    return SafeArea(
      bottom: false,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(
            AyzrSpacing.edge, 0, AyzrSpacing.edge, AyzrSpacing.xxxl),
        children: [
          StaffHeader(title: l(S.subsTitle)),
          const SizedBox(height: AyzrSpacing.lg),
          SectionCard(
            title: l(S.moreActions),
            icon: Icons.admin_panel_settings_outlined,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (canActivatePro || canActivateVip)
                  _actionRow(
                    c: c,
                    icon: Icons.add_moderator_rounded,
                    iconColor: c.success,
                    title: l(S.activateSubscription),
                    subtitle: [
                      if (canActivatePro) 'Pro',
                      if (canActivateVip) 'VIP Gold',
                    ].join(' · '),
                    onTap: () => _openActivate(context),
                  ),
                if (canSuspend) ...[
                  if (canActivatePro || canActivateVip)
                    const SizedBox(height: AyzrSpacing.md),
                  _actionRow(
                    c: c,
                    icon: Icons.pause_circle_outline_rounded,
                    iconColor: c.danger,
                    title: l(S.suspendSubscription),
                    subtitle: l(S.impactNotice),
                    onTap: () => _openSuspend(context),
                  ),
                ],
                if (!canActivatePro && !canActivateVip && !canSuspend)
                  Text(l(S.scopeNotice),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.bodySm,
                          color: c.textMuted)),
                const SizedBox(height: AyzrSpacing.md),
                _actionRow(
                  c: c,
                  icon: Icons.history_rounded,
                  iconColor: c.cyan,
                  title: l(S.subscriptionHistory),
                  subtitle: l(S.allSubscriptions),
                  onTap: () => Navigator.of(context, rootNavigator: true)
                      .push(MaterialPageRoute<void>(
                          builder: (_) => const SubscriptionHistoryScreen())),
                ),
              ],
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          SectionCard(
            title: l(S.freeNote),
            icon: Icons.info_outline_rounded,
            child: Text(l(S.readonlyNotice),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    height: 1.6,
                    color: c.textMuted)),
          ),
        ],
      ),
    );
  }

  void _openActivate(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.colors.bgBase,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
      builder: (_) => const _ActivateSheet(),
    );
  }

  void _openSuspend(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: context.colors.bgBase,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(26))),
      builder: (_) => const _SuspendSheet(),
    );
  }

  Widget _actionRow({
    required AyzrColors c,
    required IconData icon,
    required Color iconColor,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) =>
      Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(AyzrSpacing.md),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AyzrRadii.inner),
              color: c.surfaceSecondary,
              border: Border.all(color: c.border),
            ),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    color: iconColor.withValues(alpha: 0.13),
                    border:
                        Border.all(color: iconColor.withValues(alpha: 0.5)),
                  ),
                  child: Icon(icon, size: 18, color: iconColor),
                ),
                const SizedBox(width: AyzrSpacing.md),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title,
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.bodySm,
                              fontWeight: FontWeight.w800,
                              color: c.textPrimary)),
                      const SizedBox(height: 2),
                      Text(subtitle,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption,
                              color: c.textMuted)),
                    ],
                  ),
                ),
                Icon(Icons.chevron_left_rounded,
                    size: 20, color: c.textMuted),
              ],
            ),
          ),
        ),
      );
}

/// Activation form — every field the server contract requires, with a full
/// confirmation summary before submit. `paid` activations require a linked
/// payment reference; the server re-verifies payment state and rejects
/// unverified ones (client error surfaces [S.payNotConfirmed] semantics).
class _ActivateSheet extends StatefulWidget {
  const _ActivateSheet();

  @override
  State<_ActivateSheet> createState() => _ActivateSheetState();
}

class _ActivateSheetState extends State<_ActivateSheet> {
  final _userId = TextEditingController();
  final _months = TextEditingController(text: '1');
  final _txId = TextEditingController();
  final _reason = TextEditingController();
  final _notes = TextEditingController();

  String _plan = 'pro';
  String _type = 'paid';
  DateTime _start = DateTime.now();
  bool _busy = false;
  String? _error;
  SubPlan? _resolvedPlan;

  @override
  void dispose() {
    _userId.dispose();
    _months.dispose();
    _txId.dispose();
    _reason.dispose();
    _notes.dispose();
    super.dispose();
  }

  bool get _typeNeedsTx =>
      _type == 'paid' || _type == 'manual';

  bool get _formValid =>
      V.notEmpty(_userId.text) &&
      V.months(_months.text) &&
      (!_typeNeedsTx || V.notEmpty(_txId.text)) &&
      V.notEmpty(_reason.text);

  Future<void> _submit() async {
    if (!_formValid || _busy) return;
    // Confirmation summary first.
    final employee = context.employee;
    final l = context.t;
    final months = int.parse(_months.text.trim());
    final end = DateTime(_start.year, _start.month + months, _start.day);
    final c = context.colors;
    final ok = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        backgroundColor: c.card,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AyzrRadii.card)),
        title: Text(l(S.confirmSummary),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontWeight: FontWeight.w800,
                fontSize: AyzrType.cardTitle,
                color: c.textPrimary)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _sumRow(l(S.targetUser), _userId.text.trim(), ctx),
            _sumRow(l(S.subscriptionTier),
                _plan == 'vip' ? l(S.planVipGold) : l(S.planPro), ctx),
            _sumRow(l(S.durationMonths), '$months', ctx),
            _sumRow(l(S.startTime), Fmt.date(_start), ctx),
            _sumRow(l(S.endTime), Fmt.date(end), ctx),
            _sumRow(
                l(S.activationType),
                _type == 'paid'
                    ? l(S.actTypePaid)
                    : _type == 'manual'
                        ? l(S.actTypeManual)
                        : _type == 'fix'
                            ? l(S.actTypeFix)
                            : l(S.actTypeComp),
                ctx),
            if (_txId.text.trim().isNotEmpty)
              _sumRow(l(S.linkedTxId), _txId.text.trim(), ctx),
            _sumRow(l(S.reason), _reason.text.trim(), ctx),
            _sumRow(l(S.operator), employee?.name ?? '—', ctx),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(l(S.cancel),
                  style:
                      TextStyle(fontFamily: 'AYZR Sans', color: c.textMuted))),
          Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(AyzrRadii.button),
            child: InkWell(
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              onTap: () => Navigator.pop(ctx, true),
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 18, vertical: 9),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.button),
                  gradient: c.primaryGradient,
                ),
                child: Text(l(S.confirm),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontWeight: FontWeight.w800,
                        fontSize: AyzrType.bodySm,
                        color: Colors.white)),
              ),
            ),
          ),
        ],
      ),
    );
    if (ok != true) return;

    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = context.read<SupportRepository>();
    try {
      final rec = await repo.activate(
        userId: _userId.text.trim(),
        plan: _plan,
        months: months,
        activationType: _type,
        paymentTxId: _txId.text,
        reason: _reason.text,
        notes: _notes.text,
        startOverride: _start,
      );
      if (!mounted) return;
      setState(() {
        _busy = false;
        _resolvedPlan = rec.plan;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(context.t(S.activateSuccess),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: context.colors.success))));
      if (mounted) Navigator.of(context).pop();
    } on ApiException catch (e) {
      setState(() {
        _busy = false;
        _error = e.isNetwork
            ? context.t(S.networkError)
            : e.isForbidden
                ? context.t(S.forbiddenMsg)
                : context.t(S.activateFailed);
      });
    } catch (_) {
      setState(() {
        _busy = false;
        _error = context.t(S.activateFailed);
      });
    }
  }

  Widget _sumRow(String k, String v, BuildContext ctx) {
    final c = ctx.colors;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 118,
            child: Text(k,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted)),
          ),
          Expanded(
            child: Text(v,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 1,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;
    final employee = context.employee;

    return Padding(
      padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AyzrSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(Icons.add_moderator_rounded, size: 18, color: c.success),
                const SizedBox(width: 8),
                Text(l(S.activateSubscription),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.sectionTitle,
                        fontWeight: FontWeight.w800,
                        color: c.textPrimary)),
              ],
            ),
            const SizedBox(height: AyzrSpacing.lg),
            _labeledField(l(S.targetUser), l(S.userId), _userId,
                keyboardType: TextInputType.text),
            const SizedBox(height: AyzrSpacing.md),
            _label(l(S.subscriptionTier), c),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (employee?.can(Permission.subscriptionsActivatePro) ??
                    false)
                  _choice(l(S.planPro), _plan == 'pro',
                      () => setState(() => _plan = 'pro')),
                if (employee?.can(Permission.subscriptionsActivateVip) ??
                    false)
                  _choice(l(S.planVipGold), _plan == 'vip',
                      () => setState(() => _plan = 'vip')),
              ],
            ),
            const SizedBox(height: AyzrSpacing.md),
            _labeledField(l(S.durationMonths), '1 / 3 / 6 / 12', _months,
                keyboardType: TextInputType.number),
            const SizedBox(height: AyzrSpacing.md),
            _label(l(S.activationType), c),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _choice(l(S.actTypePaid), _type == 'paid',
                    () => setState(() => _type = 'paid')),
                _choice(l(S.actTypeManual), _type == 'manual',
                    () => setState(() => _type = 'manual')),
                _choice(l(S.actTypeFix), _type == 'fix',
                    () => setState(() => _type = 'fix')),
                _choice(l(S.actTypeComp), _type == 'comp',
                    () => setState(() => _type = 'comp')),
              ],
            ),
            const SizedBox(height: AyzrSpacing.md),
            if (_typeNeedsTx)
              _labeledField(
                  _type == 'paid'
                      ? l(S.linkedTxId)
                      : '${l(S.linkedTxId)} (${l(S.optional)})',
                  'TX-100234',
                  _txId),
            if (_typeNeedsTx) const SizedBox(height: AyzrSpacing.md),
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${l(S.startTime)}: ${Fmt.date(_start)}',
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption + 0.5,
                        color: c.textSecondary),
                  ),
                ),
                TextButton.icon(
                  onPressed: () async {
                    final d = await showDatePicker(
                      context: context,
                      initialDate: _start,
                      firstDate: DateTime.now()
                          .subtract(const Duration(days: 365)),
                      lastDate: DateTime.now()
                          .add(const Duration(days: 365 * 3)),
                    );
                    if (d != null) setState(() => _start = d);
                  },
                  icon: Icon(Icons.event_rounded, size: 15, color: c.cyan),
                  label: Text(l(S.apply),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 0.5,
                          color: c.cyan)),
                ),
              ],
            ),
            _labeledField(l(S.reason), l(S.requiredField), _reason),
            const SizedBox(height: AyzrSpacing.md),
            _labeledField(l(S.notesOptional), '—', _notes),
            if (_error != null) ...[
              const SizedBox(height: AyzrSpacing.md),
              Text(_error!,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      fontWeight: FontWeight.w600,
                      color: c.danger)),
            ],
            const SizedBox(height: AyzrSpacing.lg),
            Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: InkWell(
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                onTap: (_busy || !_formValid) ? null : _submit,
                child: Container(
                  height: 46,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(AyzrRadii.button),
                    gradient: _formValid
                        ? c.primaryGradient
                        : LinearGradient(colors: [
                            c.textMuted.withValues(alpha: 0.3),
                            c.textMuted.withValues(alpha: 0.3)
                          ]),
                  ),
                  child: _busy
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white))
                      : Text(l(S.confirmSummary),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontWeight: FontWeight.w800,
                              fontSize: AyzrType.bodySm,
                              color: Colors.white)),
                ),
              ),
            ),
            const SizedBox(height: AyzrSpacing.lg),
          ],
        ),
      ),
    );
  }

  Widget _label(String text, AyzrColors c) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(text,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: FontWeight.w600,
                color: c.textSecondary)),
      );

  Widget _choice(String label, bool sel, VoidCallback onTap) => GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.pill),
            color: sel
                ? context.colors.primary.withValues(alpha: 0.16)
                : context.colors.card,
            border: Border.all(
                color: sel
                    ? context.colors.primary.withValues(alpha: 0.7)
                    : context.colors.border),
          ),
          child: Text(label,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  fontWeight: sel ? FontWeight.w700 : FontWeight.w500,
                  color: sel
                      ? context.colors.cyan
                      : context.colors.textSecondary)),
        ),
      );

  Widget _labeledField(
      String label, String hint, TextEditingController ctrl,
      {TextInputType? keyboardType}) {
    final c = context.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _label(label, c),
        TextField(
          controller: ctrl,
          keyboardType: keyboardType,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.bodySm,
              color: c.textPrimary),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                color: c.textMuted),
            isDense: true,
            filled: true,
            fillColor: c.bgScreen,
            border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.border)),
            enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.border)),
            focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.primary, width: 1.4)),
          ),
        ),
      ],
    );
  }
}

/// Suspension form with three modes and a strong confirmation window that
/// shows the target user, current subscription, expiry, mode, reason and the
/// impact on user privileges.
class _SuspendSheet extends StatefulWidget {
  const _SuspendSheet();

  @override
  State<_SuspendSheet> createState() => _SuspendSheetState();
}

class _SuspendSheetState extends State<_SuspendSheet> {
  final _userId = TextEditingController();
  final _subId = TextEditingController();
  final _reason = TextEditingController();
  final _notes = TextEditingController();

  String _mode = 'suspend';
  bool _busy = false;
  String? _error;
  SubscriptionRecord? _current;
  bool _looking = false;

  @override
  void dispose() {
    _userId.dispose();
    _subId.dispose();
    _reason.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _lookup() async {
    final uid = _userId.text.trim();
    if (uid.isEmpty || _looking) return;
    setState(() => _looking = true);
    final repo = context.read<SupportRepository>();
    try {
      final paged =
          await repo.subscriptionHistory(userId: uid, status: 'active');
      if (!mounted) return;
      setState(() {
        _current = paged.items.isEmpty ? null : paged.items.first;
        if (_current != null) _subId.text = _current!.id;
        _looking = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _looking = false);
    }
  }

  Future<void> _submit() async {
    if (!V.notEmpty(_subId.text) ||
        !V.notEmpty(_reason.text) ||
        _busy) {
      return;
    }
    final l = context.t;
    final c = context.colors;
    final modeLabel = switch (_mode) {
      'cancelAtEnd' => l(S.modeCancelAtEnd),
      'fix' => l(S.modeFix),
      _ => l(S.modeSuspendNow),
    };
    final ok = await confirmAction(
      context,
      title: l(S.confirmAction),
      body: [
        '${l(S.targetUser)}: ${_userId.text.trim()}',
        '${l(S.currentExpiry)}: ${Fmt.date(_current?.expiry)}',
        '${l(S.suspendMode)}: $modeLabel',
        '${l(S.reason)}: ${_reason.text.trim()}',
        l(S.impactNotice),
        l(S.readonlyNotice),
      ].join('\n'),
      confirmLabel: l(S.confirm),
      destructive: _mode == 'suspend',
    );
    if (!ok) return;

    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = context.read<SupportRepository>();
    try {
      await repo.suspend(
        subscriptionId: _subId.text.trim(),
        mode: _mode,
        reason: _reason.text,
        notes: _notes.text,
      );
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(l(S.suspendSuccess),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: context.colors.success))));
      if (mounted) Navigator.of(context).pop();
    } on ApiException catch (e) {
      setState(() {
        _busy = false;
        _error = e.isNetwork
            ? context.t(S.networkError)
            : e.isForbidden
                ? context.t(S.forbiddenMsg)
                : context.t(S.activateFailed);
      });
    } catch (_) {
      setState(() {
        _busy = false;
        _error = context.t(S.activateFailed);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(AyzrSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(Icons.pause_circle_outline_rounded,
                    size: 18, color: c.danger),
                const SizedBox(width: 8),
                Text(l(S.suspendSubscription),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.sectionTitle,
                        fontWeight: FontWeight.w800,
                        color: c.textPrimary)),
              ],
            ),
            const SizedBox(height: AyzrSpacing.lg),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: _labeledField(
                      l(S.targetUser), l(S.userId), _userId),
                ),
                const SizedBox(width: 8),
                Material(
                  color: Colors.transparent,
                  borderRadius: BorderRadius.circular(AyzrRadii.inner),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(AyzrRadii.inner),
                    onTap: _looking ? null : _lookup,
                    child: Container(
                      height: 42,
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      decoration: BoxDecoration(
                        borderRadius:
                            BorderRadius.circular(AyzrRadii.inner),
                        color: c.surfaceSecondary,
                        border: Border.all(color: c.border),
                      ),
                      child: Center(
                        child: _looking
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(
                                    strokeWidth: 2))
                            : Text(l(S.search),
                                style: TextStyle(
                                    fontFamily: 'AYZR Sans',
                                    fontSize: AyzrType.caption + 0.5,
                                    fontWeight: FontWeight.w700,
                                    color: c.cyan)),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            if (_current != null) ...[
              const SizedBox(height: AyzrSpacing.md),
              Container(
                padding: const EdgeInsets.all(AyzrSpacing.md),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.inner),
                  color: c.surfaceSecondary,
                  border: Border.all(color: c.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        StatusChip(
                            label: _current!.plan == SubPlan.vip
                                ? l(S.planVipGold)
                                : _current!.plan == SubPlan.pro
                                    ? l(S.planPro)
                                    : l(S.planFree),
                            color: _current!.plan == SubPlan.vip
                                ? const Color(0xFFB06AFF)
                                : _current!.plan == SubPlan.pro
                                    ? c.cyan
                                    : c.textMuted),
                        const Spacer(),
                        Text(
                          '${l(S.currentExpiry)}: ${Fmt.date(_current!.expiry)}',
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption + 0.5,
                              color: c.textMuted),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    LtrText('ID: ${_current!.id}',
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textMuted)),
                  ],
                ),
              ),
              const SizedBox(height: AyzrSpacing.md),
            ],
            _labeledField('Subscription ID', 'sub-000123', _subId),
            const SizedBox(height: AyzrSpacing.md),
            _label(l(S.suspendMode), c),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                _choice(l(S.modeSuspendNow), _mode == 'suspend',
                    () => setState(() => _mode = 'suspend')),
                _choice(l(S.modeCancelAtEnd), _mode == 'cancelAtEnd',
                    () => setState(() => _mode = 'cancelAtEnd')),
                _choice(l(S.modeFix), _mode == 'fix',
                    () => setState(() => _mode = 'fix')),
              ],
            ),
            const SizedBox(height: AyzrSpacing.md),
            Container(
              padding: const EdgeInsets.all(AyzrSpacing.md),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                color: c.warningContainer,
                border:
                    Border.all(color: c.warning.withValues(alpha: 0.5)),
              ),
              child: Text(l(S.impactNotice),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      height: 1.6,
                      color: c.warning)),
            ),
            const SizedBox(height: AyzrSpacing.md),
            _labeledField(l(S.reason), l(S.requiredField), _reason),
            const SizedBox(height: AyzrSpacing.md),
            _labeledField(l(S.notesOptional), '—', _notes),
            if (_error != null) ...[
              const SizedBox(height: AyzrSpacing.md),
              Text(_error!,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      fontWeight: FontWeight.w600,
                      color: c.danger)),
            ],
            const SizedBox(height: AyzrSpacing.lg),
            Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: InkWell(
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                onTap: (_busy ||
                        !V.notEmpty(_subId.text) ||
                        !V.notEmpty(_reason.text))
                    ? null
                    : _submit,
                child: Container(
                  height: 46,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(AyzrRadii.button),
                    color: c.danger,
                  ),
                  child: _busy
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.white))
                      : Text(l(S.confirmAction),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontWeight: FontWeight.w800,
                              fontSize: AyzrType.bodySm,
                              color: Colors.white)),
                ),
              ),
            ),
            const SizedBox(height: AyzrSpacing.lg),
          ],
        ),
      ),
    );
  }

  Widget _label(String text, AyzrColors c) => Padding(
        padding: const EdgeInsets.only(bottom: 6),
        child: Text(text,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: FontWeight.w600,
                color: c.textSecondary)),
      );

  Widget _choice(String label, bool sel, VoidCallback onTap) => GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.pill),
            color: sel
                ? context.colors.danger.withValues(alpha: 0.15)
                : context.colors.card,
            border: Border.all(
                color: sel
                    ? context.colors.danger.withValues(alpha: 0.6)
                    : context.colors.border),
          ),
          child: Text(label,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  fontWeight: sel ? FontWeight.w700 : FontWeight.w500,
                  color: sel
                      ? context.colors.danger
                      : context.colors.textSecondary)),
        ),
      );

  Widget _labeledField(
      String label, String hint, TextEditingController ctrl) {
    final c = context.colors;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _label(label, c),
        TextField(
          controller: ctrl,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.bodySm,
              color: c.textPrimary),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                color: c.textMuted),
            isDense: true,
            filled: true,
            fillColor: c.bgScreen,
            border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.border)),
            enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.border)),
            focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                borderSide: BorderSide(color: c.primary, width: 1.4)),
          ),
        ),
      ],
    );
  }
}
