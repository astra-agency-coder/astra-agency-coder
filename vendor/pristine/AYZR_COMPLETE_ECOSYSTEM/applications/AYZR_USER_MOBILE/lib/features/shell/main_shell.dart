import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/l10n/app_strings.dart';
import '../../core/l10n/localization_controller.dart';
import '../../core/network/socket_service.dart';
import '../../core/theme/design_tokens.dart';
import '../../core/widgets/curved_bottom_nav.dart';
import '../community/community_controller.dart';
import '../community/community_screen.dart';
import '../home/home_controller.dart';
import '../home/home_screen.dart';
import '../profile/profile_screen.dart';
import '../settings/settings_controller.dart';
import '../signals/signals_controller.dart';
import '../signals/signals_feed_screen.dart';

/// Main shell: 4 tabs (Home / Signals / Community / Account) kept alive in an
/// IndexedStack so tab state and scroll positions survive switches; the
/// CurvedBottomNav is owned here so its visibility persists across pages
/// (spec 4.4: يحافظ على حالته عند التنقل بين الصفحات).
class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  final NavVisibilityController _nav = NavVisibilityController();
  int _index = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      // Bootstrap feature data once the shell is visible.
      context.read<HomeController>().load();
      context.read<SignalsController>().load();
      context.read<CommunityController>().load();
      context.read<ProfileController>().load();
      context.read<SettingsController>().load();
    });
  }

  @override
  void dispose() {
    _nav.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final socket = context.watch<SocketService>();

    final pages = [
      HomeScreen(navController: _nav),
      SignalsFeedScreen(navController: _nav),
      CommunityScreen(navController: _nav),
      ProfileScreen(navController: _nav),
    ];

    return Scaffold(
      resizeToAvoidBottomInset: true,
      // Match the gradient's end color so the area behind the bottom nav and
      // below the last content section blends in — no black gap in either
      // theme (dark ends on bgBase, light on the gradient's light end).
      backgroundColor: c.isDark
          ? const Color(0xFF070B14)
          : const Color(0xFFE8EEF7),
      body: Container(
        decoration: BoxDecoration(gradient: c.screenGradient),
        child: Column(
          children: [
            ValueListenableBuilder(
              valueListenable: socket.statusNotifier,
              builder: (context, status, _) => status == SocketStatus.connected
                  ? const SizedBox.shrink()
                  : _OfflineStrip(colors: c),
            ),
            Expanded(
              child: IndexedStack(
                index: _index,
                children: pages,
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar:
          CurvedBottomNav(
        controller: _nav,
        currentIndex: _index,
        onTap: (i) {
          setState(() => _index = i);
          _nav.forceShow();
        },
      ),
    );
  }
}

class _OfflineStrip extends StatelessWidget {
  const _OfflineStrip({required this.colors});

  final AyzrColors colors;

  @override
  Widget build(BuildContext context) {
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
              context.read<LocalizationController>().t(S.offline),
              style: TextStyle(
                fontFamily: 'AYZR Sans',
                fontSize: AyzrType.caption,
                fontWeight: FontWeight.w600,
                color: colors.danger,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
