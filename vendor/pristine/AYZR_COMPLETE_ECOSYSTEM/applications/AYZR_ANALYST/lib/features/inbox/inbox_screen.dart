import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/state/phase.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/models.dart';
import '../controllers.dart';

/// A04 — VIP inbox: conversations list (no search/filters per spec).
class InboxScreen extends StatefulWidget {
  const InboxScreen({super.key});

  @override
  State<InboxScreen> createState() => _InboxScreenState();
}

class _InboxScreenState extends State<InboxScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<InboxController>().loadConversations();
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final inbox = context.watch<InboxController>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _ScreenHeader(title: l.t(S.inboxTitle), colors: c),
              Expanded(
                child: inbox.phase == Phase.loading
                    ? const LoadingState()
                    : inbox.phase == Phase.error
                        ? ErrorState(
                            onRetry: () => context
                                .read<InboxController>()
                                .loadConversations())
                        : inbox.conversations.isEmpty
                            ? EmptyState(
                                title: l.t(S.inboxEmptyTitle),
                                subtitle: l.t(S.inboxEmptySub),
                                icon: Icons.chat_bubble_outline_rounded,
                              )
                            : RefreshIndicator(
                                color: c.primary,
                                                                onRefresh: () => context
                                    .read<InboxController>()
                                    .loadConversations(),
                                child: ListView.separated(
                                  physics: const BouncingScrollPhysics(),
                                  padding: const EdgeInsets.fromLTRB(
                                      AyzrSpacing.edge,
                                      AyzrSpacing.md,
                                      AyzrSpacing.edge,
                                      AyzrSpacing.xl),
                                  itemCount: inbox.conversations.length,
                                  separatorBuilder: (_, __) =>
                                      const SizedBox(height: AyzrSpacing.sm),
                                  itemBuilder: (context, i) =>
                                      _ConversationRow(
                                          conversation:
                                              inbox.conversations[i]),
                                ),
                              ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ScreenHeader extends StatelessWidget {
  const _ScreenHeader({required this.title, required this.colors});

  final String title;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
          horizontal: AyzrSpacing.edge, vertical: AyzrSpacing.sm),
      child: Row(
        children: [
          Material(
            color: Colors.transparent,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AyzrRadii.inner),
              side: BorderSide(color: colors.border),
            ),
            child: InkWell(
              onTap: () => Navigator.of(context).maybePop(),
              customBorder: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
              ),
              child: const Padding(
                padding: EdgeInsets.all(10),
                child: Icon(Icons.arrow_back_rounded, size: 20),
              ),
            ),
          ),
          const Spacer(),
          Text(
            title,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.screenTitle - 1,
                fontWeight: FontWeight.w700,
                color: colors.textPrimary),
          ),
          const SizedBox(width: 52),
        ],
      ),
    );
  }
}

class _ConversationRow extends StatelessWidget {
  const _ConversationRow({required this.conversation});

