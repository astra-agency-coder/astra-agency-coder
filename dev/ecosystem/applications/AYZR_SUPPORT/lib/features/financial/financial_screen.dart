import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';

/// Financial Records — read-only transaction registry for authorized staff:
/// recharges + payments across ALL users, with full filters, per-currency
/// summaries and a detailed timeline per transaction. No mutation actions
/// exist here by design (server enforces read-only for support staff).
class FinancialScreen extends StatefulWidget {
  const FinancialScreen({super.key, this.presetUserId});

  final String? presetUserId;

  @override
  State<FinancialScreen> createState() => _FinancialScreenState();
}

class _FinancialScreenState extends State<FinancialScreen> {
  final _search = TextEditingController();

  String _type = 'all';
  String _status = 'all';
  String _currency = 'all';
  String? _userId;
  int _page = 1;
  int _totalPages = 1;
  List<TransactionRecord> _items = [];
  List<CurrencyTotal> _summary = [];
  bool _loading = true;
  bool _failed = false;
  bool _showSummary = false;

  @override
  void initState() {
    super.initState();
    _userId = widget.presetUserId;
    _load();
    _loadSummary();
  }

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<void> _load({bool reset = true}) async {
    if (reset) _page = 1;
    setState(() {
      _loading = true;
      _failed = false;
    });
    final repo = context.read<SupportRepository>();
    try {
      final paged = await repo.transactions(
        userId: _userId,
        q: _search.text.trim(),
        type: _type,
        status: _status,
        currency: _currency,
        page: _page,
      );
      if (!mounted) return;
      setState(() {
        _items = reset ? paged.items : [..._items, ...paged.items];
        _totalPages = paged.totalPages;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  Future<void> _loadSummary() async {
    final repo = context.read<SupportRepository>();
    try {
      final s = await repo.financialSummary();
      if (!mounted) return;
      setState(() => _summary = s);
    } catch (_) {
      // Summary stays empty on failure — list remains usable.
    }
  }

  void _openFilters() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: context.colors.card,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => _filterSheet(ctx),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;

    final typeFilters = [
      ('all', l(S.all)),
      ('recharge', l(S.recharge)),
      ('payment', l(S.payment)),
    ];
    final statusFilters = [
      ('all', l(S.all)),
      ('pending', l(S.pending)),
      ('confirming', l(S.confirming)),
      ('completed', l(S.completed)),
      ('failed', l(S.failed)),
      ('expired', l(S.expiredSt)),
      ('cancelled', l(S.cancelledSt)),
    ];

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.financialTitle),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle,
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
        actions: [
          IconButton(
            onPressed: () =>
                setState(() => _showSummary = !_showSummary),
            icon: Icon(Icons.donut_small_rounded,
                size: 20, color: _showSummary ? c.cyan : c.textSecondary),
            tooltip: l(S.financialSummaryTitle),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
                AyzrSpacing.edge, 0, AyzrSpacing.edge, 0),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _search,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            color: c.textPrimary),
                        decoration: InputDecoration(
                          hintText: l(S.searchByTxid),
                          hintStyle: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption + 0.5,
                              color: c.textMuted),
                          prefixIcon: Icon(Icons.search_rounded,
                              size: 18, color: c.textMuted),
                          isDense: true,
                          filled: true,
                          fillColor: c.card,
                          border: OutlineInputBorder(
                              borderRadius:
                                  BorderRadius.circular(AyzrRadii.inner),
                              borderSide: BorderSide(color: c.border)),
                          enabledBorder: OutlineInputBorder(
                              borderRadius:
                                  BorderRadius.circular(AyzrRadii.inner),
                              borderSide: BorderSide(color: c.border)),
                          focusedBorder: OutlineInputBorder(
                              borderRadius:
                                  BorderRadius.circular(AyzrRadii.inner),
                              borderSide: BorderSide(
                                  color: c.primary, width: 1.4)),
                        ),
                        onSubmitted: (_) => _load(),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Material(
                      color: Colors.transparent,
                      borderRadius:
                          BorderRadius.circular(AyzrRadii.inner),
                      child: InkWell(
                        borderRadius:
                            BorderRadius.circular(AyzrRadii.inner),
                        onTap: _openFilters,
                        child: Container(
                          width: 42,
                          height: 42,
                          decoration: BoxDecoration(
                            borderRadius:
                                BorderRadius.circular(AyzrRadii.inner),
                            color: c.card,
                            border: Border.all(color: c.border),
                          ),
                          child: Icon(Icons.tune_rounded,
                              size: 18, color: c.textSecondary),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AyzrSpacing.sm),
                if (_showSummary) _summaryStrip(c, l),
                SizedBox(
                  height: 34,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: typeFilters.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(width: AyzrSpacing.sm),
                    itemBuilder: (context, i) {
                      final sel = _type == typeFilters[i].$1;
                      return GestureDetector(
                        onTap: () {
                          setState(() => _type = typeFilters[i].$1);
                          _load();
                        },
                        child: _pill(c, typeFilters[i].$2, sel),
                      );
                    },
                  ),
                ),
                const SizedBox(height: AyzrSpacing.sm),
                SizedBox(
                  height: 34,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: statusFilters.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(width: AyzrSpacing.sm),
                    itemBuilder: (context, i) {
                      final sel = _status == statusFilters[i].$1;
                      return GestureDetector(
                        onTap: () {
                          setState(() => _status = statusFilters[i].$1);
                          _load();
                        },
                        child: _pill(c, statusFilters[i].$2, sel),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AyzrSpacing.sm),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AyzrSpacing.edge),
            child: Row(
              children: [
                Icon(Icons.lock_outline_rounded, size: 12, color: c.warning),
                const SizedBox(width: 5),
                Expanded(
                  child: Text(l(S.readonlyNotice),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption - 0.5,
                          color: c.textMuted)),
                ),
              ],
            ),
          ),
          const SizedBox(height: AyzrSpacing.sm),
          Expanded(
            child: _loading && _items.isEmpty
                ? const LoadingBlock(height: 200)
                : _failed && _items.isEmpty
                    ? ErrorRetry(
                        message: l(S.networkError), onRetry: _load)
                    : _items.isEmpty
                        ? EmptyState(
                            icon: Icons.receipt_long_rounded,
                            text: l(S.txNotFound))
                        : NotificationListener<ScrollNotification>(
                            onNotification: (n) {
                              if (n.metrics.pixels >=
                                  n.metrics.maxScrollExtent - 200) {
                                if (_page < _totalPages) {
                                  _page++;
                                  _load(reset: false);
                                }
                              }
                              return false;
                            },
                            child: ListView.separated(
                              padding: const EdgeInsets.fromLTRB(
                                  AyzrSpacing.edge, 0, AyzrSpacing.edge,
                                  AyzrSpacing.xxxl),
                              itemCount: _items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: AyzrSpacing.sm),
                              itemBuilder: (context, i) => _txRow(
                                  _items[i], c),
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _pill(AyzrColors c, String label, bool sel) => Container(
        padding:
            const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.pill),
          color: sel
              ? c.primary.withValues(alpha: 0.16)
              : c.card,
          border: Border.all(
              color: sel
                  ? c.primary.withValues(alpha: 0.7)
                  : c.border),
        ),
        child: Text(label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: sel ? FontWeight.w700 : FontWeight.w500,
                color: sel ? c.cyan : c.textSecondary)),
      );

  Widget _summaryStrip(AyzrColors c, String Function(S) l) {
    if (_summary.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(bottom: AyzrSpacing.sm),
        child: Text(l(S.currenciesSeparated),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                color: c.textMuted)),
      );
    }
    return Container(
      margin: const EdgeInsets.only(bottom: AyzrSpacing.sm),
      padding: const EdgeInsets.all(AyzrSpacing.md),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l(S.byCurrency),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  fontWeight: FontWeight.w700,
                  color: c.textSecondary)),
          const SizedBox(height: 6),
          for (final ct in _summary)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 2),
              child: Row(
                children: [
                  Text(ct.currency,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 0.5,
                          fontWeight: FontWeight.w800,
                          color: c.textPrimary)),
                  const Spacer(),
                  LtrText(Fmt.amount(ct.rechargeTotal, ct.currency),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 1,
                          fontWeight: FontWeight.w800,
                          color: c.success)),
                  const SizedBox(width: 10),
                  Text('× ${Fmt.count(ct.rechargeCount)}',
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption,
                          color: c.textMuted)),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _txRow(TransactionRecord t, AyzrColors c) {
    final l = context.t;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
        onTap: () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(
              builder: (_) => TransactionDetailScreen(txId: t.id)),
        ),
        child: Container(
          padding: const EdgeInsets.all(AyzrSpacing.md),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
            color: c.card,
            border: Border.all(color: c.border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  _typeIcon(t.type, c),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(t.userName ?? t.userId ?? '—',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            fontWeight: FontWeight.w700,
                            color: c.textPrimary)),
                  ),
                  LtrText(
                      '${Fmt.amount(t.amount, t.currency)} ${t.currency}',
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.bodySm,
                          fontWeight: FontWeight.w800,
                          color: _statusColor(t.status, c))),
                ],
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  StatusChip(
                      label: _statusLabel(t.status, l),
                      color: _statusColor(t.status, c)),
                  const SizedBox(width: 6),
                  StatusChip(
                      label: t.verification == ConfirmState.verified
                          ? l(S.verified)
                          : l(S.unverified),
                      color: t.verification == ConfirmState.verified
                          ? c.success
                          : c.warning),
                  const Spacer(),
                  if (t.network != null)
                    Text(t.network!,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption - 0.5,
                            color: c.textMuted)),
                  if (t.txid != null && t.txid!.isNotEmpty) ...[
                    const SizedBox(width: 8),
                    LtrText(Fmt.txShort(t.txid!),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption - 0.5,
                            color: c.textMuted)),
                  ],
                ],
              ),
              const SizedBox(height: 4),
              Text(Fmt.dateTime(t.createdAt),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption - 0.5,
                      color: c.textMuted)),
            ],
          ),
        ),
      ),
    );
  }

  Widget _typeIcon(TxType t, AyzrColors c) {
    switch (t) {
      case TxType.recharge:
        return _ic(Icons.account_balance_wallet_rounded, c.success);
      case TxType.payment:
        return _ic(Icons.workspace_premium_rounded, c.primary);
      default:
        return _ic(Icons.swap_horiz_rounded, c.textMuted);
    }
  }

  Widget _ic(IconData i, Color color) => Container(
        width: 30,
        height: 30,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: color.withValues(alpha: 0.13),
          border: Border.all(color: color.withValues(alpha: 0.5)),
        ),
        child: Icon(i, size: 14, color: color),
      );

  Color _statusColor(TxStatus s, AyzrColors c) {
    switch (s) {
      case TxStatus.pending:
        return c.warning;
      case TxStatus.confirming:
        return c.cyan;
      case TxStatus.completed:
        return c.success;
      case TxStatus.failed:
        return c.danger;
      case TxStatus.expired:
        return c.textMuted;
      case TxStatus.cancelled:
        return c.neutral;
    }
  }

  String _statusLabel(TxStatus s, String Function(S) l) {
    switch (s) {
      case TxStatus.pending:
        return l(S.pending);
      case TxStatus.confirming:
        return l(S.confirming);
      case TxStatus.completed:
        return l(S.completed);
      case TxStatus.failed:
        return l(S.failed);
      case TxStatus.expired:
        return l(S.expiredSt);
      case TxStatus.cancelled:
        return l(S.cancelledSt);
    }
  }

  Widget _filterSheet(BuildContext ctx) {
    final c = ctx.colors;
    final l = ctx.t;
    final currencies = [
      'all',
      ..._summary.map((e) => e.currency),
      'USDT',
      'BTC',
      'ETH',
    ];
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(AyzrSpacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l(S.filters),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.sectionTitle,
                    fontWeight: FontWeight.w800,
                    color: c.textPrimary)),
            const SizedBox(height: AyzrSpacing.md),
            Text(l(S.currency),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final cur in currencies.toSet())
                  GestureDetector(
                    onTap: () => setState(() => _currency = cur),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        borderRadius:
                            BorderRadius.circular(AyzrRadii.pill),
                        color: _currency == cur
                            ? c.primary.withValues(alpha: 0.16)
                            : c.bgScreen,
                        border: Border.all(
                            color: _currency == cur
                                ? c.primary.withValues(alpha: 0.7)
                                : c.border),
                      ),
                      child: LtrText(cur,
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption + 0.5,
                              fontWeight: FontWeight.w700,
                              color: _currency == cur
                                  ? c.cyan
                                  : c.textSecondary)),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: AyzrSpacing.lg),
            Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: InkWell(
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                onTap: () {
                  Navigator.pop(ctx);
                  _load();
                },
                child: Container(
                  height: 44,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(AyzrRadii.button),
                    gradient: c.primaryGradient,
                  ),
                  child: Text(l(S.apply),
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
      ),
    );
  }
}

