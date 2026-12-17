import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';

/// Staff notification center — permission-scoped events (new messages,
/// tickets, SLA breaches, review/approval requests). No sensitive payload
/// text is rendered beyond what the server includes.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<StaffNotification> _items = [];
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
      final paged = await repo.notifications();
      if (!mounted) return;
      setState(() {
        _items = paged.items;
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

  Future<void> _markAll() async {
    final repo = context.read<SupportRepository>();
    try {
      await repo.markNotificationsRead(all: true);
      if (!mounted) return;
      setState(() {
        _items = [
          for (final n in _items) _copyRead(n),
        ];
      });
    } catch (_) {
      _showError();
    }
  }

  StaffNotification _copyRead(StaffNotification n) => StaffNotification(
        id: n.id,
        kind: n.kind,
        text: n.text,
        read: true,
        at: n.at,
        ticketId: n.ticketId,
        userId: n.userId,
      );

  void _showError() {
    final c = context.colors;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: c.card,
        content: Text(context.t(S.networkError),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                color: c.danger))));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.notificationsTitle),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle,
                fontWeight: FontWeight.w800,
                color: c.textPrimary)),
        actions: [
          TextButton(
            onPressed: _markAll,
            child: Text(l(S.markAllRead),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.cyan)),
          ),
        ],
      ),
      body: _loading
          ? const LoadingBlock()
          : _failed
              ? ErrorRetry(message: l(S.networkError), onRetry: _load)
              : _items.isEmpty
                  ? EmptyState(
                      icon: Icons.notifications_none_rounded,
                      text: l(S.staffNotificationsEmpty))
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(AyzrSpacing.edge, 0,
                          AyzrSpacing.edge, AyzrSpacing.xxxl),
                      itemCount: _items.length,
                      separatorBuilder: (_, __) =>
                          const SizedBox(height: AyzrSpacing.sm),
                      itemBuilder: (context, i) => _row(_items[i], c),
                    ),
    );
  }

  Widget _row(StaffNotification n, AyzrColors c) {
    final l = context.t;
    final (icon, color) = _iconOf(n.kind, c);
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.md),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
        color: n.read ? c.card : c.cardElevated,
        border: Border.all(
            color: n.read
                ? c.border
                : c.primary.withValues(alpha: 0.5)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: color.withValues(alpha: 0.13),
              border: Border.all(color: color.withValues(alpha: 0.5)),
            ),
            child: Icon(icon, size: 15, color: color),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(n.text,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        fontWeight: n.read ? FontWeight.w500 : FontWeight.w700,
                        color: c.textPrimary)),
                const SizedBox(height: 3),
                Row(
                  children: [
                    Text(_kindLabel(n.kind, l),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption - 0.5,
                            color: c.textMuted)),
                    const Spacer(),
                    Text(Fmt.timeAgoAr(n.at),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption - 0.5,
                            color: c.textMuted)),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  (IconData, Color) _iconOf(StaffNotificationKind k, AyzrColors c) {
    switch (k) {
      case StaffNotificationKind.newMessage:
        return (Icons.chat_bubble_rounded, c.cyan);
      case StaffNotificationKind.newTicket:
        return (Icons.inbox_rounded, c.warning);
      case StaffNotificationKind.userReply:
        return (Icons.reply_rounded, c.primary);
      case StaffNotificationKind.slaBreached:
        return (Icons.alarm_rounded, c.danger);
      case StaffNotificationKind.reviewNeeded:
        return (Icons.fact_check_rounded, c.warning);
      case StaffNotificationKind.subscriptionNeedsAction:
        return (Icons.workspace_premium_rounded, const Color(0xFFB06AFF));
      case StaffNotificationKind.approvalNeeded:
        return (Icons.verified_user_rounded, c.success);
      default:
        return (Icons.notifications_rounded, c.textMuted);
    }
  }

  String _kindLabel(StaffNotificationKind k, String Function(S) l) {
    switch (k) {
      case StaffNotificationKind.newMessage:
        return l(S.newMessage);
      case StaffNotificationKind.newTicket:
        return l(S.newTicket);
      case StaffNotificationKind.userReply:
        return l(S.replySent);
      case StaffNotificationKind.slaBreached:
        return l(S.slaBreached);
      case StaffNotificationKind.reviewNeeded:
        return l(S.reviewNeeded);
      case StaffNotificationKind.subscriptionNeedsAction:
        return l(S.subNeedsAction);
      case StaffNotificationKind.approvalNeeded:
        return l(S.approvalNeeded);
      default:
        return l(S.notificationsTitle);
    }
  }
}
