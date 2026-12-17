import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';
import '../financial/financial_screen.dart';
import '../subscriptions/subscription_history_screen.dart';

/// User management — fast paged search across the AYZR database within the
/// employee's scope, plus a complete user profile (account, subscription,
/// financial summary) with drill-down into detailed records.
class UsersScreen extends StatefulWidget {
  const UsersScreen({super.key});

  @override
  State<UsersScreen> createState() => _UsersScreenState();
}

class _UsersScreenState extends State<UsersScreen>
    with AutomaticKeepAliveClientMixin {
  final _search = TextEditingController();

  String _tier = 'all';
  String _status = 'all';
  int _page = 1;
  int _totalPages = 1;
  List<UserSummary> _items = [];
  bool _loading = true;
  bool _failed = false;
  String? _q;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _load();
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
      final paged = await repo.searchUsers(
        q: _q ?? '',
        page: _page,
        tier: _tier,
        status: _status,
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

  Future<void> _nextPage() async {
    if (_page >= _totalPages || _loading) return;
    _page++;
    await _load(reset: false);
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
    super.build(context);
    final c = context.colors;
    final l = context.t;

    return SafeArea(
      bottom: false,
      child: Column(
        children: [
          StaffHeader(
            title: l(S.usersTitle),
            trailing: IconButton(
              onPressed: _openFilters,
              icon: Stack(
                clipBehavior: Clip.none,
                children: [
                  Icon(Icons.tune_rounded, size: 20, color: c.textSecondary),
                  if (_tier != 'all' || _status != 'all')
                    Positioned(
                      top: -2,
                      right: -2,
                      child: Container(
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                            shape: BoxShape.circle, color: c.cyan),
                      ),
                    ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
                AyzrSpacing.edge, AyzrSpacing.md, AyzrSpacing.edge, 0),
            child: TextField(
              controller: _search,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: c.textPrimary),
              decoration: InputDecoration(
                hintText: l(S.searchHintUser),
                hintStyle: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted),
                prefixIcon:
                    Icon(Icons.search_rounded, size: 18, color: c.textMuted),
                suffixIcon: _q != null && _q!.isNotEmpty
                    ? IconButton(
                        icon: Icon(Icons.close_rounded,
                            size: 16, color: c.textMuted),
                        onPressed: () {
                          _search.clear();
                          _q = null;
                          _load();
                        })
                    : null,
                isDense: true,
                filled: true,
                fillColor: c.card,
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
              onSubmitted: (v) {
                _q = v.trim();
                _load();
              },
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          Expanded(
            child: _loading && _items.isEmpty
                ? const LoadingBlock(height: 200)
                : _failed && _items.isEmpty
                    ? ErrorRetry(
                        message: context.t(S.networkError), onRetry: _load)
                    : _items.isEmpty
                        ? EmptyState(
                            icon: Icons.person_search_rounded,
                            text: l(S.noResults))
                        : NotificationListener<ScrollNotification>(
                            onNotification: (n) {
                              if (n.metrics.pixels >=
                                  n.metrics.maxScrollExtent - 200) {
                                _nextPage();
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
                              itemBuilder: (context, i) =>
                                  _userRow(_items[i], c),
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _filterSheet(BuildContext ctx) {
    final c = ctx.colors;
    final l = ctx.t;
    final tiers = [
      ('all', l(S.all)),
      ('free', l(S.planFree)),
      ('pro', l(S.planPro)),
      ('vip', l(S.planVipGold)),
    ];
    final statuses = [
      ('all', l(S.all)),
      ('active', l(S.active)),
      ('suspended', l(S.suspended)),
      ('expired', l(S.expired)),
      ('expiring', l(S.expiringSoon)),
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
            Text(l(S.tierFilter),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final t in tiers)
                  _chip(ctx, t.$2, _tier == t.$1,
                      () => setState(() => _tier = t.$1)),
              ],
            ),
            const SizedBox(height: AyzrSpacing.md),
            Text(l(S.statusFilter),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted)),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final s in statuses)
                  _chip(ctx, s.$2, _status == s.$1,
                      () => setState(() => _status = s.$1)),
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

  Widget _chip(BuildContext ctx, String label, bool sel, VoidCallback onTap) {
    final c = ctx.colors;
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 7),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.pill),
          color: sel ? c.primary.withValues(alpha: 0.16) : c.card,
          border: Border.all(
              color:
                  sel ? c.primary.withValues(alpha: 0.7) : c.border),
        ),
        child: Text(label,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption + 0.5,
                fontWeight: sel ? FontWeight.w700 : FontWeight.w500,
                color: sel ? c.cyan : c.textSecondary)),
      ),
    );
  }

  Widget _userRow(UserSummary u, AyzrColors c) {
    final l = context.t;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
        onTap: () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(
              builder: (_) => UserDetailsScreen(userId: u.id)),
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
                  Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _tierColor(u.tier, c).withValues(alpha: 0.14),
                      border: Border.all(
                          color: _tierColor(u.tier, c).withValues(alpha: 0.6)),
                    ),
                    child: Icon(Icons.person_rounded,
                        size: 16, color: _tierColor(u.tier, c)),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(u.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                fontWeight: FontWeight.w700,
                                color: c.textPrimary)),
                        Text(u.email ?? u.publicId ?? u.id,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.caption,
                                color: c.textMuted)),
                      ],
                    ),
                  ),
                  StatusChip(
                      label: _stateLabel(u.state, l),
                      color: _stateColor(u.state, c)),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  StatusChip(
                      label: _tierLabel(u.tier, l),
                      color: _tierColor(u.tier, c)),
                  const SizedBox(width: 8),
                  Icon(Icons.event_outlined, size: 12, color: c.textMuted),
                  const SizedBox(width: 4),
                  Text(Fmt.date(u.expiry),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption - 0.5,
                          color: c.textMuted)),
                  const Spacer(),
                  if (u.hasOpenTickets)
                    Icon(Icons.mark_email_unread_rounded,
                        size: 14, color: c.warning),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _tierLabel(UserTier t, String Function(S) l) {
    switch (t) {
      case UserTier.pro:
        return l(S.planPro);
      case UserTier.vipGold:
        return l(S.planVipGold);
      default:
        return l(S.planFree);
    }
  }

  Color _tierColor(UserTier t, AyzrColors c) {
    switch (t) {
      case UserTier.pro:
        return c.cyan;
      case UserTier.vipGold:
        return const Color(0xFFB06AFF);
      default:
        return c.textMuted;
    }
  }

  String _stateLabel(AccountState s, String Function(S) l) {
    switch (s) {
      case AccountState.active:
        return l(S.active);
      case AccountState.suspended:
        return l(S.suspended);
      case AccountState.banned:
        return l(S.banned);
    }
  }

  Color _stateColor(AccountState s, AyzrColors c) {
    switch (s) {
      case AccountState.active:
        return c.success;
      case AccountState.suspended:
        return c.warning;
      case AccountState.banned:
        return c.danger;
    }
  }
}