/// Full transaction detail: owner, amount, state, dates, verification,
/// linked subscription and the update timeline (read-only).
class TransactionDetailScreen extends StatefulWidget {
  const TransactionDetailScreen({super.key, required this.txId});

  final String txId;

  @override
  State<TransactionDetailScreen> createState() =>
      _TransactionDetailScreenState();
}

class _TransactionDetailScreenState extends State<TransactionDetailScreen> {
  TransactionRecord? _tx;
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    final repo = context.read<SupportRepository>();
    try {
      final tx = await repo.transaction(widget.txId);
      if (!mounted) return;
      setState(() {
        _tx = tx;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;
    final t = _tx;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.transaction),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle,
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
      ),
      body: _loading
          ? const LoadingBlock()
          : _failed || t == null
              ? ErrorRetry(
                  message: l(S.txNotFound), onRetry: _load)
              : ListView(
                  padding: const EdgeInsets.fromLTRB(AyzrSpacing.edge, 0,
                      AyzrSpacing.edge, AyzrSpacing.xxxl),
                  children: [
                    SectionCard(
                      title: l(S.details),
                      icon: Icons.receipt_long_rounded,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          _kv(l(S.owner),
                              '${t.userName ?? '—'} (${t.userId ?? '—'})', c),
                          _kv(l(S.type),
                              t.type == TxType.recharge
                                  ? l(S.recharge)
                                  : t.type == TxType.payment
                                      ? l(S.payment)
                                      : '—',
                              c),
                          _kv(l(S.amount),
                              '${Fmt.amount(t.amount, t.currency)} ${t.currency}',
                              c,
                              ltr: true),
                          if (t.network != null)
                            _kv(l(S.network), t.network!, c),
                          if (t.walletAddress != null)
                            _kv(l(S.walletAddress), t.walletAddress!, c,
                                ltr: true),
                          if (t.txid != null && t.txid!.isNotEmpty)
                            _kv(l(S.txid), t.txid!, c, ltr: true),
                          _kv(l(S.createdAt), Fmt.dateTime(t.createdAt), c,
                              ltr: true),
                          _kv(l(S.confirmedAt), Fmt.dateTime(t.confirmedAt), c,
                              ltr: true),
                          Row(
                            children: [
                              Text(l(S.status),
                                  style: TextStyle(
                                      fontFamily: 'AYZR Sans',
                                      fontSize: AyzrType.caption + 0.5,
                                      color: c.textMuted)),
                              const Spacer(),
                              StatusChip(
                                  label: _statusLabelOf(t.status, l),
                                  color: _statusColorOf(t.status, c)),
                              const SizedBox(width: 6),
                              StatusChip(
                                  label: t.verification == ConfirmState.verified
                                      ? l(S.verified)
                                      : l(S.unverified),
                                  color: t.verification == ConfirmState.verified
                                      ? c.success
                                      : c.warning),
                            ],
                          ),
                          if (t.subscriptionId != null) ...[
                            const SizedBox(height: 6),
                            _kv(l(S.linkedSubscription), t.subscriptionId!, c,
                                ltr: true),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: AyzrSpacing.md),
                    SectionCard(
                      title: l(S.txTimeline),
                      icon: Icons.timeline_rounded,
                      child: t.timeline.isEmpty
                          ? EmptyState(
                              icon: Icons.timeline_rounded,
                              text: l(S.none))
                          : Column(
                              children: [
                                for (final e in t.timeline)
                                  Padding(
                                    padding:
                                        const EdgeInsets.symmetric(vertical: 5),
                                    child: Row(
                                      children: [
                                        Icon(Icons.fiber_manual_record,
                                            size: 8, color: c.cyan),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(e.text,
                                              style: TextStyle(
                                                  fontFamily: 'AYZR Sans',
                                                  fontSize:
                                                      AyzrType.caption + 0.5,
                                                  color: c.textPrimary)),
                                        ),
                                        Text(Fmt.dateTime(e.at),
                                            style: TextStyle(
                                                fontFamily: 'AYZR Sans',
                                                fontSize:
                                                    AyzrType.caption - 0.5,
                                                color: c.textMuted)),
                                      ],
                                    ),
                                  ),
                              ],
                            ),
                    ),
                  ],
                ),
    );
  }

  Widget _kv(String k, String v, AyzrColors c, {bool ltr = false}) =>
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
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
              child: ltr
                  ? LtrText(v,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 1,
                          fontWeight: FontWeight.w600,
                          color: c.textPrimary))
                  : Text(v,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 1,
                          fontWeight: FontWeight.w600,
                          color: c.textPrimary)),
            ),
          ],
        ),
      );

  Color _statusColorOf(TxStatus s, AyzrColors c) {
    switch (s) {
      case TxStatus.pending:
        return c.warning;
      case TxStatus.confirming:
        return c.cyan;
      case TxStatus.completed:
        return c.success;
      case TxStatus.failed:
        return c.danger;
      case TxStatus.expired:
        return c.textMuted;
      case TxStatus.cancelled:
        return c.neutral;
    }
  }

  String _statusLabelOf(TxStatus s, String Function(S) l) {
    switch (s) {
      case TxStatus.pending:
        return l(S.pending);
      case TxStatus.confirming:
        return l(S.confirming);
      case TxStatus.completed:
        return l(S.completed);
      case TxStatus.failed:
        return l(S.failed);
      case TxStatus.expired:
        return l(S.expiredSt);
      case TxStatus.cancelled:
        return l(S.cancelledSt);
    }
  }
}
