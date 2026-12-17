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

/// Support center — ticket list with status filters and search.
class TicketsScreen extends StatefulWidget {
  const TicketsScreen({super.key});

  @override
  State<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends State<TicketsScreen>
    with AutomaticKeepAliveClientMixin {
  final _search = TextEditingController();

  String _status = 'all';
  int _page = 1;
  int _totalPages = 1;
  List<TicketStaff> _items = [];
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
      final paged = await repo.tickets(
        status: _status,
        q: _q,
        page: _page,
      );
      if (!mounted) return;
      setState(() {
        if (reset) {
          _items = paged.items;
        } else {
          _items = [..._items, ...paged.items];
        }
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

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final c = context.colors;
    final l = context.t;

    final filters = [
      ('all', l(S.all)),
      ('new', l(S.newStatus)),
      ('open', l(S.open)),
      ('in_progress', l(S.inProgress)),
      ('waiting_user', l(S.waitingUser)),
      ('waiting_staff', l(S.waitingStaff)),
      ('closed', l(S.closed)),
    ];

    return SafeArea(
      bottom: false,
      child: Column(
        children: [
          StaffHeader(title: l(S.ticketsTitle)),
          Padding(
            padding: const EdgeInsets.fromLTRB(
                AyzrSpacing.edge, AyzrSpacing.md, AyzrSpacing.edge, 0),
            child: Column(
              children: [
                TextField(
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
                  onSubmitted: (v) {
                    _q = v.trim();
                    _load();
                  },
                ),
                const SizedBox(height: AyzrSpacing.sm),
                SizedBox(
                  height: 36,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: filters.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(width: AyzrSpacing.sm),
                    itemBuilder: (context, i) {
                      final sel = _status == filters[i].$1;
                      return GestureDetector(
                        onTap: () {
                          setState(() => _status = filters[i].$1);
                          _load();
                        },
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 13, vertical: 7),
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
                          child: Text(filters[i].$2,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.caption + 0.5,
                                  fontWeight: sel
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  color: sel
                                      ? c.cyan
                                      : c.textSecondary)),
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
                        message: context.t(S.networkError), onRetry: _load)
                    : _items.isEmpty
                        ? EmptyState(
                            icon: Icons.inbox_rounded,
                            text: l(S.noTickets))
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
                                  _ticketRow(_items[i], c),
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _ticketRow(TicketStaff t, AyzrColors c) {
    final l = context.t;
    final statusColor = _statusColor(t.status, c);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(AyzrRadii.cardSm),
        onTap: () => Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute<void>(
              builder: (_) => TicketChatScreen(ticketId: t.id)),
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
                  LtrText('#${t.id.length > 8 ? t.id.substring(t.id.length - 8) : t.id}',
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption,
                          fontWeight: FontWeight.w700,
                          color: c.textMuted)),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(t.userName ?? '—',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            fontWeight: FontWeight.w700,
                            color: c.textPrimary)),
                  ),
                  StatusChip(label: _statusLabel(t.status, l), color: statusColor),
                ],
              ),
              const SizedBox(height: 6),
              Text(t.subject,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.body,
                      fontWeight: FontWeight.w700,
                      color: c.textPrimary)),
              if (t.lastMessage != null && t.lastMessage!.isNotEmpty) ...[
                const SizedBox(height: 3),
                Text(t.lastMessage!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption + 0.5,
                        color: c.textMuted)),
              ],
              const SizedBox(height: 8),
              Row(
                children: [
                  Icon(Icons.schedule_rounded,
                      size: 12, color: c.textMuted),
                  const SizedBox(width: 4),
                  Text(Fmt.timeAgoAr(t.updatedAt),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption - 0.5,
                          color: c.textMuted)),
                  const SizedBox(width: 12),
                  Icon(
                      t.priority == TicketPriority.high
                          ? Icons.priority_high_rounded
                          : Icons.flag_outlined,
                      size: 12,
                      color: t.priority == TicketPriority.high
                          ? c.danger
                          : c.textMuted),
                  const SizedBox(width: 4),
                  Text(
                    t.priority == TicketPriority.high
                        ? l(S.high)
                        : t.priority == TicketPriority.low
                            ? l(S.low)
                            : l(S.normal),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption - 0.5,
                        color: t.priority == TicketPriority.high
                            ? c.danger
                            : c.textMuted),
                  ),
                  const Spacer(),
                  Text(
                    t.assigneeName ?? l(S.unassigned),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption - 0.5,
                        color: t.assigneeName == null
                            ? c.warning
                            : c.textMuted),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _statusLabel(TicketStatusStaff s, String Function(S) l) {
    switch (s) {
      case TicketStatusStaff.newT:
        return l(S.newStatus);
      case TicketStatusStaff.open:
        return l(S.open);
      case TicketStatusStaff.inProgress:
        return l(S.inProgress);
      case TicketStatusStaff.waitingUser:
        return l(S.waitingUser);
      case TicketStatusStaff.waitingStaff:
        return l(S.waitingStaff);
      case TicketStatusStaff.closed:
        return l(S.closed);
    }
  }

  Color _statusColor(TicketStatusStaff s, AyzrColors c) {
    switch (s) {
      case TicketStatusStaff.newT:
        return c.warning;
      case TicketStatusStaff.open:
        return c.primary;
      case TicketStatusStaff.inProgress:
        return c.cyan;
      case TicketStatusStaff.waitingUser:
        return c.neutral;
      case TicketStatusStaff.waitingStaff:
        return c.danger;
      case TicketStatusStaff.closed:
        return c.success;
    }
  }
}

/// Ticket conversation + staff tools (assign, status, internal notes,
/// reply templates). Internal notes are marked server-side and are never
/// delivered to the user by the backend contract.
class TicketChatScreen extends StatefulWidget {
  const TicketChatScreen({super.key, required this.ticketId});

  final String ticketId;

  @override
  State<TicketChatScreen> createState() => _TicketChatScreenState();
}

class _TicketChatScreenState extends State<TicketChatScreen> {
  final _reply = TextEditingController();
  final _scroll = ScrollController();

  TicketStaff? _ticket;
  List<TicketMessage> _messages = [];
  List<ReplyTemplate> _templates = [];
  bool _loading = true;
  bool _failed = false;
  bool _sending = false;
  bool _showTemplates = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _reply.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _failed = false;
    });
    final repo = context.read<SupportRepository>();
    try {
      final detail = await repo.ticketDetail(widget.ticketId);
      final templates = await repo.templates();
      if (!mounted) return;
      setState(() {
        _ticket = detail.ticket;
        _messages = detail.messages;
        _templates = templates;
        _loading = false;
      });
      _jumpBottom();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  void _jumpBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.jumpTo(_scroll.position.maxScrollExtent);
      }
    });
  }

  Future<void> _send({bool internal = false}) async {
    final body = _reply.text.trim();
    if (body.isEmpty || _sending) return;
    setState(() {
      _sending = true;
    });
    final repo = context.read<SupportRepository>();
    final optimistic = TicketMessage(
      id: 'local-${DateTime.now().microsecondsSinceEpoch}',
      body: body,
      author: internal ? MsgAuthor.note : MsgAuthor.staff,
      createdAt: DateTime.now(),
      sent: false,
    );
    setState(() {
      _messages = [..._messages, optimistic];
      _reply.clear();
    });
    _jumpBottom();
    try {
      final saved = internal
          ? await repo.addNote(widget.ticketId, body)
          : await repo.sendMessage(widget.ticketId, body);
      if (!mounted) return;
      setState(() {
        _messages = [
          for (final m in _messages)
            if (m.id != optimistic.id) m,
          saved,
        ];
        _sending = false;
      });
      _jumpBottom();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(
            internal ? context.t(S.noteAdded) : context.t(S.replySent),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                color: context.colors.textPrimary),
          ),
        ));
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _messages = [
          for (final m in _messages)
            if (m.id != optimistic.id)
              m
            else
              TicketMessage(
                  id: m.id, body: m.body, author: m.author,
                  createdAt: m.createdAt, sent: false),
        ];
        _sending = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: context.colors.card,
        content: Text(context.t(S.sendingFailed),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm,
                color: context.colors.danger)),
        action: SnackBarAction(
          label: context.t(S.retry),
          textColor: context.colors.cyan,
          onPressed: () {
            _reply.text = body;
            _send(internal: internal);
          },
        ),
      ));
    }
  }

  Future<void> _assign() async {
    final repo = context.read<SupportRepository>();
    final employee = context.read<SessionController>().employee;
    // Only staff with the assign permission see the action; the dialog
    // assigns to the current employee (server supports arbitrary targets).
    if (employee == null) return;
    final ok = await confirmAction(
      context,
      title: context.t(S.assignTicket),
      body: '${context.t(S.assignedTo)}: ${employee.name}',
      confirmLabel: context.t(S.confirm),
    );
    if (!ok) return;
    try {
      final updated = await repo.assign(widget.ticketId, employee.id);
      if (!mounted) return;
      setState(() => _ticket = updated);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(context.t(S.ticketAssigned),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  color: context.colors.textPrimary))));
    } catch (_) {
      _showError();
    }
  }

  Future<void> _changeStatus() async {
    final l = context.t;
    final repo = context.read<SupportRepository>();
    final statuses = <(String, String)>[
      ('open', l(S.open)),
      ('in_progress', l(S.inProgress)),
      ('waiting_user', l(S.waitingUser)),
      ('waiting_staff', l(S.waitingStaff)),
      ('closed', l(S.closed)),
    ];
    String sel = statuses.first.$1;
    final reasonCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(builder: (ctx, setStateD) {
        final c = ctx.colors;
        return AlertDialog(
          backgroundColor: c.card,
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AyzrRadii.card)),
          title: Text(l(S.changeStatus),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontWeight: FontWeight.w800,
                  fontSize: AyzrType.cardTitle,
                  color: c.textPrimary)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ...statuses.map((s) => RadioListTile<String>(
                    value: s.$1,
                    groupValue: sel,
                    activeColor: c.cyan,
                    title: Text(s.$2,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.bodySm,
                            color: c.textPrimary)),
                    onChanged: (v) => setStateD(() => sel = v ?? sel),
                  )),
              const SizedBox(height: AyzrSpacing.sm),
              TextField(
                controller: reasonCtrl,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    color: c.textPrimary),
                decoration: InputDecoration(
                  hintText: l(S.reason),
                  hintStyle: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: c.textMuted),
                  filled: true,
                  fillColor: c.bgScreen,
                  isDense: true,
                  border: OutlineInputBorder(
                      borderRadius:
                          BorderRadius.circular(AyzrRadii.inner),
                      borderSide: BorderSide(color: c.border)),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: Text(l(S.cancel),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans', color: c.textMuted))),
            Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: InkWell(
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                onTap: () => Navigator.pop(ctx, true),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 16, vertical: 9),
                  decoration: BoxDecoration(
                    borderRadius:
                        BorderRadius.circular(AyzrRadii.button),
                    color: c.primary),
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
        );
      }),
    );
    if (ok != true || reasonCtrl.text.trim().isEmpty) return;
    try {
      final updated =
          await repo.changeStatus(widget.ticketId, sel, reasonCtrl.text.trim());
      if (!mounted) return;
      setState(() => _ticket = updated);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          backgroundColor: context.colors.card,
          content: Text(l(S.statusChanged),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  color: context.colors.textPrimary))));
    } catch (_) {
      _showError();
    }
  }

  void _showError() {
    if (!mounted) return;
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
        titleSpacing: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_ticket?.subject ?? l(S.ticket),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.cardTitle,
                    fontWeight: FontWeight.w800,
                    color: c.textPrimary)),
            if (_ticket?.userName != null)
              Text('${_ticket!.userName} · #${_ticket!.id}',
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption - 0.5,
                      color: c.textMuted)),
          ],
        ),
        actions: [
          PermissionGuard(
            permission: Permission.ticketsAssign,
            child: IconButton(
              onPressed: _assign,
              icon: Icon(Icons.person_add_alt_rounded,
                  size: 20, color: c.textSecondary),
              tooltip: l(S.assignTicket),
            ),
          ),
          PermissionGuard(
            permission: Permission.ticketsChangeStatus,
            child: IconButton(
              onPressed: _changeStatus,
              icon: Icon(Icons.flag_rounded, size: 20, color: c.textSecondary),
              tooltip: l(S.changeStatus),
            ),
          ),
        ],
      ),
      body: _loading
          ? const LoadingBlock()
          : _failed
              ? ErrorRetry(message: l(S.networkError), onRetry: _load)
              : Column(
                  children: [
                    Expanded(
                      child: ListView.builder(
                        controller: _scroll,
                        padding: const EdgeInsets.fromLTRB(AyzrSpacing.edge,
                            AyzrSpacing.md, AyzrSpacing.edge, AyzrSpacing.md),
                        itemCount: _messages.length,
                        itemBuilder: (context, i) =>
                            _bubble(_messages[i], c),
                      ),
                    ),
                    if (_showTemplates) _templatesPanel(c, l),
                    _composer(c, l),
                  ],
                ),
    );
  }

  Widget _bubble(TicketMessage m, AyzrColors c) {
    final l = context.t;
    final isStaff = m.author == MsgAuthor.staff;
    final isNote = m.author == MsgAuthor.note;
    return Align(
      alignment: isStaff || isNote
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 5),
        padding: const EdgeInsets.all(AyzrSpacing.md),
        constraints: BoxConstraints(maxWidth: 320),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(16),
            topRight: const Radius.circular(16),
            bottomLeft: Radius.circular(isStaff || isNote ? 6 : 16),
            bottomRight: Radius.circular(isStaff || isNote ? 16 : 6),
          ),
          color: isNote
              ? c.warningContainer
              : isStaff
                  ? c.primary.withValues(alpha: 0.14)
                  : c.card,
          border: Border.all(
              color: isNote
                  ? c.warning.withValues(alpha: 0.6)
                  : c.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (isNote)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.lock_outline_rounded,
                        size: 11, color: c.warning),
                    const SizedBox(width: 4),
                    Text('${l(S.internalNote)} · ${l(S.internalNoteHint)}',
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption - 1,
                            fontWeight: FontWeight.w700,
                            color: c.warning)),
                  ],
                ),
              ),
            Text(m.body,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    height: 1.5,
                    color: c.textPrimary)),
            const SizedBox(height: 4),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (m.authorName != null)
                  Text(m.authorName!,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption - 1,
                          color: c.textMuted)),
                if (m.authorName != null) const SizedBox(width: 6),
                Text(Fmt.timeAgoAr(m.createdAt),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption - 1,
                        color: c.textMuted)),
                if (!m.sent) ...[
                  const SizedBox(width: 6),
                  Icon(Icons.error_outline_rounded,
                      size: 11, color: c.danger),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _templatesPanel(AyzrColors c, String Function(S) l) {
    return Container(
      constraints: const BoxConstraints(maxHeight: 220),
      margin: const EdgeInsets.symmetric(horizontal: AyzrSpacing.edge),
      padding: const EdgeInsets.all(AyzrSpacing.md),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: c.card,
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l(S.chooseTemplate),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption + 0.5,
                  fontWeight: FontWeight.w700,
                  color: c.textSecondary)),
          const SizedBox(height: 6),
          Expanded(
            child: ListView.separated(
              shrinkWrap: true,
              itemCount: _templates.length,
              separatorBuilder: (_, __) => const SizedBox(height: 6),
              itemBuilder: (context, i) {
                final t = _templates[i];
                return Material(
                  color: Colors.transparent,
                  child: InkWell(
                    borderRadius:
                        BorderRadius.circular(AyzrRadii.inner),
                    onTap: () {
                      setState(() {
                        _reply.text = t.body;
                        _showTemplates = false;
                      });
                    },
                    child: Container(
                      padding: const EdgeInsets.all(AyzrSpacing.sm),
                      decoration: BoxDecoration(
                        borderRadius:
                            BorderRadius.circular(AyzrRadii.inner),
                        color: c.surfaceSecondary,
                        border: Border.all(color: c.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(t.title,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.caption + 0.5,
                                  fontWeight: FontWeight.w700,
                                  color: c.textPrimary)),
                          const SizedBox(height: 2),
                          Text(t.body,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.caption,
                                  color: c.textMuted)),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _composer(AyzrColors c, String Function(S) l) {
    final canNote =
        context.employee?.can(Permission.ticketsInternalNotes) ?? false;
    return Container(
      padding: EdgeInsets.fromLTRB(AyzrSpacing.edge, AyzrSpacing.md,
          AyzrSpacing.edge, AyzrSpacing.md + MediaQuery.paddingOf(context).bottom * 0.2),
      decoration: BoxDecoration(
        color: c.navSurface,
        border: Border(top: BorderSide(color: c.navStroke)),
      ),
      child: Row(
        children: [
          PermissionGuard(
            permission: Permission.ticketsInternalNotes,
            child: _toolBtn(
              c: c,
              icon: Icons.sticky_note_2_outlined,
              onTap: canNote
                  ? () {
                      final body = _reply.text.trim();
                      if (body.isEmpty) return;
                      _reply.clear();
                      _send(internal: true);
                    }
                  : null,
              tooltip: l(S.internalNote),
            ),
          ),
          const SizedBox(width: 8),
          _toolBtn(
            c: c,
            icon: Icons.bolt_rounded,
            onTap: () => setState(() => _showTemplates = !_showTemplates),
            tooltip: l(S.templates),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: TextField(
              controller: _reply,
              maxLines: null,
              minLines: 1,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  color: c.textPrimary),
              decoration: InputDecoration(
                hintText: l(S.writeReply),
                hintStyle: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption + 0.5,
                    color: c.textMuted),
                isDense: true,
                filled: true,
                fillColor: c.bgScreen,
                contentPadding: const EdgeInsets.symmetric(
                    horizontal: 12, vertical: 10),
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
          ),
          const SizedBox(width: 8),
          Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(AyzrRadii.button),
            child: InkWell(
              onTap: _sending ? null : () => _send(),
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: Container(
                width: 44,
                height: 40,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.button),
                  gradient: c.primaryGradient,
                ),
                child: _sending
                    ? const Padding(
                        padding: EdgeInsets.all(10),
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.send_rounded,
                        size: 18, color: Colors.white),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _toolBtn({
    required AyzrColors c,
    required IconData icon,
    VoidCallback? onTap,
    required String tooltip,
  }) =>
      Tooltip(
        message: tooltip,
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(12),
            child: Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                color: c.surfaceSecondary,
                border: Border.all(color: c.border),
              ),
              child: Icon(icon, size: 18, color: c.textSecondary),
            ),
          ),
        ),
      );
}
