import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/permissions/permissions.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/staff_models.dart';
import '../../data/repositories/support_repository.dart';
import '../common/staff_widgets.dart';

/// Audit log — server-side, append-only record of every staff operation:
/// sign-ins, sensitive opens, ticket changes, replies, subscription
/// activations/suspensions, financial views and exports. Filterable by
/// operator, affected user, action type and date. Staff cannot edit or
/// delete entries (server contract denies writes on this surface).
class AuditScreen extends StatefulWidget {
  const AuditScreen({super.key});

  @override
  State<AuditScreen> createState() => _AuditScreenState();
}

class _AuditScreenState extends State<AuditScreen> {
  final _operatorCtrl = TextEditingController();
  final _userCtrl = TextEditingController();

  String _action = 'all';
  int _page = 1;
  int _totalPages = 1;
  List<AuditEntry> _items = [];
  bool _loading = true;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _operatorCtrl.dispose();
    _userCtrl.dispose();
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
      final paged = await repo.audit(
        operator: _operatorCtrl.text.trim(),
        affectedUser: _userCtrl.text.trim(),
        action: _action,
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

    final actions = [
      ('all', l(S.all)),
      ('staff.auth.login', l(S.loginEvent)),
      ('staff.auth.logout', l(S.logoutEvent)),
      ('ticket.reply', l(S.replyAction)),
      ('ticket.status', l(S.statusAction)),
      ('subscription.activate', l(S.activateAction)),
      ('subscription.suspend', l(S.suspendAction)),
      ('financial.view', l(S.viewFinancial)),
      ('report.export', l(S.exportAction)),
      ('sensitive.open', l(S.sensitiveOpen)),
      ('staff.settings', l(S.settingsChanged)),
    ];

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        backgroundColor: c.bgBase,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: c.textPrimary),
        title: Text(l(S.auditTitle),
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
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _operatorCtrl,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption + 0.5,
                            color: c.textPrimary),
                        decoration: InputDecoration(
                          hintText: l(S.operatorFilter),
                          hintStyle: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption,
                              color: c.textMuted),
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
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: _userCtrl,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption + 0.5,
                            color: c.textPrimary),
                        decoration: InputDecoration(
                          hintText: l(S.affectedUser),
                          hintStyle: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption,
                              color: c.textMuted),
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
                        ),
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
                        onTap: () => _load(),
                        child: Container(
                          width: 42,
                          height: 40,
                          decoration: BoxDecoration(
                            borderRadius:
                                BorderRadius.circular(AyzrRadii.inner),
                            color: c.primary.withValues(alpha: 0.15),
                            border: Border.all(
                                color: c.primary.withValues(alpha: 0.6)),
                          ),
                          child: Icon(Icons.search_rounded,
                              size: 17, color: c.cyan),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: AyzrSpacing.sm),
                SizedBox(
                  height: 34,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: actions.length,
                    separatorBuilder: (_, __) =>
                        const SizedBox(width: AyzrSpacing.sm),
                    itemBuilder: (context, i) {
                      final sel = _action == actions[i].$1;
                      return GestureDetector(
                        onTap: () {
                          setState(() => _action = actions[i].$1);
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
                          child: LtrText(actions[i].$2,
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
                            icon: Icons.fact_check_rounded,
                            text: l(S.noAuditEntries))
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

  Widget _row(AuditEntry e, AyzrColors c) {
    final l = context.t;
    final ok = e.result == AuditResult.success;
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
              Icon(
                ok
                    ? Icons.check_circle_outline_rounded
                    : Icons.block_rounded,
                size: 14,
                color: ok ? c.success : c.danger,
              ),
              const SizedBox(width: 7),
              Expanded(
                child: LtrText(e.action,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.bodySm,
                        fontWeight: FontWeight.w800,
                        color: c.textPrimary)),
              ),
              StatusChip(
                  label: ok ? l(S.success) : l(S.denied),
                  color: ok ? c.success : c.danger),
            ],
          ),
          const SizedBox(height: 5),
          Text(
            [
              if (e.operatorName != null)
                '${l(S.operator)}: ${e.operatorName}',
              if (e.affectedUserName != null)
                '${l(S.affectedUser)}: ${e.affectedUserName}',
            ].join(' · '),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                color: c.textSecondary),
          ),
          if (e.reason != null && e.reason!.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 3),
              child: Text('${l(S.reason)}: ${e.reason}',
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: c.textMuted)),
            ),
          if (e.oldValue != null || e.newValue != null)
            Padding(
              padding: const EdgeInsets.only(top: 3),
              child: LtrText(
                '${l(S.oldValue)}: ${e.oldValue ?? '—'} → ${l(S.newValue)}: ${e.newValue ?? '—'}',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    color: c.textMuted),
              ),
            ),
          const SizedBox(height: 4),
          Row(
            children: [
              Text(Fmt.dateTime(e.at),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption - 0.5,
                      color: c.textMuted)),
              if (e.ip != null) ...[
                const SizedBox(width: 8),
                LtrText(e.ip!,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption - 0.5,
                        color: c.textMuted)),
              ],
            ],
          ),
        ],
      ),
    );
  }
}
