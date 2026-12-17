import 'dart:io';

import 'package:dio/dio.dart' show MultipartFile;
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/common_models.dart';
import '../../core/state/phase.dart';
import '../support/support_controller.dart' show VipChatController;
import '../support/support_screen.dart' show MessageImage;

/// VIP analyst chat (U22/U23): header with refresh, message bubbles (user /
/// analyst) with correct RTL/LTR directions, empty state, multi-line input.
/// Text only — attachments/voice are explicitly out of scope.
class VipChatScreen extends StatefulWidget {
  const VipChatScreen({super.key});

  @override
  State<VipChatScreen> createState() => _VipChatScreenState();
}

class _VipChatScreenState extends State<VipChatScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  XFile? _image;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<VipChatController>().load();
    });
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery, imageQuality: 80, maxWidth: 1920);
    if (picked != null) setState(() => _image = picked);
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty && _image == null) return;
    _input.clear();
    final chat = context.read<VipChatController>();
    if (_image != null) {
      final file = _image!;
      setState(() => _image = null);
      final mp =
          await MultipartFile.fromBytes(await file.readAsBytes(), filename: file.name);
      await chat.sendImage(text, mp, localPreviewPath: file.path);
      return;
    }
    chat.send(text);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(
          0,
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final chat = context.watch<VipChatController>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(
                title: l.t(S.vipChatTitle),
                subtitle: l.t(S.analystRole),
                colors: c,
                onRefresh: chat.phase == Phase.loading
                    ? null
                    : () => context.read<VipChatController>().load(),
              ),
              Expanded(
                child: chat.phase == Phase.loading
                    ? const LoadingState()
                    : chat.phase == Phase.error
                        ? ErrorState(
                            onRetry: () =>
                                context.read<VipChatController>().load())
                        : chat.messages.isEmpty
                            ? _EmptyChat(colors: c)
                            : ListView.builder(
                                controller: _scroll,
                                reverse: true,
                                physics: const BouncingScrollPhysics(),
                                padding: const EdgeInsets.symmetric(
                                    horizontal: AyzrSpacing.edge,
                                    vertical: AyzrSpacing.lg),
                                itemCount: chat.messages.length,
                                itemBuilder: (context, i) {
                                  final m =
                                      chat.messages[chat.messages.length - 1 - i];
                                  return _MessageBubble(
                                    message: m,
                                    onRetry: () => context
                                        .read<VipChatController>()
                                        .retry(m),
                                  );
                                },
                              ),
              ),
              Divider(color: c.border),
              if (_image != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                      AyzrSpacing.edge, AyzrSpacing.xs, AyzrSpacing.edge, 0),
                  child: Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: Image.file(File(_image!.path),
                            width: 44, height: 44, fit: BoxFit.cover),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        l.t(S.attachImage),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption,
                            color: c.textSecondary),
                      ),
                      const Spacer(),
                      GestureDetector(
                        onTap: () => setState(() => _image = null),
                        child: Icon(Icons.close_rounded,
                            size: 18, color: c.danger),
                      ),
                    ],
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(
                    AyzrSpacing.edge, AyzrSpacing.sm, AyzrSpacing.edge, AyzrSpacing.md),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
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
                      borderRadius: BorderRadius.circular(AyzrRadii.inner),
                      child: InkWell(
                        onTap: _send,
                        borderRadius: BorderRadius.circular(AyzrRadii.inner),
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

class _Header extends StatelessWidget {
  const _Header({
    required this.title,
    required this.subtitle,
    required this.colors,
    required this.onRefresh,
  });

  final String title;
  final String subtitle;
  final AyzrColors colors;
  final VoidCallback? onRefresh;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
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
          Column(
            children: [
              Text(
                title,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.screenTitle - 2,
                    fontWeight: FontWeight.w700,
                    color: colors.textPrimary),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    color: colors.textMuted),
              ),
            ],
          ),
          const Spacer(),
          Material(
            color: Colors.transparent,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AyzrRadii.inner),
              side: BorderSide(color: colors.border),
            ),
            child: InkWell(
              onTap: onRefresh,
              customBorder: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
              ),
              child: Tooltip(
                message: l.t(S.refresh),
                child: const Padding(
                  padding: EdgeInsets.all(10),
                  child: Icon(Icons.refresh_rounded, size: 20),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EmptyChat extends StatelessWidget {
  const _EmptyChat({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: colors.primary.withValues(alpha: 0.1),
              border: Border.all(color: colors.primary.withValues(alpha: 0.5)),
            ),
            child: Icon(Icons.chat_bubble_outline_rounded,
                size: 30, color: colors.cyan),
          ),
          const SizedBox(height: AyzrSpacing.lg),
          Text(
            l.t(S.noMessagesYet),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.body,
                fontWeight: FontWeight.w700,
                color: colors.textSecondary),
          ),
          const SizedBox(height: 6),
          Text(
            l.t(S.startConversation),
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                color: colors.textMuted),
          ),
        ],
      ),
    );
  }
}

class _MessageBubble extends StatelessWidget {
  const _MessageBubble({required this.message, required this.onRetry});

  final ChatMessageModel message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final mine = message.sender == ChatSender.user;
    final failed = message.sendState == MessageSendState.failed;
    return Align(
      alignment:
          mine ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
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
            bottomStart:
                mine ? Radius.circular(AyzrRadii.inner + 2) : const Radius.circular(4),
            bottomEnd:
                mine ? const Radius.circular(4) : Radius.circular(AyzrRadii.inner + 2),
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
                if (failed)
                  TextButton.icon(
                    onPressed: onRetry,
                    icon: Icon(Icons.refresh_rounded,
                        size: 14, color: c.danger),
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
