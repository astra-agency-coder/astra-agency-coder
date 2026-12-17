import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:dio/dio.dart' show MultipartFile;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../core/utils/image_saver.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/api_client.dart';
import '../../core/state/phase.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/common_models.dart';
import 'support_controller.dart';

/// Support hub (U19): tier-priority notice + tickets list + FAB new ticket.
class SupportScreen extends StatelessWidget {
  const SupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final support = context.watch<SupportController>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(title: l.t(S.supportTitle), colors: c),
              Expanded(
                child: support.phase == Phase.loading
                    ? const LoadingState()
                    : support.phase == Phase.error
                        ? ErrorState(
                            onRetry: () =>
                                context.read<SupportController>().loadTickets())
                        : CustomScrollView(
                            physics: const BouncingScrollPhysics(),
                            slivers: [
                              SliverToBoxAdapter(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: AyzrSpacing.edge),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.stretch,
                                    children: [
                                      const SizedBox(height: AyzrSpacing.lg),
                                      Text(
                                        l.t(S.tickets),
                                        style: TextStyle(
                                            fontFamily: 'AYZR Sans',
                                            fontSize:
                                                AyzrType.sectionTitle - 1,
                                            fontWeight: FontWeight.w700,
                                            color: c.textPrimary),
                                      ),
                                      const SizedBox(height: AyzrSpacing.md),
                                    ],
                                  ),
                                ),
                              ),
                              if (support.tickets.isEmpty)
                                const SliverFillRemaining(
                                  hasScrollBody: false,
                                  child: EmptyState(
                                      icon: Icons.confirmation_number_outlined),
                                )
                              else
                                SliverPadding(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: AyzrSpacing.edge),
                                  sliver: SliverList.separated(
                                    itemCount: support.tickets.length,
                                    separatorBuilder: (_, __) =>
                                        const SizedBox(height: AyzrSpacing.sm),
                                    itemBuilder: (context, i) => _TicketRow(
                                        ticket: support.tickets[i]),
                                  ),
                                ),
                              const SliverToBoxAdapter(
                                  child: SizedBox(height: 90)),
                            ],
                          ),
              ),
            ],
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: c.primary,
        foregroundColor: c.onPrimary,
        elevation: 6,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AyzrRadii.inner + 2)),
        onPressed: () => _openNewTicket(context),
        icon: const Icon(Icons.add_rounded),
        label: Text(
          context.read<LocalizationController>().t(S.newTicket),
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.bodySm,
              fontWeight: FontWeight.w700),
        ),
      ),
    );
  }

  void _openNewTicket(BuildContext context) {
    showAppBottomSheet(
      context,
      builder: (_) => const _NewTicketSheet(),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.title, required this.colors});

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

class _TicketRow extends StatelessWidget {
  const _TicketRow({required this.ticket});

  final TicketModel ticket;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final (statusLabel, statusColor) = switch (ticket.status) {
      TicketStatus.open => (l.t(S.ticketOpen), c.primary),
      TicketStatus.answered => (l.t(S.ticketAnswered), c.success),
      TicketStatus.closed => (l.t(S.ticketClosed), c.textMuted),
    };
    return Material(
      color: c.card,
      borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
      child: InkWell(
        borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
        onTap: () => showAppBottomSheet(
          context,
          builder: (_) => _TicketChatSheet(ticket: ticket),
        ),
        child: Container(
          padding: const EdgeInsets.all(AyzrSpacing.md),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
            border: Border.all(color: c.border),
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      ticket.subject,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.bodySm,
                          fontWeight: FontWeight.w700,
                          color: c.textPrimary),
                    ),
                    if (ticket.lastMessage != null &&
                        ticket.lastMessage!.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        ticket.lastMessage!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textMuted),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 10),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.pill),
                  color: statusColor.withValues(alpha: 0.12),
                  border:
                      Border.all(color: statusColor.withValues(alpha: 0.6)),
                ),
                child: Text(
                  statusLabel,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.label + 0.5,
                      fontWeight: FontWeight.w700,
                      color: statusColor),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// New ticket sheet (U20) with sending state.
