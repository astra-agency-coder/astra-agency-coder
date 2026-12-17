import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../auth/auth_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/theme/theme_controller.dart';
import 'settings_controller.dart';

/// Settings (U18): 4 notification toggles, dark/light selection, language
/// selection — instant switching, persisted. NO logout here (spec).
class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final settings = context.watch<SettingsController>();
    final theme = context.watch<ThemeController>();
    final loc = context.watch<LocalizationController>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(title: l.t(S.settingsTitle), colors: c),
              Expanded(
                child: ListView(
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.symmetric(
                      horizontal: AyzrSpacing.edge),
                  children: [
                    const SizedBox(height: AyzrSpacing.lg),
                    _SectionCard(
                      colors: c,
                      title: l.t(S.newRecAlerts),
                      children: [
                        _ToggleRow(
                          icon: Icons.notifications_active_outlined,
                          label: l.t(S.newRecAlerts),
                          value: settings.newRecAlerts,
                          onChanged: (v) => context
                              .read<SettingsController>()
                              .setNewRec(v),
                        ),
                        _ToggleRow(
                          icon: Icons.emoji_events_outlined,
                          label: l.t(S.tpHitAlerts),
                          value: settings.tpHitAlerts,
                          onChanged: (v) => context
                              .read<SettingsController>()
                              .setTpHit(v),
                        ),
                        _ToggleRow(
                          icon: Icons.shield_moon_outlined,
                          label: l.t(S.beSecuredAlerts),
                          value: settings.beSecuredAlerts,
                          onChanged: (v) => context
                              .read<SettingsController>()
                              .setBeSecured(v),
                        ),
                        _ToggleRow(
                          icon: Icons.alternate_email_rounded,
                          label: l.t(S.analystUpdates),
                          value: settings.analystUpdates,
                          onChanged: (v) => context
                              .read<SettingsController>()
                              .setAnalystUpdates(v),
                        ),
                      ],
                    ),
                    const SizedBox(height: AyzrSpacing.lg),
                    // Guest upgrade (أمر التنفيذ قسم 6): ربط حساب دون فقدان البيانات
                    if ((context.watch<AuthController>().user?.isGuest ?? false))
                      _SectionCard(
                        colors: c,
                        title: l.t(S.linkTitle),
                        children: [
                          Text(l.t(S.guestBadge), style: c.caption),
                          const SizedBox(height: AyzrSpacing.md),
                          Text(l.t(S.linkDesc),
                              style: c.caption.copyWith(color: c.textSecondary)),
                          const SizedBox(height: AyzrSpacing.md),
                          Row(children: [
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.person_add_alt_1_rounded,
                                label: l.t(S.linkCreate),
                                selected: false,
                                colors: c,
                                onTap: () => _showLinkDialog(context, l, 'create'),
                              ),
                            ),
                            const SizedBox(width: AyzrSpacing.md),
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.link_rounded,
                                label: l.t(S.linkExisting),
                                selected: false,
                                colors: c,
                                onTap: () => _showLinkDialog(context, l, 'existing'),
                              ),
                            ),
                          ]),
                        ],
                      ),
                    const SizedBox(height: AyzrSpacing.lg),
                    // Theme selection — instant, persisted.
                    _SectionCard(
                      colors: c,
                      title: l.t(S.appearance),
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.dark_mode_outlined,
                                label: l.t(S.darkMode),
                                selected:
                                    theme.mode != ThemeMode.light,
                                colors: c,
                                onTap: () => context
                                    .read<ThemeController>()
                                    .setMode(ThemeMode.dark),
                              ),
                            ),
                            const SizedBox(width: AyzrSpacing.md),
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.light_mode_outlined,
                                label: l.t(S.lightMode),
                                selected:
                                    theme.mode == ThemeMode.light,
                                colors: c,
                                onTap: () => context
                                    .read<ThemeController>()
                                    .setMode(ThemeMode.light),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: AyzrSpacing.lg),
                    // Language selection — instant RTL/LTR switch + account sync.
                    _SectionCard(
                      colors: c,
                      title: l.t(S.language),
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.language_rounded,
                                label: l.t(S.arabic),
                                selected: loc.locale.languageCode == 'ar',
                                colors: c,
                                onTap: () => context
                                    .read<LocalizationController>()
                                    .setLocale(const Locale('ar')),
                              ),
                            ),
                            const SizedBox(width: AyzrSpacing.sm),
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.abc_rounded,
                                label: l.t(S.english),
                                selected: loc.locale.languageCode == 'en',
                                colors: c,
                                onTap: () => context
                                    .read<LocalizationController>()
                                    .setLocale(const Locale('en')),
                              ),
                            ),
                            const SizedBox(width: AyzrSpacing.sm),
                            Expanded(
                              child: _ChoiceTile(
                                icon: Icons.translate_rounded,
                                label: l.t(S.turkish),
                                selected: loc.locale.languageCode == 'tr',
                                colors: c,
                                onTap: () => context
                                    .read<LocalizationController>()
                                    .setLocale(const Locale('tr')),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: AyzrSpacing.md),
                        // حالة المزامنة مع الحساب (صادقة — لا ادعاء نجاح قبل تأكيد الخادم)
                        Row(
                          children: [
                            Icon(
                              loc.syncState == LanguageSyncState.synced
                                  ? Icons.cloud_done_outlined
                                  : loc.syncState == LanguageSyncState.syncing
                                      ? Icons.cloud_sync_outlined
                                      : loc.syncState == LanguageSyncState.pending
                                          ? Icons.cloud_off_outlined
                                          : Icons.cloud_outlined,
                              size: 16,
                              color: loc.syncState == LanguageSyncState.pending
                                  ? c.warn
                                  : c.textSecondary,
                            ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                loc.syncState == LanguageSyncState.synced
                                    ? l.t(S.langSynced)
                                    : loc.syncState == LanguageSyncState.syncing
                                        ? l.t(S.langSyncing)
                                        : loc.syncState == LanguageSyncState.pending
                                            ? l.t(S.langPending)
                                            : '',
                                style: c.caption.copyWith(
                                    color: loc.syncState ==
                                            LanguageSyncState.pending
                                        ? c.warn
                                        : c.textSecondary),
                              ),
                            ),
                            if (loc.syncState ==
                                    LanguageSyncState.pending ||
                                loc.syncState == LanguageSyncState.failed)
                              TextButton(
                                onPressed: () => context
                                    .read<LocalizationController>()
                                    .retryPendingSync(),
                                child: Text(l.t(S.retry)),
                              ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 32),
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

Future<void> _showLinkDialog(
    BuildContext context, LocalizationController l, String mode) async {
  final auth = context.read<AuthController>();
  final u = TextEditingController();
  final p = TextEditingController();
  final n = TextEditingController();
  await showDialog<void>(
    context: context,
    builder: (dctx) => AlertDialog(
      title: Text(l.t(S.linkTitle)),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        TextField(controller: n, decoration: InputDecoration(labelText: l.t(S.fullName)),
            textInputAction: TextInputAction.next),
        TextField(controller: u, decoration: InputDecoration(labelText: l.t(S.username)),
            textInputAction: TextInputAction.next),
        TextField(controller: p, obscureText: true,
            decoration: InputDecoration(labelText: l.t(S.password))),
      ]),
      actions: [
        TextButton(onPressed: () => Navigator.pop(dctx), child: const Text('×')),
        FilledButton(
          onPressed: () async {
            if (u.text.trim().length < 3 || p.text.length < 8) return;
            final ok2 = await auth.linkGuest(
                mode: mode, username: u.text.trim(), password: p.text, name: n.text.trim());
            if (!dctx.mounted) return;
            Navigator.pop(dctx);
            if (ok2) {
              ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(l.t(S.guestLinked))));
            }
          },
          child: Text(mode == 'create' ? l.t(S.linkCreate) : l.t(S.linkExisting)),
        ),
      ],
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

class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.colors,
    required this.title,
    required this.children,
  });

  final AyzrColors colors;
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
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
          Text(
            title,
            style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.bodySm + 0.5,
                fontWeight: FontWeight.w700,
                color: colors.textSecondary),
          ),
          const SizedBox(height: AyzrSpacing.md),
          ...children,
        ],
      ),
    );
  }
}

