import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../app.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/permissions/permissions.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';

/// Support dashboard — live server statistics + the latest staff activity.
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen>
    with AutomaticKeepAliveClientMixin {
  DashboardStats? _stats;
  List<ActivityEvent> _activity = [];
  bool _loading = true;
  bool _failed = false;
  String? _failMsg;

  @override
  bool get wantKeepAlive => true;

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
      final stats = await repo.dashboard();
      final activity = await repo.activity();
      if (!mounted) return;
      setState(() {
        _stats = stats;
        _activity = activity;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _failMsg = context.t(S.networkError);
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final c = context.colors;
    final l = context.t;
    final employee = context.read<SessionController>().employee;

    return SafeArea(
      bottom: false,
      child: RefreshIndicator(
        color: c.cyan,
        backgroundColor: c.card,
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
              AyzrSpacing.edge, 0, AyzrSpacing.edge, AyzrSpacing.xxxl),
          children: [
            StaffHeader(
              title: l(S.dashboardTitle),
              unreadCount: 0,
              trailing: _flavorPill(c),
            ),
            if (employee != null) ...[
              const SizedBox(height: AyzrSpacing.md),
              Text(
                '${employee.displayNameAr ?? employee.name} · ${employee.roles.map((r) => r.name).join(' / ')}',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted),
              ),
            ],
            const SizedBox(height: AyzrSpacing.lg),
            if (_loading) ...[
              const LoadingBlock(height: 210),
              const SizedBox(height: AyzrSpacing.md),
              const LoadingBlock(height: 190),
            ] else if (_failed) ...[
              ErrorRetry(message: _failMsg ?? '', onRetry: _load),
            ] else ...[
              _grid(c, l),
              const SizedBox(height: AyzrSpacing.lg),
              _activityCard(c, l),
            ],
          ],
        ),
      ),
    );
  }

  Widget _flavorPill(AyzrColors c) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AyzrRadii.pill),
          color: c.successContainer,
          border: Border.all(color: c.success.withValues(alpha: 0.5)),
        ),
        child: Text(context.t(S.fromServer),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.label + 0.5,
                fontWeight: FontWeight.w700,
                color: c.success)),
      );

  Widget _grid(AyzrColors c, String Function(S) l) {
    final s = _stats!;
    final canSeeSubs = context
            .read<SessionController>()
            .employee
            ?.can(Permission.subscriptionsView) ??
        false;
    final tiles = <StatTile>[
      StatTile(
          value: s.totalUsers,
          label: l(S.totalUsers),
          icon: Icons.people_outline_rounded,
          accent: c.primary),
      StatTile(
          value: s.activeUsers,
          label: l(S.activeUsers),
          icon: Icons.person_pin_circle_rounded,
          accent: c.success),
      StatTile(
          value: s.ticketsOpen,
          label: l(S.ticketsOpen),
          icon: Icons.inbox_rounded,
          accent: c.warning),
      StatTile(
          value: s.ticketsInProgress,
          label: l(S.ticketsInProgress),
          icon: Icons.autorenew_rounded,
          accent: c.cyan),
      StatTile(
          value: s.ticketsAwaitingStaff,
          label: l(S.ticketsAwaitingStaff),
          icon: Icons.schedule_rounded,
          accent: c.danger),
      StatTile(
          value: s.ticketsClosed,
          label: l(S.ticketsClosed),
          icon: Icons.check_circle_outline_rounded,
          accent: c.success),
      if (canSeeSubs) ...[
        StatTile(
            value: s.activeSubscriptions,
            label: l(S.activeSubscriptions),
            icon: Icons.workspace_premium_outlined,
            accent: c.primary),
        StatTile(
            value: s.proSubscriptions,
            label: l(S.proSubs),
            icon: Icons.bolt_rounded,
            accent: c.cyan),
        StatTile(
            value: s.vipSubscriptions,
            label: l(S.vipSubs),
            icon: Icons.workspace_premium_rounded,
            accent: const Color(0xFFB06AFF)),
        StatTile(
            value: s.suspendedSubscriptions,
            label: l(S.suspendedSubs),
            icon: Icons.pause_circle_outline_rounded,
            accent: c.danger),
      ],
      if (s.pendingReviews > 0)
        StatTile(
            value: s.pendingReviews,
            label: l(S.pendingReviews),
            icon: Icons.pending_actions_rounded,
            accent: c.warning),
    ];
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      childAspectRatio: 1.55,
      mainAxisSpacing: AyzrSpacing.md,
      crossAxisSpacing: AyzrSpacing.md,
      children: tiles,
    );
  }

  Widget _activityCard(AyzrColors c, String Function(S) l) {
    if (_activity.isEmpty) {
      return SectionCard(
        title: l(S.staffActivity),
        icon: Icons.history_rounded,
        child: EmptyState(
            icon: Icons.history_toggle_off_rounded,
            text: l(S.staffNotificationsEmpty)),
      );
    }
    return SectionCard(
      title: l(S.staffActivity),
      icon: Icons.history_rounded,
      child: Column(
        children: [
          for (final e in _activity.take(8))
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 7),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _activityIcon(e.kind, c),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(e.text,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                height: 1.45,
                                color: c.textPrimary)),
                        const SizedBox(height: 2),
                        Text(
                          [
                            Fmt.timeAgoAr(e.at),
                            if (e.operatorName != null)
                              '${l(S.operator)}: ${e.operatorName}',
                          ].join(' · '),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption - 0.5,
                              color: c.textMuted),
                        ),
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

  Widget _activityIcon(ActivityKind kind, AyzrColors c) {
    switch (kind) {
      case ActivityKind.newUser:
        return _ic(Icons.person_add_alt_1_rounded, c.success);
      case ActivityKind.newTicket:
        return _ic(Icons.inbox_rounded, c.warning);
      case ActivityKind.newMessage:
        return _ic(Icons.chat_bubble_rounded, c.cyan);
      case ActivityKind.subscriptionActivated:
        return _ic(Icons.workspace_premium_rounded, c.success);
      case ActivityKind.subscriptionSuspended:
        return _ic(Icons.pause_circle_outline_rounded, c.danger);
      case ActivityKind.rechargeLogged:
        return _ic(Icons.account_balance_wallet_rounded, c.success);
      case ActivityKind.txStatusUpdated:
        return _ic(Icons.swap_horiz_rounded, c.primary);
      default:
        return _ic(Icons.info_outline_rounded, c.textMuted);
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
}
