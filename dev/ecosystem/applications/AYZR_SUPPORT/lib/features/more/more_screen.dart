import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../app.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/config/app_config.dart';
import '../../core/permissions/permissions.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/theme/theme_controller.dart';
import '../../data/repositories/support_repository.dart';
import '../audit/audit_screen.dart';
import '../common/staff_widgets.dart';
import '../financial/financial_screen.dart';
import '../notifications/notifications_screen.dart';
import '../reports/reports_screen.dart';

/// «More» hub — entries appear strictly by permission: Financial Records,
/// Audit Log, Reports, Notifications, account settings. Staff never see
/// links to functions they cannot use.
class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key, required this.onOpenFinancial});

  final VoidCallback onOpenFinancial;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;
    final employee = context.employee;

    return SafeArea(
      bottom: false,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(
            AyzrSpacing.edge, 0, AyzrSpacing.edge, AyzrSpacing.xxxl),
        children: [
          StaffHeader(title: l(S.more)),
          const SizedBox(height: AyzrSpacing.lg),
          if (employee != null)
            SectionCard(
              title: l(S.accountSettings),
              icon: Icons.badge_rounded,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _profileRow(c, employee.name, employee.email,
                      roles: employee.roles.map((r) => r.name).join(' · ')),
                ],
              ),
            ),
          const SizedBox(height: AyzrSpacing.md),
          SectionCard(
            title: l(S.moreActions),
            icon: Icons.widgets_rounded,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (employee?.can(Permission.financialView) ?? false)
                  _entry(c, Icons.account_balance_wallet_rounded,
                      c.success, l(S.financialTitle), l(S.readonlyNotice),
                      onTap: onOpenFinancial),
                if (employee?.can(Permission.auditView) ?? false)
                  _entry(c, Icons.fact_check_rounded, c.warning,
                      l(S.auditTitle), l(S.scopeNotice),
                      onTap: () => _push(context, const AuditScreen())),
                if (employee?.can(Permission.reportsView) ?? false)
                  _entry(c, Icons.leaderboard_rounded, c.cyan,
                      l(S.reportsTitle), l(S.recordedVolumes),
                      onTap: () => _push(context, const ReportsScreen())),
                _entry(c, Icons.notifications_none_rounded, c.primary,
                    l(S.notificationsTitle), l(S.scopeNotice),
                    onTap: () => _push(context, const NotificationsScreen())),
                if (employee?.can(Permission.ticketsReply) ?? false)
                  _entry(c, Icons.live_help_rounded, c.cyan, l(S.support),
                      l(S.internalNoteHint),
                      onTap: () => _push(context, const AuditScreen())),
              ],
            ),
          ),
          const SizedBox(height: AyzrSpacing.md),
          const _SettingsCard(),
          const SizedBox(height: AyzrSpacing.md),
          SectionCard(
            icon: Icons.info_outline_rounded,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('${l(S.aboutSupport)} · ${l(S.version)} 1.0.0',
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption + 0.5,
                        color: c.textMuted)),
                const SizedBox(height: 4),
                Text(
                    '${l(S.serverConnection)}: ${AppConfig.flavor} · ${l(S.idleTimeoutPolicy)} ${AppConfig.idleTimeoutMinutes}m',
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption - 0.5,
                        color: c.textMuted)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _push(BuildContext context, Widget page) {
    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute<void>(builder: (_) => page),
    );
  }

  Widget _profileRow(AyzrColors c, String name, String email,
      {required String roles}) {
    return Row(
      children: [
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: c.primaryGradient,
          ),
          child: const Icon(Icons.person_rounded,
              size: 22, color: Colors.white),
        ),
        const SizedBox(width: AyzrSpacing.md),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(name,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.body,
                      fontWeight: FontWeight.w800,
                      color: c.textPrimary)),
              Text(email,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption,
                      color: c.textMuted)),
              Text(roles,
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.caption - 0.5,
                      color: c.cyan)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _entry(
    AyzrColors c,
    IconData icon,
    Color color,
    String title,
    String subtitle, {
    VoidCallback? onTap,
  }) =>
      Padding(
        padding: const EdgeInsets.only(bottom: AyzrSpacing.md),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(AyzrRadii.inner),
            onTap: onTap,
            child: Container(
              padding: const EdgeInsets.all(AyzrSpacing.md),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.inner),
                color: c.surfaceSecondary,
                border: Border.all(color: c.border),
              ),
              child: Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      color: color.withValues(alpha: 0.13),
                      border:
                          Border.all(color: color.withValues(alpha: 0.5)),
                    ),
                    child: Icon(icon, size: 17, color: color),
                  ),
                  const SizedBox(width: AyzrSpacing.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.bodySm,
                                fontWeight: FontWeight.w800,
                                color: c.textPrimary)),
                        Text(subtitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                                fontFamily: 'AYZR Sans',
                                fontSize: AyzrType.caption - 0.5,
                                color: c.textMuted)),
                      ],
                    ),
                  ),
                  Icon(Icons.chevron_left_rounded,
                      size: 20, color: c.textMuted),
                ],
              ),
            ),
          ),
        ),
      );
}