/// Complete user profile: account data, current subscription (with change
/// log), financial summary — with drill-downs guarded by permissions.
class UserDetailsScreen extends StatefulWidget {
  const UserDetailsScreen({super.key, required this.userId});

  final String userId;

  @override
  State<UserDetailsScreen> createState() => _UserDetailsScreenState();
}

class _UserDetailsScreenState extends State<UserDetailsScreen> {
  UserDetails? _details;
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
      final d = await repo.userDetails(widget.userId);
      if (!mounted) return;
      setState(() {
        _details = d;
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
    final d = _details;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.userAccount),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle,
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
      ),
      body: _loading
          ? const LoadingBlock()
          : _failed
              ? ErrorRetry(message: l(S.networkError), onRetry: _load)
              : d == null
                  ? EmptyState(
                      icon: Icons.person_off_rounded,
                      text: l(S.userNotFound))
                  : ListView(
                      padding: const EdgeInsets.fromLTRB(AyzrSpacing.edge, 0,
                          AyzrSpacing.edge, AyzrSpacing.xxxl),
                      children: [
                        _accountCard(d, c, l),
                        const SizedBox(height: AyzrSpacing.md),
                        _subscriptionCard(d, c, l),
                        const SizedBox(height: AyzrSpacing.md),
                        _financialCard(d, c, l),
                      ],
                    ),
    );
  }

  Widget _accountCard(UserDetails d, AyzrColors c, String Function(S) l) {
    final u = d.summary;
    return SectionCard(
      title: l(S.accountData),
      icon: Icons.person_outline_rounded,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _kv(l(S.name), u.name, c),
          _kv(l(S.userId), u.id, c, ltr: true),
          _kv(l(S.email), u.email ?? l(S.hidden), c, ltr: true),
          _kv(l(S.publicId), u.publicId ?? l(S.hidden), c, ltr: true),
          _kv(l(S.registeredAt), Fmt.date(u.registeredAt), c, ltr: true),
          _kv(l(S.lastActivity), Fmt.dateTime(d.lastActivity), c, ltr: true),
          Row(
            children: [
              Text(l(S.accountStatus),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      color: c.textMuted)),
              const Spacer(),
              StatusChip(
                  label: _stateLabelOf(u.state, l),
                  color: _stateColorOf(u.state, c)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _subscriptionCard(UserDetails d, AyzrColors c, String Function(S) l) {
    final s = d.subscription;
    return SectionCard(
      title: l(S.currentSubscription),
      icon: Icons.workspace_premium_outlined,
      trailing: IconButton(
        onPressed: () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(
              builder: (_) =>
                  SubscriptionHistoryScreen(presetUserId: d.summary.id)),
        ),
        icon: Icon(Icons.chevron_left_rounded, size: 20, color: c.cyan),
        tooltip: l(S.viewSubscriptionHistory),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              StatusChip(
                  label: _tierLabelOf(s!.tier, l),
                  color: _tierColorOf(s!.tier, c)),
              const SizedBox(width: 8),
              Text(s!.state.name,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      color: c.textMuted)),
              if (s.expiry != null) ...[
                const Spacer(),
                Text(
                  '${l(S.expiryDate)}: ${Fmt.date(s.expiry)}',
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption + 0.5,
                      color: c.textMuted),
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
          _kv(l(S.activationMethod), s.activationMethod ?? l(S.none), c),
          _kv(l(S.operator), s.activatedBy ?? l(S.none), c),
          if (s.changes.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(l(S.changesLog),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    fontWeight: FontWeight.w700,
                    color: c.textSecondary)),
            for (final ch in s.changes.take(5))
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.history_rounded, size: 12, color: c.textMuted),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        '${ch.text}${ch.operatorName != null ? ' · ${ch.operatorName}' : ''} · ${Fmt.date(ch.at)}',
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textMuted),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _financialCard(UserDetails d, AyzrColors c, String Function(S) l) {
    final f = d.financial;
    return SectionCard(
      title: l(S.financialSummary),
      icon: Icons.account_balance_wallet_outlined,
      trailing: IconButton(
        onPressed: () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(
              builder: (_) =>
                  FinancialScreen(presetUserId: d.summary.id)),
        ),
        icon: Icon(Icons.chevron_left_rounded, size: 20, color: c.cyan),
        tooltip: l(S.viewTransactions),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              _miniStat(l(S.rechargesCount), Fmt.count(f.rechargesCount),
                  ctx: c),
              _miniStat(l(S.paymentsCount), Fmt.count(f.paymentsCount),
                  ctx: c),
              _miniStat(l(S.paymentsSuccess), Fmt.count(f.paymentsSuccess),
                  accent: c.success, ctx: c),
              _miniStat(l(S.paymentsPending), Fmt.count(f.paymentsPending),
                  accent: c.warning, ctx: c),
              _miniStat(l(S.paymentsFailed), Fmt.count(f.paymentsFailed),
                  accent: c.danger, ctx: c),
            ],
          ),
          const SizedBox(height: 10),
          for (final ct in f.byCurrency)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(
                children: [
                  Text(ct.currency,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 0.5,
                          fontWeight: FontWeight.w700,
                          color: c.textPrimary)),
                  const Spacer(),
                  LtrText(Fmt.amount(ct.rechargeTotal, ct.currency),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption + 1,
                          fontWeight: FontWeight.w800,
                          color: c.success)),
                ],
              ),
            ),
          if (f.lastTransaction != null) ...[
            const SizedBox(height: 8),
            _kv(l(S.lastTransaction), f.lastTransaction!.id, c, ltr: true),
          ],
        ],
      ),
    );
  }

  Widget _miniStat(String label, String value,
      {AyzrColors? ctx, Color? accent}) {
    final c = ctx ?? context.colors;
    return Expanded(
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 2),
        padding: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
          color: c.surfaceSecondary,
          border: Border.all(color: c.border),
        ),
        child: Column(
          children: [
            Text(value,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    fontWeight: FontWeight.w800,
                    color: accent ?? c.textPrimary)),
            const SizedBox(height: 2),
            Text(label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption - 1,
                    color: c.textMuted)),
          ],
        ),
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
              width: 110,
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

  String _tierLabelOf(UserTier t, String Function(S) l) {
    switch (t) {
      case UserTier.pro:
        return l(S.planPro);
      case UserTier.vipGold:
        return l(S.planVipGold);
      default:
        return l(S.planFree);
    }
  }

  Color _tierColorOf(UserTier t, AyzrColors c) {
    switch (t) {
      case UserTier.pro:
        return c.cyan;
      case UserTier.vipGold:
        return const Color(0xFFB06AFF);
      default:
        return c.textMuted;
    }
  }

  String _stateLabelOf(AccountState s, String Function(S) l) {
    switch (s) {
      case AccountState.active:
        return l(S.active);
      case AccountState.suspended:
        return l(S.suspended);
      case AccountState.banned:
        return l(S.banned);
    }
  }

  Color _stateColorOf(AccountState s, AyzrColors c) {
    switch (s) {
      case AccountState.active:
        return c.success;
      case AccountState.suspended:
        return c.warning;
      case AccountState.banned:
        return c.danger;
    }
  }
}
