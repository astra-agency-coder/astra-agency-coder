import 'dart:ui';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../l10n/app_strings.dart';
import '../l10n/localization_controller.dart';
import '../theme/design_tokens.dart';

/// Hide/show state machine of the floating dock. Wired to every scrollable
/// content page through [NavScrollHideMixin] — the bar slides out on
/// scroll-down and returns on scroll-up without layout jumps (spec 4.4).
class NavVisibilityController extends ChangeNotifier {
  bool visible = true;
  bool keyboardVisible = false;

  void onScroll(double directionDelta) {
    // Positive delta = finger moved down = content scrolled up = show bar.
    if (directionDelta > 0 && !visible) {
      visible = true;
      notifyListeners();
    } else if (directionDelta < 0 && visible) {
      visible = false;
      notifyListeners();
    }
  }

  void setKeyboard(bool visible) {
    if (keyboardVisible == visible) return;
    keyboardVisible = visible;
    notifyListeners();
  }

  void forceShow() {
    if (!visible) {
      visible = true;
      notifyListeners();
    }
  }
}

/// Mixin for any scroll controller: converts scroll deltas into
/// [NavVisibilityController] updates. Thresholds avoid flicker on micro
/// scrolls; the bar never hides while at the very top.
mixin NavScrollHideMixin<T extends StatefulWidget> on State<T> {
  NavVisibilityController get navController;

  ScrollController get scrollController => _scroll;
  final ScrollController _scroll = ScrollController();
  double _lastOffset = 0;

  static const double _hideThreshold = 24;
  static const double _showThreshold = 8;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        navController.setKeyboard(
            MediaQuery.viewInsetsOf(context).bottom > 0);
      }
    });
  }

  void _onScroll() {
    final offset = _scroll.offset;
    final delta = offset - _lastOffset;
    final atTop = offset <= 4;
    if (atTop) {
      navController.forceShow();
    } else if (delta > _hideThreshold) {
      navController.onScroll(1);
      _lastOffset = offset;
    } else if (delta < -_showThreshold) {
      navController.onScroll(-1);
      _lastOffset = offset;
    } else if ((offset - _lastOffset).abs() > _showThreshold) {
      _lastOffset = offset;
    }
  }

  @override
  void dispose() {
    _scroll.removeListener(_onScroll);
    _scroll.dispose();
    super.dispose();
  }
}

/// AYZR identity bottom dock — Floating Curved Dock (NAV_01..08):
/// - detached pill with soft side curvature + top arch light line
/// - 2-layer material: surface + hairline stroke + active glow
/// - active tab: raised capsule (12px radius) with horizontal Cyan→Blue
///   gradient + Glow-6
/// - hides on scroll-down, returns on scroll-up; drops fully when keyboard
///   opens; respects Safe Area; state kept across tab switches (one
///   controller owned by the shell).
class CurvedBottomNav extends StatelessWidget {
  const CurvedBottomNav({
    super.key,
    required this.controller,
    required this.currentIndex,
    required this.onTap,
  });

  final NavVisibilityController controller;
  final int currentIndex;
  final ValueChanged<int> onTap;

  static const int tabsCount = 4;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final l = context.read<LocalizationController>();
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    // RTL reading order: home → signals → community → account.
    final tabs = _tabDefs(l);

    return ValueListenableBuilder<bool>(
      valueListenable: _VisibleNotifier(controller),
      builder: (context, visible, _) {
        final keyboard = controller.keyboardVisible;
        final shown = visible && !keyboard;
        return AnimatedSlide(
          duration: AyzrDurations.navSlide,
          curve: Curves.easeOut,
          offset: Offset(0, shown ? 0 : 1.35),
          child: AnimatedOpacity(
            duration: AyzrDurations.navSlide,
            curve: Curves.easeOut,
            opacity: shown ? 1 : 0,
            child: Padding(
              padding: EdgeInsets.only(
                left: AyzrSpacing.lg,
                right: AyzrSpacing.lg,
                bottom: AyzrSpacing.lg + bottomSafe * 0.4,
              ),
              child: _DockBody(
                colors: c,
                labels: tabs.map((t) => t.label).toList(),
                icons: tabs.map((t) => t.icon).toList(),
                currentIndex: currentIndex,
                onTap: onTap,
              ),
            ),
          ),
        );
      },
    );
  }

  List<_TabDef> _tabDefs(LocalizationController l) => [
        _TabDef(l.t(S.homeTab), Icons.home_outlined),
        _TabDef(l.t(S.signalsTitle), Icons.show_chart_outlined),
        _TabDef(l.t(S.communityTitle), Icons.people_outline),
        _TabDef(l.t(S.myAccount), Icons.person_outline),
      ];
}

/// Tiny notifier bridging ChangeNotifier → `ValueListenable<bool>` without
/// rebuilding the whole shell on every scroll tick.
class _VisibleNotifier extends ValueListenable<bool> {
  _VisibleNotifier(this._c);

  final NavVisibilityController _c;

  @override
  bool get value => _c.visible && !_c.keyboardVisible;

  @override
  void addListener(VoidCallback listener) => _c.addListener(listener);

  @override
  void removeListener(VoidCallback listener) => _c.removeListener(listener);
}

class _TabDef {
  const _TabDef(this.label, this.icon);
  final String label;
  final IconData icon;
}

class _DockBody extends StatelessWidget {
  const _DockBody({
    required this.colors,
    required this.labels,
    required this.icons,
    required this.currentIndex,
    required this.onTap,
  });

  final AyzrColors colors;
  final List<String> labels;
  final List<IconData> icons;
  final int currentIndex;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(34),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 14, sigmaY: 14),
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(34),
            color: colors.navSurface,
            border: Border.all(color: colors.navStroke, width: 1),
            boxShadow: [
              BoxShadow(
                color: colors.glowSoft,
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              // Top arch light line (side bevels per NAV_08).
              Positioned(
                top: 0,
                left: 46,
                right: 46,
                child: Container(
                  height: 1,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [
                        Colors.transparent,
                        colors.navStroke,
                        Colors.transparent,
                      ],
                    ),
                  ),
                ),
              ),
              SafeArea(
                top: false,
                child: Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  child: Row(
                    children: [
                      for (int i = 0; i < icons.length; i++)
                        Expanded(
                          child: _NavTab(
                            label: labels[i],
                            icon: icons[i],
                            active: i == currentIndex,
                            colors: colors,
                            onTap: () => onTap(i),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NavTab extends StatelessWidget {
  const _NavTab({
    required this.label,
    required this.icon,
    required this.active,
    required this.colors,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool active;
  final AyzrColors colors;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final inactive = colors.textSecondary;
    return Semantics(
      button: true,
      selected: active,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: AyzrDurations.navSlide,
          curve: Curves.easeOut,
          margin: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AyzrRadii.navCapsule),
            gradient: active
                ? LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [colors.cyan, colors.primary],
                  )
                : null,
            boxShadow: active
                ? [
                    BoxShadow(
                      color: colors.glow,
                      blurRadius: 6,
                      spreadRadius: 1,
                      offset: const Offset(0, 2),
                    ),
                  ]
                : null,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Transform.translate(
                offset: Offset(0, active ? -1.5 : 0),
                child: Icon(
                  icon,
                  size: 22,
                  color: active ? colors.onPrimary : inactive,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontFamily: 'AYZR Sans',
                  fontSize: 10.5,
                  height: 1.1,
                  fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                  color: active ? colors.onPrimary : inactive,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