  final ConversationModel conversation;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Material(
      color: c.card,
      borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
      child: InkWell(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        onTap: () => Navigator.of(context, rootNavigator: true)
            .pushNamed('/vip-chat', arguments: conversation),
        child: Container(
          padding: const EdgeInsets.all(AyzrSpacing.md),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
            border: Border.all(color: c.border),
          ),
          child: Row(
            children: [
              // Initial avatar (spec: الحرف الأول أو الصورة المتاحة).
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: c.primary.withValues(alpha: 0.12),
                  border: Border.all(color: c.primary.withValues(alpha: 0.5)),
                ),
                child: Center(
                  child: Text(
                    conversation.initials,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.body,
                        fontWeight: FontWeight.w800,
                        color: c.cyan),
                  ),
                ),
              ),
              const SizedBox(width: AyzrSpacing.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            conversation.subscriberName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                fontWeight: FontWeight.w700,
                                color: c.textPrimary),
                          ),
                        ),
                        const Spacer(),
                        if (conversation.lastMessageTime != null)
                          Directionality(
                            textDirection: TextDirection.ltr,
                            child: Text(
                              Formatters.timeOfDay(
                                  conversation.lastMessageTime!),
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: AyzrType.label,
                                  color: c.textMuted),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            conversation.lastMessage ?? l.t(S.conversationOpen),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.caption,
                                color: c.textMuted),
                          ),
                        ),
                        if (conversation.unreadCount > 0) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: c.danger,
                              borderRadius:
                                  BorderRadius.circular(AyzrRadii.pill),
                            ),
                            child: Text(
                              '${conversation.unreadCount}',
                              textDirection: TextDirection.ltr,
                              style: TextStyle(
                                  fontFamily: 'AYZR Sans',
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  color: c.onPrimary),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A05 — Analyst ↔ subscriber chat (live, text only).
class AnalystChatScreen extends StatefulWidget {
  const AnalystChatScreen({super.key, required this.conversation});

  final ConversationModel conversation;

  @override
  State<AnalystChatScreen> createState() => _AnalystChatScreenState();
}

class _AnalystChatScreenState extends State<AnalystChatScreen> {
  final _input = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context
            .read<InboxController>()
            .openThread(widget.conversation.id);
      }
    });
  }

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  void _send() {
    final text = _input.text.trim();
    if (text.isEmpty) return;
    _input.clear();
    context.read<InboxController>().sendMessage(widget.conversation.id, text);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final inbox = context.watch<InboxController>();
    final messages = inbox.threadOf(widget.conversation.id);

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Chat header: subscriber name + VIP description.
              Padding(
                padding: const EdgeInsets.symmetric(
                    horizontal: AyzrSpacing.edge, vertical: AyzrSpacing.sm),
                child: Row(
                  children: [
                    Material(
                      color: Colors.transparent,
                      shape: RoundedRectangleBorder(
                        borderRadius:
                            BorderRadius.circular(AyzrRadii.inner),
                        side: BorderSide(color: c.border),
                      ),
                      child: InkWell(
                        onTap: () => Navigator.of(context).maybePop(),
                        customBorder: RoundedRectangleBorder(
                          borderRadius:
                              BorderRadius.circular(AyzrRadii.inner),
                        ),
                        child: const Padding(
                          padding: EdgeInsets.all(10),
                          child:
                              Icon(Icons.arrow_back_rounded, size: 20),
                        ),
                      ),
                    ),
                    const Spacer(),
                    Column(
                      children: [
                        Text(
                          widget.conversation.subscriberName,
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.body + 1,
                              fontWeight: FontWeight.w700,
                              color: c.textPrimary),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          l.t(S.chatVipDesc),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption - 0.5,
                              color: c.textMuted),
                        ),
                      ],
                    ),
                    const Spacer(),
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: c.primary.withValues(alpha: 0.12),
                        border: Border.all(
                            color: c.primary.withValues(alpha: 0.5)),
                      ),
                      child: Center(
                        child: Text(
                          widget.conversation.initials,
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.bodySm,
                              fontWeight: FontWeight.w800,
                              color: c.cyan),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Divider(color: c.border),
              Expanded(
                child: messages.isEmpty
                    ? const LoadingState(height: 180)
                    : ListView.builder(
                        reverse: true,
                        physics: const BouncingScrollPhysics(),
                        padding: const EdgeInsets.symmetric(
                            horizontal: AyzrSpacing.edge,
                            vertical: AyzrSpacing.lg),
                        itemCount: messages.length,
                        itemBuilder: (context, i) {
                          final m = messages[messages.length - 1 - i];
                          return _ChatBubble(
                            message: m,
                            onRetry: () => context
                                .read<InboxController>()
                                .retry(m, widget.conversation.id),
                          );
                        },
                      ),
              ),
              Divider(color: c.border),
              // Composer.
              Padding(
                padding: EdgeInsets.fromLTRB(
                    AyzrSpacing.edge,
                    AyzrSpacing.sm,
                    AyzrSpacing.edge,
                    AyzrSpacing.md +
                        MediaQuery.paddingOf(context).bottom * 0.3),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _input,
                        minLines: 1,
                        maxLines: 4,
                        textInputAction: TextInputAction.send,
                        onSubmitted: (_) => _send(),
                        style: TextStyle(color: c.textPrimary),
                        decoration: InputDecoration(
                            hintText: l.t(S.typeMessage),
                            hintStyle: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.body,
                                color: c.textMuted)),
                      ),
                    ),
                    const SizedBox(width: AyzrSpacing.sm),
                    Material(
                      color: c.primary,
                      borderRadius:
                          BorderRadius.circular(AyzrRadii.inner),
                      child: InkWell(
                        onTap: _send,
                        borderRadius:
                            BorderRadius.circular(AyzrRadii.inner),
                        child: Padding(
                          padding: const EdgeInsets.all(11),
                          child: Icon(Icons.send_rounded,
                              size: 20, color: c.onPrimary),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Chat bubble — analyst (own, primary tint) vs subscriber (neutral).
class _ChatBubble extends StatelessWidget {
  const _ChatBubble({required this.message, required this.onRetry});

  final ChatMessageModel message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final mine = message.sender == ChatSender.analyst;
    final failed = message.sendState == MessageSendState.failed;
    return Align(
      alignment: mine
          ? AlignmentDirectional.centerEnd
          : AlignmentDirectional.centerStart,
      child: Container(
        margin: const EdgeInsets.only(bottom: AyzrSpacing.md),
        padding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        constraints: BoxConstraints(
            maxWidth: MediaQuery.sizeOf(context).width * 0.74),
        decoration: BoxDecoration(
          color: mine
              ? c.primary.withValues(alpha: 0.16)
              : c.surfaceSecondary,
          borderRadius: BorderRadiusDirectional.only(
            topStart: const Radius.circular(AyzrRadii.inner + 2),
            topEnd: const Radius.circular(AyzrRadii.inner + 2),
            bottomStart: mine
                ? Radius.circular(AyzrRadii.inner + 2)
                : const Radius.circular(4),
            bottomEnd: mine
                ? const Radius.circular(4)
                : Radius.circular(AyzrRadii.inner + 2),
          ),
          border: Border.all(
              color: failed
                  ? c.danger.withValues(alpha: 0.7)
                  : mine
                      ? c.primary.withValues(alpha: 0.5)
                      : c.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              message.text,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  height: 1.6,
                  color: c.textPrimary),
            ),
            const SizedBox(height: 5),
            Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                if (failed)
                  TextButton.icon(
                    onPressed: onRetry,
                    icon:
                        Icon(Icons.refresh_rounded, size: 14, color: c.danger),
                    label: Text(
                      context.read<LocalizationController>().t(S.retry),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.label,
                          color: c.danger),
                    ),
                    style: TextButton.styleFrom(
                      padding: EdgeInsets.zero,
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                  )
                else if (message.sendState == MessageSendState.sending)
                  SizedBox(
                    width: 11,
                    height: 11,
                    child: CircularProgressIndicator(
                        strokeWidth: 1.6, color: c.textMuted),
                  ),
                if (!failed) const SizedBox(width: 6),
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    Formatters.timeOfDay(message.time),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.label,
                        color: c.textMuted),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
