import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../providers/support_provider.dart';

/// Priority Support & Direct Analyst Chat (04 reference, screen 8):
/// tier-prioritized tickets (VIP Gold > Pro > Free), market-only guardrails.
class SupportScreen extends ConsumerStatefulWidget {
  const SupportScreen({super.key});

  @override
  ConsumerState<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends ConsumerState<SupportScreen> {
  final _subjectCtrl = TextEditingController();
  final _messageCtrl = TextEditingController();
  final _replyCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(supportProvider.notifier).load();
    });
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _messageCtrl.dispose();
    _replyCtrl.dispose();
    super.dispose();
  }

  Future<void> _createTicket() async {
    final l = context.l10n;
    final ok = await ref.read(supportProvider.notifier).createTicket(
          _subjectCtrl.text.trim(),
          _messageCtrl.text.trim(),
        );
    if (!mounted) return;
    if (ok) {
      _subjectCtrl.clear();
      _messageCtrl.clear();
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('✅ ${l.saved}')));
    } else {
      final error = ref.read(supportProvider).error;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error ?? l.networkError)));
    }
  }

  Future<void> _sendReply(String ticketId) async {
    final l = context.l10n;
    final ok = await ref.read(supportProvider.notifier).reply(ticketId, _replyCtrl.text.trim());
    if (!mounted) return;
    if (ok) _replyCtrl.clear();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(ok ? '✅ ${l.saved}' : l.networkError)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final state = ref.watch(supportProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return Scaffold(
      appBar: AppBar(title: Text(l.supportTitle)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
            child: Text(l.supportPriorityNote, style: TextStyle(fontSize: 11, color: muted)),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
            child: Text(l.onlyMarketQuestions, style: TextStyle(fontSize: 10.5, color: muted)),
          ),
          Expanded(
            child: state.loading && state.tickets.isEmpty
                ? const Center(child: CircularProgressIndicator(color: AyzrColors.gold))
                : state.tickets.isEmpty
                    ? Center(child: Text(l.noTickets, style: TextStyle(color: muted)))
                    : ListView.builder(
                        padding: const EdgeInsets.all(12),
                        itemCount: state.tickets.length,
                        itemBuilder: (context, i) {
                          final t = state.tickets[i];
                          final isOpen = t.status != 'CLOSED';
                          return Card(
                            margin: const EdgeInsets.symmetric(vertical: 5),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(18),
                              onTap: () async {
                                await ref.read(supportProvider.notifier).openTicket(t.id);
                                if (!mounted) return;
                                _openChatSheet(context, t.id, t.subject);
                              },
                              child: Padding(
                                padding: const EdgeInsets.all(14),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            t.subject,
                                            style: const TextStyle(
                                                fontSize: 13.5, fontWeight: FontWeight.w900),
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 9, vertical: 4),
                                          decoration: BoxDecoration(
                                            borderRadius: BorderRadius.circular(999),
                                            color: isOpen
                                                ? AyzrColors.emerald.withValues(alpha: 0.12)
                                                : Colors.grey.withValues(alpha: 0.15),
                                          ),
                                          child: Text(
                                            isOpen ? l.statusActive : l.logout,
                                            style: TextStyle(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w800,
                                              color: isOpen
                                                  ? AyzrColors.emerald
                                                  : AyzrColors.textMutedDark,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                    if (t.lastMessageText != null) ...[
                                      const SizedBox(height: 6),
                                      Text(
                                        t.lastMessageText!,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(fontSize: 11.5, color: muted),
                                      ),
                                    ],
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
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: AyzrColors.gold.withValues(alpha: 0.18),
        foregroundColor: AyzrColors.goldBright,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
        ),
        icon: const Icon(Icons.add_rounded),
        label: Text(l.newTicket, style: const TextStyle(fontWeight: FontWeight.w800)),
        onPressed: () => _newTicketSheet(context),
      ),
    );
  }

  void _newTicketSheet(BuildContext context) {
    final l = context.l10n;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.of(ctx).viewInsets.bottom,
          left: 20,
          right: 20,
          top: 20,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l.newTicket, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
            const SizedBox(height: 12),
            TextField(controller: _subjectCtrl, decoration: InputDecoration(hintText: l.ticketSubject)),
            const SizedBox(height: 10),
            TextField(
              controller: _messageCtrl,
              maxLines: 4,
              decoration: InputDecoration(hintText: l.message),
            ),
            const SizedBox(height: 14),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: AyzrColors.gold.withValues(alpha: 0.16),
                foregroundColor: AyzrColors.goldBright,
                side: BorderSide(color: AyzrColors.gold.withValues(alpha: 0.6)),
                minimumSize: const Size.fromHeight(46),
              ),
              onPressed: ref.watch(supportProvider).sending ? null : _createTicket,
              child: Text(l.sendTicket, style: const TextStyle(fontWeight: FontWeight.w900)),
            ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }

  void _openChatSheet(BuildContext context, String ticketId, String subject) {
    final l = context.l10n;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Consumer(
        builder: (ctx, sheetRef, _) {
          final state = sheetRef.watch(supportProvider);
          return Padding(
            padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
            child: SizedBox(
              height: MediaQuery.of(ctx).size.height * 0.72,
              child: Column(
                children: [
                  Container(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            subject,
                            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Divider(height: 1),
                  Expanded(
                    child: ListView.builder(
                      padding: const EdgeInsets.all(14),
                      itemCount: state.openMessages.length,
                      itemBuilder: (ctx, i) {
                        final m = state.openMessages[i];
                        final mine = m.fromStaff;
                        return Align(
                          alignment: mine ? AlignmentDirectional.centerStart : AlignmentDirectional.centerEnd,
                          child: Container(
                            margin: const EdgeInsets.symmetric(vertical: 4),
                            padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
                            constraints: BoxConstraints(
                              maxWidth: MediaQuery.of(ctx).size.width * 0.78,
                            ),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(14),
                              color: mine
                                  ? AyzrColors.emerald.withValues(alpha: 0.12)
                                  : AyzrColors.gold.withValues(alpha: 0.1),
                              border: Border.all(
                                color: mine
                                    ? AyzrColors.emerald.withValues(alpha: 0.4)
                                    : AyzrColors.gold.withValues(alpha: 0.4),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(m.messageText, style: const TextStyle(fontSize: 12.5, height: 1.6)),
                                const SizedBox(height: 3),
                                Text(
                                  '${m.senderName} • ${_hhmm(m.createdAt)}',
                                  style: TextStyle(fontSize: 9.5, color: muted),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _replyCtrl,
                            decoration: InputDecoration(hintText: l.askAboutSignal),
                          ),
                        ),
                        const SizedBox(width: 8),
                        IconButton.filled(
                          style: IconButton.styleFrom(
                            backgroundColor: AyzrColors.gold.withValues(alpha: 0.2),
                            foregroundColor: AyzrColors.goldBright,
                          ),
                          onPressed: state.sending ? null : () => _sendReply(ticketId),
                          icon: const Icon(Icons.send_rounded, size: 19),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  static String _hhmm(DateTime dt) {
    final local = dt.toLocal();
    return '${local.hour.toString().padLeft(2, '0')}:${local.minute.toString().padLeft(2, '0')}';
  }
}

// muted helper for the chat sheet (theme-aware).
Color get muted => AyzrColors.textMutedDark;
