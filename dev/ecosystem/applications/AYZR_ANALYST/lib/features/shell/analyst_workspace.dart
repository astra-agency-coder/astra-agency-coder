import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/socket_service.dart';
import '../../core/state/phase.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/common_widgets.dart';
import '../../data/models/models.dart';
import '../controllers.dart';
import '../create/create_sheets.dart';
import '../channel/widgets/analyst_signal_card.dart';

/// A01 — Analyst workspace: top actions row, channel card, live feed and the
/// pinned composer. This is a work screen — NO trader bottom navigation.
class AnalystWorkspace extends StatefulWidget {
  const AnalystWorkspace({super.key});

  @override
  State<AnalystWorkspace> createState() => _AnalystWorkspaceState();
}

class _AnalystWorkspaceState extends State<AnalystWorkspace> {
  final _composer = TextEditingController();
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<ChannelController>().load();
      context.read<AnalystAuthController>().ensureLiveConnection();
      context.read<InboxController>().loadConversations();
    });
  }

  @override
  void dispose() {
    _composer.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _send() {
    final text = _composer.text.trim();
    final channel = context.read<ChannelController>();
    final l = context.read<LocalizationController>();
    if (text.isEmpty) {
      AppSnackbars.error(context, l.t(S.messageEmpty));
      return;
    }
    if (text.length > AppConfig.channelMessageMaxLength) return;
    if (!channel.hasAudience) {
      AppSnackbars.error(context, l.t(S.audienceRequired));
      return;
    }
    unawaited(channel.publishMessage(text).then((ok) {
      if (!mounted) return;
      if (ok) {
        _composer.clear();
        AppSnackbars.success(context, l.t(S.messageSent));
      } else {
        AppSnackbars.error(context, l.t(S.errorGeneric));
      }
    }));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final channel = context.watch<ChannelController>();
    final auth = context.watch<AnalystAuthController>();
    final inbox = context.watch<InboxController>();
    final unread = inbox.conversations.fold<int>(0, (s, c2) => s + c2.unreadCount);

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ValueListenableBuilder(
                valueListenable: context.read<SocketService>().statusNotifier,
                builder: (context, status, _) => status == SocketStatus.connected
                    ? const SizedBox.shrink()
                    : _OfflineStrip(colors: c),
              ),
              _TopActions(
                colors: c,
                unread: unread,
                audienceCount: channel.audience.length,
                onCreate: () => showCreateSignalSheet(context),
                onInbox: () => Navigator.of(context, rootNavigator: true)
                    .pushNamed('/inbox'),
                onAi: () => Navigator.of(context, rootNavigator: true)
                    .pushNamed('/ai-analysis'),
                onAudience: () => showAudienceSheet(context),
                onMore: () => _showMoreMenu(context, auth),
              ),
              Expanded(
                child: CustomScrollView(
                  controller: _scroll,
                  physics: const BouncingScrollPhysics(),
                  slivers: [
                    // Channel header is ALWAYS visible (approved A01 anatomy).
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: AyzrSpacing.edge),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const SizedBox(height: AyzrSpacing.md),
                            _ChannelCard(
                                colors: c,
                                channelName: auth.user?.channelName ??
                                    l.t(S.analystChannel),
                                subtitle: auth.user?.channelSubtitle ??
                                    l.t(S.channelSubtitle),
                                audiences: channel.audience),
                            if (!channel.hasAudience) ...[
                              const SizedBox(height: AyzrSpacing.md),
                              _NoAudienceWarning(
                                  colors: c, text: l.t(S.noAudienceWarning)),
                            ],
                            const SizedBox(height: AyzrSpacing.lg),
                          ],
                        ),
                      ),
                    ),
                    // Feed states: loading / error / empty / items.
                    if (channel.phase == Phase.loading &&
                        channel.items.isEmpty)
                      const SliverToBoxAdapter(child: LoadingState())
                    else if (channel.phase == Phase.error &&
                        channel.items.isEmpty)
                      SliverToBoxAdapter(
                        child: ErrorState(
                            onRetry: () =>
                                context.read<ChannelController>().load()),
                      )
                    else if (channel.items.isEmpty)
                      SliverFillRemaining(
                        hasScrollBody: false,
                        child: Builder(builder: (context) {
                          final l = context.read<LocalizationController>();
                          return EmptyState(
                            title: l.t(S.channelEmptyTitle),
                            subtitle: l.t(S.channelEmptySub),
                            icon: Icons.podcasts_rounded,
                          );
                        }),
                      )
                    else
                      SliverPadding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: AyzrSpacing.edge),
                        sliver: SliverList.separated(
                          itemCount: channel.items.length,
                          separatorBuilder: (_, __) =>
                              const SizedBox(height: AyzrSpacing.lg),
                          itemBuilder: (context, i) {
                            final item = channel.items[i];
                            return _FeedEntry(
                              item: item,
                              onOpen: item.isMessage
                                  ? null
                                  : () => Navigator.of(context,
                                          rootNavigator: true)
                                      .pushNamed('/signal-detail',
                                          arguments: item.id),
                            );
                          },
                        ),
                      ),
                    const SliverToBoxAdapter(
                        child: SizedBox(height: AyzrSpacing.lg)),
                  ],
                ),
              ),
              _Composer(
                controller: _composer,
                colors: c,
                hint: '${l.t(S.composerHint)} (${l.t(S.composerLimit)})',
                enabled: channel.hasAudience,
                busy: channel.publishing,
                onSend: _send,
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _showMoreMenu(BuildContext context, AnalystAuthController auth) {
    final l = context.read<LocalizationController>();
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: context.colors.cardElevated,
      shape: const RoundedRectangleBorder(
        borderRadius:
            BorderRadius.vertical(top: Radius.circular(AyzrRadii.sheet)),
      ),
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.all(AyzrSpacing.lg),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: context.colors.primary.withValues(alpha: 0.12),
                      border: Border.all(
                          color: context.colors.primary.withValues(alpha: 0.5)),
                    ),
                    child: Icon(Icons.person_rounded,
                        size: 22, color: context.colors.cyan),
                  ),
                  const SizedBox(width: AyzrSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          auth.user?.name ?? '',
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.body,
                              fontWeight: FontWeight.w700,
                              color: context.colors.textPrimary),
                        ),
                        Text(
                          l.t(S.analystAccount),
                          style: TextStyle(
                              fontFamily: 'AYZR Sans',
                              fontSize: AyzrType.caption,
                              color: context.colors.textMuted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Divider(color: context.colors.border),
            ListTile(
              leading: Icon(Icons.logout_rounded,
                  color: context.colors.danger, size: 22),
              title: Text(
                l.t(S.logout),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontWeight: FontWeight.w600,
                    color: context.colors.danger),
              ),
              onTap: () async {
                Navigator.of(ctx).pop();
                final confirmed = await showAppConfirmDialog(
                  context,
                  title: l.t(S.logoutConfirmTitle),
                  message: l.t(S.logoutConfirmMsg),
                  confirmLabel: l.t(S.logout),
                  danger: true,
                );
                if (confirmed == true && context.mounted) {
                  await auth.logout();
                  if (context.mounted) {
                    Navigator.of(context, rootNavigator: true)
                        .pushNamedAndRemoveUntil('/login', (_) => false);
                  }
                }
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _OfflineStrip extends StatelessWidget {
  const _OfflineStrip({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Material(
      color: colors.dangerContainer,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.wifi_off_rounded, size: 15, color: colors.danger),
            const SizedBox(width: 8),
            Text(
              l.t(S.offline),
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption,
                  fontWeight: FontWeight.w600,
                  color: colors.danger),
            ),
          ],
        ),
      ),
    );
  }
}