class _NewTicketSheet extends StatefulWidget {
  const _NewTicketSheet();

  @override
  State<_NewTicketSheet> createState() => _NewTicketSheetState();
}

class _NewTicketSheetState extends State<_NewTicketSheet> {
  final _subject = TextEditingController();
  final _message = TextEditingController();
  XFile? _image;
  bool sending = false;

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery, imageQuality: 80, maxWidth: 1920);
    if (picked != null) setState(() => _image = picked);
  }

  Future<void> _submit() async {
    if (_subject.text.trim().isEmpty || _message.text.trim().isEmpty) return;
    setState(() => sending = true);
    final support = context.read<SupportController>();
    final l = context.read<LocalizationController>();
    try {
      final ticket =
          await support.createTicket(_subject.text.trim(), _message.text.trim());
      // Optional attachment rides on the freshly created ticket.
      if (_image != null) {
        await support.sendImage(ticket.id, '', await _asMultipart(_image!));
      }
      if (!mounted) return;
      Navigator.of(context).pop();
      AppSnackbars.success(context, l.t(S.ticketSent));
    } on AppFailure {
      if (!mounted) return;
      setState(() => sending = false);
      AppSnackbars.error(context, l.t(S.errorGeneric));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    return Padding(
      padding: EdgeInsets.only(
        left: AyzrSpacing.xl,
        right: AyzrSpacing.xl,
        top: AyzrSpacing.md,
        bottom: MediaQuery.viewInsetsOf(context).bottom + AyzrSpacing.xl,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l.t(S.newTicket),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.sectionTitle,
                fontWeight: FontWeight.w700,
                color: c.textPrimary),
          ),
          const SizedBox(height: AyzrSpacing.lg),
          TextField(
            controller: _subject,
            maxLines: 1,
            style: TextStyle(color: c.textPrimary),
            decoration: InputDecoration(
                hintText: l.t(S.ticketSubject),
                hintStyle: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    color: c.textMuted)),
          ),
          const SizedBox(height: AyzrSpacing.md),
          TextField(
            controller: _message,
            maxLines: 4,
            minLines: 3,
            style: TextStyle(color: c.textPrimary),
            decoration: InputDecoration(
                hintText: l.t(S.ticketMessage),
                hintStyle: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    color: c.textMuted)),
          ),
          const SizedBox(height: AyzrSpacing.md),
          _AttachRow(
            colors: c,
            image: _image,
            onPick: _pickImage,
            onClear: _image == null ? null : () => setState(() => _image = null),
          ),
          const SizedBox(height: AyzrSpacing.lg),
          PrimaryButton(
            label: sending ? l.t(S.sending) : l.t(S.send),
            busy: sending,
            onPressed: _submit,
          ),
        ],
      ),
    );
  }
}

/// Attach-image row shared by the new-ticket sheet and the ticket chat.
class _AttachRow extends StatelessWidget {
  const _AttachRow({
    required this.colors,
    required this.image,
    required this.onPick,
    this.onClear,
  });

  final AyzrColors colors;
  final XFile? image;
  final VoidCallback onPick;
  final VoidCallback? onClear;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: colors.surfaceSecondary,
        border: Border.all(color: colors.border),
      ),
      child: Row(
        children: [
          Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(AyzrRadii.inner - 2),
            child: InkWell(
              onTap: onPick,
              borderRadius: BorderRadius.circular(AyzrRadii.inner - 2),
              child: Padding(
                padding: const EdgeInsets.all(6),
                child: Row(
                  children: [
                    Icon(Icons.add_photo_alternate_outlined,
                        size: 20, color: colors.cyan),
                    const SizedBox(width: 8),
                    Text(
                      l.t(S.attachImage),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption,
                          fontWeight: FontWeight.w600,
                          color: colors.textSecondary),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const Spacer(),
          if (image != null) ...[
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: Image.file(File(image!.path),
                  width: 44, height: 44, fit: BoxFit.cover),
            ),
            const SizedBox(width: 6),
            if (onClear != null)
              GestureDetector(
                onTap: onClear,
                child: Icon(Icons.close_rounded, size: 18, color: colors.danger),
              ),
          ],
        ],
      ),
    );
  }
}

