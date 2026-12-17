import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/network/api_client.dart';
import 'core/config/app_config.dart';
import 'core/network/socket_service.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'core/l10n/app_strings.dart';
import 'core/l10n/localization_controller.dart';
import 'data/repositories/repositories.dart';
import 'features/auth/auth_controller.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/register_screen.dart';
import 'features/auth/splash_screen.dart';
import 'features/auth/wrong_app_screen.dart';
import 'features/community/community_controller.dart';
import 'features/settings/settings_controller.dart';
import 'features/settings/settings_screen.dart';
import 'features/shell/main_shell.dart';
import 'features/signals/signal_detail_screen.dart';
import 'features/signals/signals_controller.dart';
import 'features/support/support_controller.dart';
import 'features/ai/ai_analysis_screen.dart';
import 'features/support/support_screen.dart';
import 'features/help/help_controller.dart';
import 'features/help/help_screen.dart';
import 'features/home/home_controller.dart';
import 'features/vip_chat/vip_chat_screen.dart';
import 'core/notifications/push_service.dart';
import 'features/notifications/notification_journey_sheet.dart';

/// Root widget: providers (DI), MaterialApp with both themes, Arabic default
/// RTL locale, named routes.
class AyzrUserApp extends StatelessWidget {
  const AyzrUserApp({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = context.watch<ThemeController>();
    final loc = context.watch<LocalizationController>();

    return MaterialApp(
      title: 'AYZR FX',
      navigatorKey: PushService.instance.navigatorKey,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: theme.mode,
      locale: loc.locale,
      supportedLocales: kSupportedLocales,
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) => Directionality(
        textDirection: loc.textDirection,
        child: child ?? const SizedBox.shrink(),
      ),
      routes: {
        '/': (context) => const SplashScreen(),
        '/login': (context) => const LoginScreen(),
        '/register': (context) => const RegisterScreen(),
        '/wrong-app': (context) => const WrongAppScreen(),
        '/shell': (context) => const ShellWithNotificationJourney(child: MainShell()),
        '/settings': (context) => const SettingsScreen(),
        '/support': (context) => const SupportScreen(),
        '/help': (context) => const HelpScreen(),
        '/vip-chat': (context) => const VipChatScreen(),
        '/ai-analysis': (context) => const AiAnalysisScreen(),
      },
      onGenerateRoute: (settings) {
        if (settings.name == '/signal-detail') {
          final id = settings.arguments as String?;
          if (id == null) return null;
          return MaterialPageRoute<void>(
            builder: (_) => SignalDetailScreen(signalId: id),
          );
        }
        return null;
      },
      // Login is the initial auth-gated entry; splash decides at runtime.
      initialRoute: '/',
    );
  }
}

/// Composition root — constructs the object graph once.
class AyzrAppScope extends StatefulWidget {
  const AyzrAppScope({super.key});

  @override
  State<AyzrAppScope> createState() => _AyzrAppScopeState();
}

class _AyzrAppScopeState extends State<AyzrAppScope> {
  late final ApiClient _api;
  late final SessionStore _session;
  late final SocketService _socket;
  late final AuthRepository _authRepo;
  late final AuthController _auth;
  late final ThemeController _theme;
  late final LocalizationController _localization;
  late final SettingsRepository _settingsRepo;
  late final SupportRepository _supportRepo;
  late final HelpRepository _helpRepo;
  late final VipChatRepository _vipRepo;
  late final RecommendationsRepository _recRepo;
  late final CommunityRepository _communityRepo;
  late final ProfileRepository _profileRepo;
  late final HomeController _home;
  late final SignalsController _signals;
  late final CommunityController _community;
  late final ProfileController _profile;
  late final SettingsController _settings;
  late final SupportController _support;
  late final HelpController _help;
  late final VipChatController _vipChat;