class _ToggleRow extends StatelessWidget {
  const _ToggleRow({
    required this.icon,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final IconData icon;
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Icon(icon, size: 20, color: c.textSecondary),
          const SizedBox(width: AyzrSpacing.md),
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: AyzrType.body,
                  color: c.textPrimary),
            ),
          ),
          Switch(value: value, onChanged: onChanged, activeColor: c.primary),
        ],
      ),
    );
  }
}

class _ChoiceTile extends StatelessWidget {
  const _ChoiceTile({
    required this.icon,
    required this.label,
    required this.selected,
    required this.colors,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool selected;
  final AyzrColors colors;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected
          ? colors.primary.withValues(alpha: 0.12)
          : colors.surfaceSecondary,
      borderRadius: BorderRadius.circular(AyzrRadii.inner),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AyzrRadii.inner),
        child: Container(
          padding:
              const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.inner),
            border: Border.all(
                color: selected
                    ? colors.primary
                    : colors.border,
                width: selected ? 1.4 : 1),
          ),
          child: Row(
            children: [
              Icon(icon,
                  size: 20,
                  color: selected ? colors.primary : colors.textSecondary),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      fontWeight:
                          selected ? FontWeight.w700 : FontWeight.w500,
                      color: colors.textPrimary),
                ),
              ),
              if (selected)
                Icon(Icons.check_circle_rounded,
                    size: 18, color: colors.primary),
            ],
          ),
        ),
      ),
    );
  }
}
