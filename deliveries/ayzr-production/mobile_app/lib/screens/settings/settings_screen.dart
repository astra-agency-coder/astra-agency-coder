import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../models/models.dart';
import '../../providers/auth_provider.dart';

/// Notifications & Theme center (04 reference, screen 10): granular
/// per-event notification toggles, instant AR/EN switch, dark/light mode.
class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      // Ensure latest prefs are pulled once.
      ref.read(authProvider.notifier).refreshProfile();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final auth = ref.watch(authProvider);
    final settings = ref.watch(settingsProvider);
    final prefs = auth.prefs ?? NotificationPrefs();
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final muted = isDark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;

    return Scaffold(
      appBar: AppBar(title: Text(l.settingsTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _sectionTitle(context, l.customAlerts),
          const SizedBox(height: 8),
          _toggleCard(
            isDark,
            icon: Icons.bolt_rounded,
            label: l.notifyNewSignals,
            value: prefs.notifyNewSignals,
            onChanged: (v) => _updatePref(notifyNewSignals: v),
          ),
          _toggleCard(
            isDark,
            icon: Icons.emoji_events_rounded,
            label: l.notifyTpHits,
            value: prefs.notifyTpHits,
            onChanged: (v) => _updatePref(notifyTpHits: v),
          ),
          _toggleCard(
            isDark,
            icon: Icons.shield_rounded,
            label: l.notifyBreakEven,
            value: prefs.notifyBreakEven,
            onChanged: (v) => _updatePref(notifyBreakEven: v),
          ),
          _toggleCard(
            isDark,
            icon: Icons.picture_as_pdf_rounded,
            label: l.notifyDailyReports,
            value: prefs.notifyDailyReports,
            onChanged: (v) => _updatePref(notifyDailyReports: v),
          ),
          _toggleCard(
            isDark,
            icon: Icons.campaign_rounded,
            label: l.notifyBroadcasts,
            value: prefs.notifyAnalystBroadcasts,
            onChanged: (v) => _updatePref(notifyAnalystBroadcasts: v),
          ),

          const SizedBox(height: 18),
          _sectionTitle(context, l.theme),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(6),
            decoration: _cardDecoration(isDark),
            child: Row(
              children: [
                Expanded(
                  child: _themeOption(
                    context,
                    icon: Icons.dark_mode_rounded,
                    label: l.darkElegance,
                    selected: settings.themeMode == 'dark',
                    onTap: () => ref.read(settingsProvider.notifier).setTheme('dark'),
                  ),
                ),
                Expanded(
                  child: _themeOption(
                    context,
                    icon: Icons.light_mode_rounded,
                    label: l.lightMode,
                    selected: settings.themeMode == 'light',
                    onTap: () => ref.read(settingsProvider.notifier).setTheme('light'),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 18),
          _sectionTitle(context, l.language),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(6),
            decoration: _cardDecoration(isDark),
            child: Row(
              children: [
                Expanded(
                  child: _langOption(
                    context,
                    label: l.arabic,
                    selected: settings.localeCode == 'ar',
                    onTap: () => ref.read(settingsProvider.notifier).setLocale('ar'),
                  ),
                ),
                Expanded(
                  child: _langOption(
                    context,
                    label: l.english,
                    selected: settings.localeCode == 'en',
                    onTap: () => ref.read(settingsProvider.notifier).setLocale('en'),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 18),
          Center(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.lock_rounded, size: 13, color: muted),
                const SizedBox(width: 6),
                Text(l.copyProtected, style: TextStyle(fontSize: 10.5, color: muted)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _updatePref({
    bool? notifyNewSignals,
    bool? notifyTpHits,
    bool? notifyBreakEven,
    bool? notifyDailyReports,
    bool? notifyAnalystBroadcasts,
  }) {
    final auth = ref.read(authProvider);
    final prefs = (auth.prefs ?? NotificationPrefs()).copyWith(
      notifyNewSignals: notifyNewSignals,
      notifyTpHits: notifyTpHits,
      notifyBreakEven: notifyBreakEven,
      notifyDailyReports: notifyDailyReports,
      notifyAnalystBroadcasts: notifyAnalystBroadcasts,
    );
    ref.read(authProvider.notifier).updateNotificationPref(prefs);
  }

  Widget _sectionTitle(BuildContext context, String title) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w900)),
      );

  BoxDecoration _cardDecoration(bool isDark) => BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: isDark ? AyzrColors.glassDark : AyzrColors.cardLight,
        border: Border.all(
          color: isDark ? Colors.white.withValues(alpha: 0.07) : Colors.black.withValues(alpha: 0.06),
        ),
      );

  Widget _toggleCard(
    bool isDark, {
    required IconData icon,
    required String label,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: _cardDecoration(isDark),
      child: SwitchListTile.adaptive(
        value: value,
        onChanged: onChanged,
        activeColor: AyzrColors.goldBright,
        contentPadding: EdgeInsets.zero,
        secondary: Icon(icon, size: 20, color: AyzrColors.goldBright),
        title: Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
      ),
    );
  }

  Widget _themeOption(BuildContext context,
      {required IconData icon, required String label, required bool selected, required VoidCallback onTap}) {
    final color = selected ? AyzrColors.goldBright : Theme.of(context).brightness == Brightness.dark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        margin: const EdgeInsets.all(4),
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: selected ? AyzrColors.gold.withValues(alpha: 0.14) : Colors.transparent,
          border: Border.all(color: selected ? AyzrColors.gold.withValues(alpha: 0.6) : Colors.transparent),
        ),
        child: Column(
          children: [
            Icon(icon, color: color, size: 20),
            const SizedBox(height: 5),
            Text(label, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: color)),
          ],
        ),
      ),
    );
  }

  Widget _langOption(BuildContext context,
      {required String label, required bool selected, required VoidCallback onTap}) {
    final color = selected ? AyzrColors.goldBright : Theme.of(context).brightness == Brightness.dark ? AyzrColors.textMutedDark : AyzrColors.textMutedLight;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        margin: const EdgeInsets.all(4),
        padding: const EdgeInsets.symmetric(vertical: 13),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: selected ? AyzrColors.gold.withValues(alpha: 0.14) : Colors.transparent,
          border: Border.all(color: selected ? AyzrColors.gold.withValues(alpha: 0.6) : Colors.transparent),
        ),
        child: Center(
          child: Text(label, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: color)),
        ),
      ),
    );
  }
}

extension on NotificationPrefs {
  NotificationPrefs copyWith({
    bool? notifyNewSignals,
    bool? notifyTpHits,
    bool? notifyBreakEven,
    bool? notifyDailyReports,
    bool? notifyAnalystBroadcasts,
  }) =>
      NotificationPrefs(
        notifyNewSignals: notifyNewSignals ?? this.notifyNewSignals,
        notifyTpHits: notifyTpHits ?? this.notifyTpHits,
        notifyBreakEven: notifyBreakEven ?? this.notifyBreakEven,
        notifyDailyReports: notifyDailyReports ?? this.notifyDailyReports,
        notifyAnalystBroadcasts: notifyAnalystBroadcasts ?? this.notifyAnalystBroadcasts,
      );
}
