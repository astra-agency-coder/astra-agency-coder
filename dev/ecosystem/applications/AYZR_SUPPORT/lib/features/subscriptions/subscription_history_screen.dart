import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';

/// Subscription history — all subscriptions with search/filters by user,
/// plan, state, date range and operator.
class SubscriptionHistoryScreen extends StatefulWidget {
  const SubscriptionHistoryScreen({super.key, this.presetUserId});

  final String? presetUserId;

  @override
  State<SubscriptionHistoryScreen> createState() =>
      _SubscriptionHistoryScreenState();
}

class _SubscriptionHistoryScreenState
    extends State<SubscriptionHistoryScreen> {
  final _search = TextEditingController();

  String _plan = 'all';
  String _status = 'all';
  String? _userId;
  int _page = 1;
  int _totalPages = 1;
  List<SubscriptionRecord> _items = [];
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _userId = widget.presetUserId;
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
      final paged = await repo.subscriptionHistory(
        userId: _userId,
        q: _search.text.trim(),
        plan: _plan,
        status: _status,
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

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;

    final plans = [
      ('all', l(S.all)),
      ('pro', l(S.planPro)),
      ('vip', l(S.planVipGold)),
      ('free', l(S.planFree)),
    ];
    final statuses = [
      ('all', l(S.all)),
      ('active', l(S.subsActive)),
      ('expired', l(S.subsExpired)),
      ('suspended', l(S.subsSuspended)),
      ('cancelled', l(S.subsCancelled)),
    ];

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.subscriptionHistory),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle,
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
                AyzrSpacing.edge, 0, AyzrSpacing.edge, 0),
            child: Column(
              children: [
                TextField(
                  controller: _search,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      color: c.textPrimary),
                  decoration: InputDecoration(
                    hintText: l(S.searchByUser),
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
                        borderSide:
                            BorderSide(color: c.primary, width: 1.4)),
                  ),
                  onSubmitted: (_) => _load(),
                ),
                const SizedBox(height: AyzrSpacing.sm),
                SizedBox(
                  height: 34,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: plans.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(width: AyzrSpacing.sm),
                    itemBuilder: (context, i) {
                      final sel = _plan == plans[i].$1;
                      return GestureDetector(
                        onTap: () {
                          setState(() => _plan = plans[i].$1);
                          _load();
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            borderRadius:
                                BorderRadius.circular(AyzrRadii.pill),
                            color: sel
                                ? c.primary.withValues(alpha: 0.16)
                                : c.card,
                            border: Border.all(
                                color: sel
                                    ? c.primary.withValues(alpha: 0.7)
                                    : c.border),
                          ),
                          child: Text(plans[i].$2,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.caption + 0.5,
                                  fontWeight: sel
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  color: sel ? c.cyan : c.textSecondary)),
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: AyzrSpacing.sm),
                SizedBox(
                  height: 34,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: statuses.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(width: AyzrSpacing.sm),
                    itemBuilder: (context, i) {
                      final sel = _status == statuses[i].$1;
                      return GestureDetector(
                        onTap: () {
                          setState(() => _status = statuses[i].$1);
                          _load();
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            borderRadius:
                                BorderRadius.circular(AyzrRadii.pill),
                            color: sel
                                ? c.primary.withValues(alpha: 0.16)
                                : c.card,
                            border: Border.all(
                                color: sel
                                    ? c.primary.withValues(alpha: 0.7)
                                    : c.border),
                          ),
                          child: Text(statuses[i].$2,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.caption + 0.5,
                                  fontWeight: sel
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  color: sel ? c.cyan : c.textSecondary)),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          Expanded(
            child: _loading && _items.isEmpty
                ? const LoadingBlock(height: 200)
                : _failed && _items.isEmpty
                    ? ErrorRetry(
                        message: l(S.networkError), onRetry: _load)
                    : _items.isEmpty
                        ? EmptyState(
                            icon: Icons.workspace_premium_outlined,
                            text: l(S.noSubs))
                        : ListView.separated(
                            padding: const EdgeInsets.fromLTRB(
                                AyzrSpacing.edge, 0, AyzrSpacing.edge,
                                AyzrSpacing.xxxl),
                            itemCount: _items.length,
                            separatorBuilder: (_, __) =>
                                const SizedBox(height: AyzrSpacing.sm),
                            itemBuilder: (context, i) => _row(_items[i], c),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _row(SubscriptionRecord s, AyzrColors c) {
    final l = context.t;
    final stateColor = switch (s.state) {
      SubStateStaff.active => c.success,
      SubStateStaff.expired => c.textMuted,
      SubStateStaff.suspended => c.danger,
      SubStateStaff.cancelled => c.warning,
    };
    final stateLabel = switch (s.state) {
      SubStateStaff.active => l(S.subsActive),
      SubStateStaff.expired => l(S.subsExpired),
      SubStateStaff.suspended => l(S.subsSuspended),
      SubStateStaff.cancelled => l(S.subsCancelled),
    };
    final planColor = switch (s.plan) {
      // wildcard آمن (قيم الخادم موسعة)
      SubPlan.vip => const Color(0xFFB06AFF),
      SubPlan.pro => c.cyan,
      SubPlan.free => c.textMuted,
    };
    final planLabel = switch (s.plan) {
      // wildcard آمن (قيم الخادم موسعة)
      SubPlan.vip => l(S.planVipGold),
      SubPlan.pro => l(S.planPro),
      SubPlan.free => l(S.planFree),
    };

    return Container(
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
              Expanded(
                child: Text(s.userName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        fontWeight: FontWeight.w700,
                        color: c.textPrimary)),
              ),
              StatusChip(label: stateLabel, color: stateColor),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              StatusChip(label: planLabel, color: planColor),
              const SizedBox(width: 8),
              if (s.manuallyActivated)
                StatusChip(label: l(S.subsManual), color: c.warning),
              const Spacer(),
              Text(
                '${Fmt.date(s.start)} → ${Fmt.date(s.expiry)}',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    color: c.textMuted),
              ),
            ],
          ),
          if (s.activatedBy != null) ...[
            const SizedBox(height: 6),
            Text('${l(S.operator)}: ${s.activatedBy}',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption - 0.5,
                    color: c.textMuted)),
          ],
        ],
      ),
    );
  }
}