Future<MultipartFile> _asMultipart(XFile file) async =>
    MultipartFile.fromBytes(await file.readAsBytes(),
        filename: file.name);

/// Ticket chat sheet (U21): support + user messages, input bar.
class _TicketChatSheet extends StatefulWidget {
  const _TicketChatSheet({required this.ticket});

  final TicketModel ticket;

  @override
  State<_TicketChatSheet> createState() => _TicketChatSheetState();
}

class _TicketChatSheetState extends State<_TicketChatSheet> {
  final _controller = TextEditingController();
  XFile? _image;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context.read<SupportController>().openThread(widget.ticket.id);
      }
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery, imageQuality: 80, maxWidth: 1920);
    if (picked != null) setState(() => _image = picked);
  }

  void _send() {
    final text = _controller.text.trim();
    if (text.isEmpty && _image == null) return;
    _controller.clear();
    final support = context.read<SupportController>();
    if (_image != null) {
      final file = _image!;
      setState(() => _image = null);
      _asMultipart(file).then((mp) =>
          support.sendImage(widget.ticket.id, text, mp, localPreviewPath: file.path));
      return;
    }
    support.sendMessage(widget.ticket.id, text);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final support = context.watch<SupportController>();
    final messages = support.threadOf(widget.ticket.id);
    final height = MediaQuery.sizeOf(context).height * 0.78;

    return SizedBox(
      height: height,
      child: Padding(
        padding: EdgeInsets.only(
          left: AyzrSpacing.lg,
          right: AyzrSpacing.lg,
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: AyzrSpacing.md),
            Text(
              widget.ticket.subject,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.sectionTitle,
                  fontWeight: FontWeight.w700,
                  color: c.textPrimary),
            ),
            const SizedBox(height: AyzrSpacing.sm),
            Divider(color: c.border),
            Expanded(
              child: messages.isEmpty
                  ? const LoadingState(height: 160)
                  : ListView.builder(
                      reverse: true,
                      padding: const EdgeInsets.symmetric(
                          vertical: AyzrSpacing.md),
                      itemCount: messages.length,
                      itemBuilder: (context, i) {
                        final m = messages[messages.length - 1 - i];
                        return _ChatBubble(message: m, analyst: false);
                      },
                    ),
            ),
            Divider(color: c.border),
            if (_image != null) ...[
              const SizedBox(height: AyzrSpacing.xs),
              _AttachRow(
                colors: c,
                image: _image,
                onPick: _pickImage,
                onClear: () => setState(() => _image = null),
              ),
            ],
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AyzrSpacing.sm),
              child: Row(
                children: [
                  Material(
                    color: Colors.transparent,
                    borderRadius: BorderRadius.circular(AyzrRadii.inner),
                    child: InkWell(
                      onTap: _pickImage,
                      borderRadius: BorderRadius.circular(AyzrRadii.inner),
                      child: Padding(
                        padding: const EdgeInsets.all(10),
                        child: Icon(Icons.add_photo_alternate_outlined,
                            size: 22, color: c.cyan),
                      ),
                    ),
                  ),
                  Expanded(
                    child: TextField(
                      controller: _controller,
                      minLines: 1,
                      maxLines: 4,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      style: TextStyle(color: c.textPrimary),
                      decoration: InputDecoration(
                          hintText: l.t(S.writeMessage),
                          hintStyle: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.body,
                              color: c.textMuted)),
                    ),
                  ),
                  const SizedBox(width: AyzrSpacing.sm),
                  _SendPill(onTap: _send, colors: c),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SendPill extends StatelessWidget {
  const _SendPill({required this.onTap, required this.colors});

  final VoidCallback onTap;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: colors.primary,
      borderRadius: BorderRadius.circular(AyzrRadii.inner),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        child: Padding(
          padding: const EdgeInsets.all(11),
          child: Icon(Icons.send_rounded, size: 20, color: colors.onPrimary),
        ),
      ),
    );
  }
}

