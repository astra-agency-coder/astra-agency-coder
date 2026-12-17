import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/config/app_config.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/theme/design_tokens.dart';
import '../dashboard/dashboard_screen.dart';
import '../financial/financial_screen.dart';
import '../more/more_screen.dart';
import '../subscriptions/subscriptions_screen.dart';
import '../tickets/tickets_screen.dart';
import '../users/users_screen.dart';

/// Bottom-tab navigation for the staff console:
/// Home · Support · Users · Subscriptions · More.
/// The «More» hub lists Financial Records, Audit Log, Reports, Notifications
/// and account settings — every entry filtered by the employee's permissions.
class SupportShell extends StatefulWidget {
  const SupportShell({super.key});

  @override
  State<SupportShell> createState() => _SupportShellState();
}

class _SupportShellState extends State<SupportShell> {
  int _index = 0;

  @override
  void initState() {
    super.initState();
    // Reference-flavor deep-link preview: ?tab=0..4 opens the tab directly.
    if (AppConfig.flavor == 'local-reference') {
      final t =
          int.tryParse(Uri.base.queryParameters['tab'] ?? '') ?? 0;
      if (t >= 0 && t <= 4) _index = t;
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.t;

    final pages = <Widget>[
      const DashboardScreen(),
      const TicketsScreen(),
      const UsersScreen(),
      const SubscriptionsScreen(),
      MoreScreen(
        onOpenFinancial: () => _push(context, const FinancialScreen()),
      ),
    ];

    return Scaffold(
      backgroundColor: c.bgBase,
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: c.navSurface,
          border: Border(top: BorderSide(color: c.navStroke)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(
              children: [
                _tab(icon: Icons.dashboard_rounded, label: l(S.home), i: 0),
                _tab(icon: Icons.live_help_rounded, label: l(S.support), i: 1),
                _tab(icon: Icons.people_alt_rounded, label: l(S.users), i: 2),
                _tab(
                    icon: Icons.workspace_premium_rounded,
                    label: l(S.subscriptions),
                    i: 3),
                _tab(icon: Icons.menu_rounded, label: l(S.more), i: 4),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _push(BuildContext context, Widget page) {
    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute<void>(builder: (_) => page),
    );
  }

  Widget _tab({
    required IconData icon,
    required String label,
    required int i,
  }) {
    final c = context.colors;
    final selected = _index == i;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _index = i),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 44,
              height: 30,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(AyzrRadii.pill),
                color: selected
                    ? c.primary.withValues(alpha: 0.16)
                    : Colors.transparent,
                border: Border.all(
                    color: selected
                        ? c.primary.withValues(alpha: 0.7)
                        : Colors.transparent),
              ),
              child: Icon(icon,
                  size: 18,
                  color: selected ? c.cyan : c.textMuted),
            ),
            const SizedBox(height: 3),
            Text(label,
                style: TextStyle(
                    fontFamily: 'AYZR Sans',
                    fontSize: AyzrType.label,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    color: selected ? c.textPrimary : c.textMuted)),
          ],
        ),
      ),
    );
  }
}