/// Top actions row (approved A01): audience + inbox square buttons with
/// badges on the reading-end side, create pill + more menu on the start side.
class _TopActions extends StatelessWidget {
  const _TopActions({
    required this.colors,
    required this.unread,
    required this.audienceCount,
    required this.onCreate,
    required this.onInbox,
    required this.onAudience,
    required this.onMore,
    required this.onAi,
  });

  final AyzrColors colors;
  final int unread;
  final int audienceCount;
  final VoidCallback onCreate;
  final VoidCallback onInbox;
  final VoidCallback onAudience;
  final VoidCallback onMore;
  /// AYZR AI Market Analysis (أمر التنفيذ قسم 10)
  final VoidCallback onAi;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    return Padding(
      padding: const EdgeInsets.fromLTRB(
          AyzrSpacing.edge, AyzrSpacing.md, AyzrSpacing.edge, 0),
      child: Row(
        children: [
          // Create recommendation (primary action).
          Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onCreate,
              borderRadius: BorderRadius.circular(AyzrRadii.button),
              child: Container(
                padding: const EdgeInsets.symmetric(
                    horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.button),
                  gradient: colors.primaryGradient,
                  boxShadow: [
                    BoxShadow(
                        color: colors.glow,
                        blurRadius: 10,
                        offset: const Offset(0, 4)),
                  ],
                ),
                child: Row(
                  children: [
                    Icon(Icons.bolt_rounded, size: 18, color: colors.onPrimary),
                    const SizedBox(width: 6),
                    Text(
                      l.t(S.createRecommendation),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.bodySm,
                          fontWeight: FontWeight.w700,
                          color: colors.onPrimary),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const Spacer(),
            _SquareButton(
              icon: Icons.people_outline_rounded,
              colors: colors,
              badge: audienceCount > 0 ? '$audienceCount' : null,
              badgeColor: colors.warning,
              tooltip: l.t(S.manageAudience),
              onTap: onAudience,
            ),
            const SizedBox(width: AyzrSpacing.sm),
            _SquareButton(
              icon: Icons.chat_bubble_outline_rounded,
              colors: colors,
              badge: unread > 0 ? '$unread' : null,
              badgeColor: colors.danger,
              tooltip: l.t(S.vipInbox),
              onTap: onInbox,
            ),
            const SizedBox(width: AyzrSpacing.sm),
            _SquareButton(
              icon: Icons.auto_awesome_rounded,
              colors: colors,
              tooltip: l.t(S.aiRequest),
              onTap: onAi,
            ),
            const SizedBox(width: AyzrSpacing.sm),
            _SquareButton(
              icon: Icons.more_horiz_rounded,
              colors: colors,
              tooltip: l.t(S.more),
              onTap: onMore,
            ),
          ],
        ),
      );
  }
}

class _SquareButton extends StatelessWidget {
  const _SquareButton({
    required this.icon,
    required this.colors,
    required this.tooltip,
    required this.onTap,
    this.badge,
    this.badgeColor,
  });