/// Shared chat bubble (support + VIP chat): user vs other side, RTL aware,
/// time LTR, failed state row.
class _ChatBubble extends StatelessWidget {
  const _ChatBubble({required this.message, required this.analyst});

  final ChatMessageModel message;
  final bool analyst;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final mine = message.sender == ChatSender.user;
    return Align(
      alignment:
          mine ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
      child: Container(
        margin: const EdgeInsets.only(bottom: AyzrSpacing.md),
        padding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        constraints: BoxConstraints(
            maxWidth: MediaQuery.sizeOf(context).width * 0.72),
        decoration: BoxDecoration(
          color: mine
              ? c.primary.withValues(alpha: 0.16)
              : c.surfaceSecondary,
          borderRadius: BorderRadiusDirectional.only(
            topStart: const Radius.circular(AyzrRadii.inner + 2),
            topEnd: const Radius.circular(AyzrRadii.inner + 2),
            bottomStart:
                mine ? Radius.circular(AyzrRadii.inner + 2) : const Radius.circular(4),
            bottomEnd:
                mine ? const Radius.circular(4) : Radius.circular(AyzrRadii.inner + 2),
          ),
          border: Border.all(
              color: mine
                  ? c.primary.withValues(alpha: 0.5)
                  : c.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (message.hasImage) ...[
              MessageImage(url: message.imageUrl!),
              if (message.text.isNotEmpty) const SizedBox(height: 6),
            ],
            if (message.text.isNotEmpty)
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
                if (message.sendState == MessageSendState.sending)
                  Padding(
                    padding: const EdgeInsetsDirectional.only(end: 4),
                    child: SizedBox(
                        width: 10,
                        height: 10,
                        child: CircularProgressIndicator(
                            strokeWidth: 1.6, color: c.textMuted)),
                  ),
                if (message.sendState == MessageSendState.failed) ...[
                  Icon(Icons.error_outline_rounded, size: 12, color: c.danger),
                  const SizedBox(width: 4),
                ],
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


/// Inline image inside a chat bubble with a one-tap download action
/// (browser download on web, gallery save on mobile).
class MessageImage extends StatelessWidget {
  const MessageImage({required this.url});

  final String url;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final isLocal = !url.startsWith('http');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(AyzrRadii.inner - 2),
          child: isLocal
              ? Image.file(File(url),
                  height: 150, fit: BoxFit.cover)
              : CachedNetworkImage(
                  imageUrl: url,
                  height: 150,
                  fit: BoxFit.cover,
                  placeholder: (_, __) => Container(
                    height: 150,
                    color: c.surfaceSecondary,
                    child: Center(
                      child: SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                            strokeWidth: 2, color: c.textMuted),
                      ),
                    ),
                  ),
                  errorWidget: (_, __, ___) => Container(
                    height: 150,
                    color: c.surfaceSecondary,
                    child: Icon(Icons.broken_image_rounded,
                        size: 28, color: c.textMuted),
                  ),
                ),
        ),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton.icon(
            onPressed: () async {
              if (isLocal) return;
              final ok = await saveNetworkImage(url);
              if (!context.mounted) return;
              ok
                  ? AppSnackbars.success(context, l.t(S.savedToGallery))
                  : AppSnackbars.error(context, l.t(S.downloadFailed));
            },
            icon: Icon(Icons.download_rounded, size: 16, color: c.primary),
            label: Text(
              l.t(S.saveImage),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.label,
                  color: c.primary),
            ),
            style: TextButton.styleFrom(
              padding: EdgeInsets.zero,
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            ),
          ),
        ),
      ],
    );
  }
}
