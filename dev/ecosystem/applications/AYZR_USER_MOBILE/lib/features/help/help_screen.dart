import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/state/phase.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/widgets/common_widgets.dart';
import 'help_controller.dart';

/// مركز المساعدة (U24): أسئلة شائعة من CMS + قنوات الدعم + إخلاء المسؤولية.
/// كل المحتوى من الباكند المركزي — لا نصوص مخترعة محلياً.
class HelpScreen extends StatefulWidget {
  const HelpScreen({super.key});

  @override
  State<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends State<HelpScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context
          .read<HelpController>()
          .load(context.read<LocalizationController>().locale.languageCode);
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final help = context.watch<HelpController>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(title: l.t(S.helpTitle), colors: c),
              Expanded(
                child: help.phase == Phase.loading
                    ? const LoadingState()
                    : help.phase == Phase.error
                        ? ErrorState(
                            onRetry: () => context
                                .read<HelpController>()
                                .load(l.locale.languageCode))
                        : ListView(
                            physics: const BouncingScrollPhysics(),
                            padding: const EdgeInsets.fromLTRB(
                                AyzrSpacing.edge,
                                AyzrSpacing.md,
                                AyzrSpacing.edge,
                                90),
                            children: [
                              if (help.channels.isNotEmpty) ...[
                                _SectionTitle(
                                    text: l.t(S.helpChannels), colors: c),
                                const SizedBox(height: AyzrSpacing.sm),
                                ...help.channels.map((ch) => _ChannelTile(
                                      channel: ch,
                                      colors: c,
                                      label: (ch['label'] ?? ch['kind'] ?? '')
                                          .toString(),
                                    )),
                                const SizedBox(height: AyzrSpacing.lg),
                              ],
                              _SectionTitle(text: l.t(S.helpFaq), colors: c),
                              const SizedBox(height: AyzrSpacing.sm),
                              if (help.faq.isEmpty)
                                _EmptyNote(
                                    text: l.t(S.helpEmpty), colors: c)
                              else
                                ...help.faq.map((f) => _FaqTile(
                                      question:
                                          (f['q'] ?? f['question'] ?? '')
                                              .toString(),
                                      answer:
                                          (f['a'] ?? f['answer'] ?? '')
                                              .toString(),
                                      colors: c,
                                    )),
                              if (help.disclaimer.isNotEmpty) ...[
                                const SizedBox(height: AyzrSpacing.lg),
                                _SectionTitle(
                                    text: l.t(S.helpDisclaimer), colors: c),
                                const SizedBox(height: AyzrSpacing.sm),
                                Container(
                                  padding: const EdgeInsets.all(
                                      AyzrSpacing.md),
                                  decoration: BoxDecoration(
                                    color: c.card,
                                    borderRadius: BorderRadius.circular(
                                        AyzrRadii.inner),
                                    border: Border.all(color: c.border),
                                  ),
                                  child: Text(
                                    help.disclaimer,
                                    style: TextStyle(
                                      fontFamily: 'AYZR Sans',
                                      fontSize: AyzrType.bodySm,
                                      height: 1.7,
                                      color: c.textSecondary,
                                    ),
                                  ),
                                ),
                              ],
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

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.text, required this.colors});

  final String text;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) => Text(
        text,
        style: TextStyle(
            fontFamily: 'AYZR Sans',
            fontSize: AyzrType.sectionTitle - 1,
            fontWeight: FontWeight.w700,
            color: colors.textPrimary),
      );
}

class _ChannelTile extends StatelessWidget {
  const _ChannelTile({
    required this.channel,
    required this.colors,
    required this.label,
  });

  final Map<String, dynamic> channel;
  final AyzrColors colors;
  final String label;

  @override
  Widget build(BuildContext context) {
    final url = (channel['url'] ?? '').toString();
    return Padding(
      padding: const EdgeInsets.only(bottom: AyzrSpacing.sm),
      child: Material(
        color: colors.card,
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        child: InkWell(
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          onTap: url.isEmpty
              ? null
              : () => launchUrl(Uri.parse(url),
                  mode: LaunchMode.externalApplication),
          child: Container(
            padding: const EdgeInsets.symmetric(
                horizontal: AyzrSpacing.md, vertical: 14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AyzrRadii.inner),
              border: Border.all(color: colors.border),
            ),
            child: Row(
              children: [
                Icon(Icons.support_agent_rounded,
                    size: 20, color: colors.primary),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    label,
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.body,
                        fontWeight: FontWeight.w600,
                        color: colors.textPrimary),
                  ),
                ),
                Icon(Icons.open_in_new_rounded,
                    size: 16, color: colors.textSecondary),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _FaqTile extends StatelessWidget {
  const _FaqTile({
    required this.question,
    required this.answer,
    required this.colors,
  });

  final String question;
  final String answer;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: AyzrSpacing.sm),
      decoration: BoxDecoration(
        color: colors.card,
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        border: Border.all(color: colors.border),
      ),
      child: Theme(
        data: Theme.of(context)
            .copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(
              horizontal: AyzrSpacing.md, vertical: 2),
          childrenPadding: const EdgeInsets.fromLTRB(
              AyzrSpacing.md, 0, AyzrSpacing.md, AyzrSpacing.md),
          iconColor: colors.primary,
          collapsedIconColor: colors.textSecondary,
          title: Text(
            question,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.body,
                fontWeight: FontWeight.w600,
                color: colors.textPrimary),
          ),
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text(
                answer,
                style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.bodySm,
                  height: 1.7,
                  color: colors.textSecondary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyNote extends StatelessWidget {
  const _EmptyNote({required this.text, required this.colors});

  final String text;
  final AyzrColors colors;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AyzrSpacing.md),
        decoration: BoxDecoration(
          color: colors.card,
          borderRadius: BorderRadius.circular(AyzrRadii.inner),
          border: Border.all(color: colors.border),
        ),
        child: Text(
          text,
          style: TextStyle(
              fontFamily: 'AYZR Sans',
              fontSize: AyzrType.bodySm,
              color: colors.textSecondary),
        ),
      );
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