  final IconData icon;
  final AyzrColors colors;
  final String tooltip;
  final VoidCallback onTap;
  final String? badge;
  final Color? badgeColor;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Material(
          color: colors.cardElevated,
          borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
            child: Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.inner + 2),
                border: Border.all(color: colors.border),
              ),
              child:
                  Icon(icon, size: 21, color: colors.textSecondary),
            ),
          ),
        ),
        if (badge != null)
          PositionedDirectional(
            top: -7,
            end: -7,
            child: Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: badgeColor,
                borderRadius: BorderRadius.circular(AyzrRadii.pill),
                border: Border.all(color: colors.bgScreen, width: 1.6),
              ),
              constraints:
                  const BoxConstraints(minWidth: 20, minHeight: 20),
              child: Text(
                badge!,
                textDirection: TextDirection.ltr,
                textAlign: TextAlign.center,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: colors.onPrimary),
              ),
            ),
          ),
      ],
    );
  }
}

class _ChannelCard extends StatelessWidget {
  const _ChannelCard({
    required this.colors,
    required this.channelName,
    required this.subtitle,
    required this.audiences,
  });

  final AyzrColors colors;
  final String channelName;
  final String subtitle;
  final List<AudienceSegment> audiences;

  @override
  Widget build(BuildContext context) {
    final l = context.read<LocalizationController>();
    final audLabel = audiences.isEmpty
        ? '—'
        : audiences
            .map((a) => switch (a) {
                  AudienceSegment.free => l.t(S.audienceFree),
                  AudienceSegment.pro => l.t(S.audiencePro),
                  AudienceSegment.vipGold => l.t(S.audienceVipGold),
                })
            .join(' · ');
    return Container(
      padding: const EdgeInsets.all(AyzrSpacing.lg),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.card),
        color: colors.card,
        border: Border.all(color: colors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: colors.primary.withValues(alpha: 0.14),
                  border:
                      Border.all(color: colors.primary.withValues(alpha: 0.6)),
                ),
                child: Icon(Icons.podcasts_rounded, size: 26, color: colors.cyan),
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
                            channelName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.cardTitle + 1,
                                fontWeight: FontWeight.w800,
                                color: colors.textPrimary),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Icon(Icons.verified_rounded,
                            size: 17, color: colors.primary),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.caption,
                          color: colors.textMuted),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AyzrSpacing.md),
          Row(
            children: [
              // Audience chip — tap to edit (spec: تعديل الجمهور).
              Material(
                color: Colors.transparent,
                borderRadius: BorderRadius.circular(AyzrRadii.pill),
                child: InkWell(
                  onTap: () => showAudienceSheet(context),
                  borderRadius: BorderRadius.circular(AyzrRadii.pill),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 14, vertical: 8),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(AyzrRadii.pill),
                      border: Border.all(
                          color: colors.primary.withValues(alpha: 0.7)),
                      color: colors.primary.withValues(alpha: 0.10),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.people_alt_rounded,
                            size: 15, color: colors.primary),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            '${l.t(S.to)} $audLabel',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                fontWeight: FontWeight.w700,
                                color: colors.textPrimary),
                          ),
                        ),
                        const SizedBox(width: 6),
                        Icon(Icons.edit_rounded,
                            size: 13, color: colors.primary),
                      ],
                    ),
                  ),
                ),
              ),
              const Spacer(),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(AyzrRadii.pill),
                  border:
                      Border.all(color: colors.success.withValues(alpha: 0.6)),
                  color: colors.successContainer,
                ),
                child: Row(
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: BoxDecoration(
                          shape: BoxShape.circle, color: colors.success),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      l.t(S.live),
                      style: TextStyle(
                          fontFamily: 'AYZR Sans',
                          fontSize: AyzrType.label + 0.5,
                          fontWeight: FontWeight.w700,
                          color: colors.success),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _NoAudienceWarning extends StatelessWidget {
  const _NoAudienceWarning({required this.colors, required this.text});

  final AyzrColors colors;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding:
          const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        color: colors.warningContainer,
        border: Border.all(color: colors.warning.withValues(alpha: 0.55)),
      ),
      child: Row(
        children: [
          Icon(Icons.warning_amber_rounded, size: 18, color: colors.warning),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  fontWeight: FontWeight.w600,
                  color: colors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
}

/// Feed entry: "To: audience + time" separator + message bubble or signal card
/// (approved A01). Newest at the bottom (list order = server order).
class _FeedEntry extends StatelessWidget {
  const _FeedEntry({required this.item, this.onOpen});

  final ChannelItem item;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final audLabel = item.audiences.isEmpty
        ? l.t(S.everyone)
        : item.audiences
            .map((a) => switch (a) {
                  AudienceSegment.free => l.t(S.audienceFree),
                  AudienceSegment.pro => l.t(S.audiencePro),
                  AudienceSegment.vipGold => l.t(S.audienceVipGold),
                })
            .join(' · ');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // "To: audience" + time (RTL start side).
        Row(
          children: [
            Text(
              '${l.t(S.to)} ',
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption,
                  color: c.textMuted),
            ),
            Text(
              audLabel,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.caption,
                  fontWeight: FontWeight.w700,
                  color: c.primary),
            ),
            const Spacer(),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                Formatters.timeOfDay(item.createdAt),
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    fontWeight: FontWeight.w600,
                    color: c.textMuted),
              ),
            ),
          ],
        ),
        const SizedBox(height: AyzrSpacing.sm),
        if (item.isMessage)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              constraints: BoxConstraints(
                  maxWidth: MediaQuery.sizeOf(context).width * 0.8),
              decoration: BoxDecoration(
                color: c.card,
                borderRadius: BorderRadiusDirectional.only(
                  topStart: const Radius.circular(AyzrRadii.inner + 2),
                  topEnd: const Radius.circular(AyzrRadii.inner + 2),
                  bottomStart: const Radius.circular(4),
                  bottomEnd: Radius.circular(AyzrRadii.inner + 2),
                ),
                border: Border.all(color: c.border),
              ),
              child: Text(
                item.text ?? '',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.body,
                    height: 1.7,
                    color: c.textPrimary),
              ),
            ),
          )
        else
          GestureDetector(
            onTap: onOpen,
            child: AnalystSignalCard(rec: item.recommendation!),
          ),
        if (!item.isMessage) ...[
          const SizedBox(height: AyzrSpacing.sm),
          Center(
            child: Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                '${item.recommendation!.likes} ${l.t(S.liked)} • ${item.recommendation!.registrations} ${l.t(S.likesRegisteredLine).split('•').last.trim()}',
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.caption,
                    color: c.textMuted),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// Pinned composer (A01): message field (≤4000) + circular gradient send FAB.
class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.colors,
    required this.hint,
    required this.enabled,
    required this.busy,
    required this.onSend,
  });

  final TextEditingController controller;
  final AyzrColors colors;
  final String hint;
  final bool enabled;
  final bool busy;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.only(
        left: AyzrSpacing.edge,
        right: AyzrSpacing.edge,
        top: AyzrSpacing.sm,
        bottom: AyzrSpacing.md +
            MediaQuery.paddingOf(context).bottom * 0.4,
      ),
      decoration: BoxDecoration(
        color: colors.bgScreen,
        border: Border(top: BorderSide(color: colors.border)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: TextField(
              controller: controller,
              minLines: 1,
              maxLines: 4,
              maxLength: AppConfig.channelMessageMaxLength,
              enabled: enabled,
              textInputAction: TextInputAction.send,
              onSubmitted: (_) => onSend(),
              style: TextStyle(color: colors.textPrimary),
              buildCounter: (context,
                      {required currentLength,
                      required isFocused,
                      maxLength}) =>
                  null,
              decoration: InputDecoration(
                hintText: hint,
                hintStyle: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.bodySm,
                    color: colors.textMuted),
              ),
            ),
          ),
          const SizedBox(width: AyzrSpacing.md),
          // Circular gradient send button (approved A01).
          GestureDetector(
            onTap: enabled && !busy ? onSend : null,
            child: Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient:
                    enabled && !busy ? colors.primaryGradient : null,
                color: enabled && !busy ? null : colors.surfaceSecondary,
                border: enabled && !busy
                    ? null
                    : Border.all(color: colors.border),
                boxShadow: enabled && !busy
                    ? [
                        BoxShadow(
                            color: colors.glow,
                            blurRadius: 12,
                            offset: const Offset(0, 4)),
                      ]
                    : null,
              ),
              child: Center(
                child: busy
                    ? SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                            strokeWidth: 2.2, color: colors.onPrimary))
                    : Icon(Icons.send_rounded,
                        size: 22,
                        color: enabled
                            ? colors.onPrimary
                            : colors.textMuted),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