  @override
  void initState() {
    super.initState();
    _api = ApiClient();
    _session = SessionStore();
    _socket = SocketService();
    _authRepo = AuthRepository(_api, _session);
    _auth = AuthController(_authRepo, _api, _socket);
    _theme = ThemeController();
    _localization = LocalizationController();
    _settingsRepo = SettingsRepository(_api);
    _supportRepo = SupportRepository(_api);
    _helpRepo = HelpRepository(_api);
    _vipRepo = VipChatRepository(_api);
    _recRepo = RecommendationsRepository(_api);
    _communityRepo = CommunityRepository(_api);
    _profileRepo = ProfileRepository(_api);
    _home = HomeController(HomeRepository(_api), _socket);
    _signals = SignalsController(_recRepo, _socket);
    _community = CommunityController(_communityRepo);
    _profile = ProfileController(_auth, _profileRepo);
    _settings = SettingsController(_settingsRepo);
    _support = SupportController(_supportRepo, _socket);
    _help = HelpController(_helpRepo);
    _vipChat = VipChatController(_vipRepo, _socket);
    _theme.load();
    _localization.load();
    // مزامنة اللغة مع الحساب (تصحيح F10): الخادم مصدر الحقيقة للمستخدم المسجل
    _localization.fetchAccountLanguage = () async {
      try {
        final m = await _settingsRepo.load();
        return m['language'] as String?;
      } catch (_) {
        return null; // تعذر الجلب — المحلي يبقى (لا فشل واجهة)
      }
    };
    _localization.pushAccountLanguage = (lang) async {
      try {
        final r = await _api.put('/settings', body: {'language': lang});
        return r.statusCode == 200;
      } catch (_) {
        return false; // فشل الدفع → pending ظاهرة + إعادة محاولة لاحقاً
      }
    };
    _auth.addListener(() {
      if (_auth.user != null) _localization.syncWithAccount();
    });
    _initCentralPush();
  }

  /// ربط الإشعارات المركزية: Token provider حي من الجلسة + معالج فتح الإشعار
  /// (Deep Links آمنة فقط: توصية/VIP/دعم — لا وجهات بلا صلاحية).
  void _initCentralPush() {
    PushService.instance.navigatorKey = _rootNavigatorKey;
    PushService.instance.initialize(
      tokenProvider: () => _auth.store.token,
      apiBaseUrl: AppConfig.apiBaseUrl,
      onOpen: (deepLink) {
        final ctx = _rootNavigatorKey?.currentContext;
        if (ctx == null) return;
        if (deepLink.startsWith('ayzr://recommendation/')) {
          final id = deepLink.split('/').last;
          Navigator.of(ctx, rootNavigator: true).pushNamed('/signal-detail', arguments: id);
        } else if (deepLink.contains('vip-chat') || deepLink.contains('vip_chat')) {
          Navigator.of(ctx, rootNavigator: true).pushNamed('/vip-chat');
        } else if (deepLink.contains('ticket/')) {
          Navigator.of(ctx, rootNavigator: true).pushNamed('/support');
        } else if (deepLink.contains('channel')) {
          Navigator.of(ctx, rootNavigator: true).pushNamed('/shell');
        }
        // غير ذلك: تجاهل آمن — لا فتح وجهات غير معتمدة
      },
    );
  }

  final GlobalKey<NavigatorState> _rootNavigatorKey = GlobalKey<NavigatorState>();

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<ThemeController>.value(value: _theme),
        ChangeNotifierProvider<LocalizationController>.value(value: _localization),
        Provider<ApiClient>.value(value: _api),
        Provider<SocketService>.value(value: _socket),
        ChangeNotifierProvider<AuthController>.value(value: _auth),
        ChangeNotifierProvider<HomeController>.value(value: _home),
        ChangeNotifierProvider<SignalsController>.value(value: _signals),
        ChangeNotifierProvider<CommunityController>.value(value: _community),
        ChangeNotifierProvider<ProfileController>.value(value: _profile),
        ChangeNotifierProvider<SettingsController>.value(value: _settings),
        ChangeNotifierProvider<SupportController>.value(value: _support),
        ChangeNotifierProvider<HelpController>.value(value: _help),
        ChangeNotifierProvider<VipChatController>.value(value: _vipChat),
      ],
      child: const AyzrUserApp(),
    );
  }
}