/// Theme / language / logout card. Theme choice persists via ThemeController;
/// language switches the UI live (Arabic default, English expansion-ready).
class _SettingsCard extends StatelessWidget {
  const _SettingsCard();

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;
    final session = context.read<SessionController>();

    return SectionCard(
      title: l(S.settings),
      icon: Icons.settings_rounded,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Text(l(S.theme),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      fontWeight: FontWeight.w600,
                      color: c.textSecondary)),
              const Spacer(),
              IconButton(
                onPressed: () =>
                    context.read<ThemeController>().setMode(ThemeMode.dark),
                icon: Icon(Icons.dark_mode_rounded,
                    size: 18, color: c.textSecondary),
                tooltip: l(S.darkMode),
              ),
              IconButton(
                onPressed: () =>
                    context.read<ThemeController>().setMode(ThemeMode.light),
                icon: Icon(Icons.light_mode_rounded,
                    size: 18, color: c.warning),
                tooltip: l(S.lightMode),
              ),
            ],
          ),
          const Divider(height: 1, color: Colors.transparent),
          Row(
            children: [
              Text(l(S.language),
                  style: TextStyle(
                      fontFamily: 'AYZR Sans',
                      fontSize: AyzrType.bodySm,
                      fontWeight: FontWeight.w600,
                      color: c.textSecondary)),
              const Spacer(),
              TextButton(
                onPressed: () => context
                    .read<LocalizationController>()
                    .setLocale(const Locale('ar')),
                child: Text(l(S.arabic),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption + 0.5,
                        color: c.cyan)),
              ),
              TextButton(
                onPressed: () => context
                    .read<LocalizationController>()
                    .setLocale(const Locale('en')),
                child: Text(l(S.english),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption + 0.5,
                        color: c.textMuted)),
              ),
            ],
          ),
          const Divider(height: 1, color: Colors.transparent),
          Row(
            children: [
              Expanded(
                child: Text(l(S.logoutConfirm),
                    style: TextStyle(
                        fontFamily: 'AYZR Sans',
                        fontSize: AyzrType.caption + 0.5,
                        color: c.textMuted)),
              ),
              Material(
                color: Colors.transparent,
                borderRadius: BorderRadius.circular(AyzrRadii.button),
                child: InkWell(
                  borderRadius: BorderRadius.circular(AyzrRadii.button),
                  onTap: () => confirmAction(
                    context,
                    title: l(S.logout),
                    body: l(S.logoutConfirm),
                    confirmLabel: l(S.confirm),
                    destructive: true,
                  ).then((ok) {
                    if (ok) session.endSession();
                  }),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 16, vertical: 8),
                    decoration: BoxDecoration(
                      borderRadius:
                          BorderRadius.circular(AyzrRadii.button),
                      color: c.danger.withValues(alpha: 0.14),
                      border: Border.all(
                          color: c.danger.withValues(alpha: 0.6)),
                    ),
                    child: Text(l(S.logout),
                        style: TextStyle(
                            fontFamily: 'AYZR Sans',
                            fontSize: AyzrType.caption + 0.5,
                            fontWeight: FontWeight.w800,
                            color: c.danger)),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
