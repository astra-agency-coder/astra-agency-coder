import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/ayzr_theme.dart';
import '../../providers/account_provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/home_provider.dart';
import '../../providers/signals_provider.dart';
import '../../widgets/tier_badge.dart';
import '../account/account_screen.dart';
import '../broadcasts/broadcasts_screen.dart';
import '../home/home_screen.dart';
import '../reports/daily_report_screen.dart';
import '../settings/settings_screen.dart';
import '../signals/signals_feed_screen.dart';

/// The approved 5-tab shell: Home / Signals / Broadcasts / Report / Account.
class HomeShell extends ConsumerStatefulWidget {
  const HomeShell({super.key});

  @override
  ConsumerState<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends ConsumerState<HomeShell> {
  int _index = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(signalsProvider.notifier).load();
      ref.read(homeProvider.notifier).loadAll();
      ref.read(broadcastsProvider.notifier).load();
      ref.read(accountProvider.notifier).loadLedger();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final auth = ref.watch(authProvider);
    final pages = const [
      HomeScreen(),
      SignalsFeedScreen(),
      BroadcastsScreen(),
      DailyReportScreen(),
      AccountScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'AYZR',
              style: TextStyle(
                color: AyzrColors.goldBright,
                fontWeight: FontWeight.w900,
                letterSpacing: 2,
              ),
            ),
            const SizedBox(width: 10),
            TierBadge(tier: auth.user?.tier ?? 'FREE', compact: true),
          ],
        ),
        actions: [
          IconButton(
            tooltip: l.settingsTitle,
            icon: const Icon(Icons.settings_rounded, size: 21),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const SettingsScreen()),
            ),
          ),
        ],
      ),
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _index,
        onTap: (i) => setState(() => _index = i),
        items: [
          BottomNavigationBarItem(icon: const Icon(Icons.home_rounded), label: l.navHome),
          BottomNavigationBarItem(
              icon: const Icon(Icons.bolt_rounded), label: l.navSignals),
          BottomNavigationBarItem(
              icon: const Icon(Icons.campaign_rounded), label: l.navBroadcasts),
          BottomNavigationBarItem(
              icon: const Icon(Icons.picture_as_pdf_rounded), label: l.navReport),
          BottomNavigationBarItem(
              icon: const Icon(Icons.person_rounded), label: l.navAccount),
        ],
      ),
    );
  }
}
