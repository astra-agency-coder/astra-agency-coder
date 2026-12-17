import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/l10n/localization_controller.dart';
import 'core/network/api_client.dart';
import 'core/network/socket_service.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_controller.dart';
import 'data/models/models.dart';
import 'data/repositories/repositories.dart';
import 'features/auth/analyst_auth_screens.dart';
import 'features/controllers.dart';
import 'features/inbox/inbox_screen.dart';
import 'features/shell/analyst_workspace.dart';
import 'features/tools/ai_analysis_screen.dart';
import 'features/tools/signal_detail_screen.dart';

/// Root widget: providers (DI), MaterialApp with both themes, Arabic default
/// RTL locale, named routes. Independent from AYZR User.
class AyzrAnalystApp extends StatelessWidget {
  const AyzrAnalystApp({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = context.watch<ThemeController>();
    final loc = context.watch<LocalizationController>();

    return MaterialApp(
      title: 'AYZR Analyst',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: theme.mode,
      locale: loc.locale,
      supportedLocales: const [Locale('ar'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) => Directionality(
        textDirection: loc.textDirection,
        child: child ?? const SizedBox.shrink(),
      ),
      initialRoute: '/',
      routes: {
        '/': (context) => const AnalystSplashScreen(),
        '/login': (context) => const AnalystLoginScreen(),
        '/wrong-app': (context) => const AnalystWrongAppScreen(),
        '/workspace': (context) => const AnalystWorkspace(),
        '/inbox': (context) => const InboxScreen(),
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
        if (settings.name == '/vip-chat') {
          final conversation = settings.arguments as ConversationModel?;
          if (conversation == null) return null;
          return MaterialPageRoute<void>(
            builder: (_) => AnalystChatScreen(conversation: conversation),
          );
        }
        return null;
      },
    );
  }
}

/// Composition root — builds the analyst object graph once.
class AyzrAnalystScope extends StatefulWidget {
  const AyzrAnalystScope({super.key});

  @override
  State<AyzrAnalystScope> createState() => _AyzrAnalystScopeState();
}

class _AyzrAnalystScopeState extends State<AyzrAnalystScope> {
  late final ApiClient _api;
  late final AnalystSessionStore _session;
  late final SocketService _socket;
  late final AnalystAuthRepository _authRepo;
  late final AnalystAuthController _auth;
  late final ThemeController _theme;
  late final LocalizationController _localization;
  late final ChannelRepository _channelRepo;
  late final InboxRepository _inboxRepo;
  late final SignalToolsRepository _toolsRepo;
  late final ChannelController _channel;
  late final InboxController _inbox;
  late final SignalToolsController _tools;

  @override
  void initState() {
    super.initState();
    _api = ApiClient();
    _session = AnalystSessionStore();
    _socket = SocketService();
    _authRepo = AnalystAuthRepository(_api, _session);
    _auth = AnalystAuthController(_authRepo, _api, _socket);
    _theme = ThemeController();
    _localization = LocalizationController();
    _channelRepo = ChannelRepository(_api);
    _inboxRepo = InboxRepository(_api);
    _toolsRepo = SignalToolsRepository(_api);
    _channel = ChannelController(_channelRepo, _socket);
    _inbox = InboxController(_inboxRepo, _socket);
    _tools = SignalToolsController(_toolsRepo, _channel);
    _theme.load();
    _localization.load();
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider<ThemeController>.value(value: _theme),
        ChangeNotifierProvider<LocalizationController>.value(value: _localization),
        Provider<ApiClient>.value(value: _api),
        Provider<SocketService>.value(value: _socket),
        ChangeNotifierProvider<AnalystAuthController>.value(value: _auth),
        ChangeNotifierProvider<ChannelController>.value(value: _channel),
        ChangeNotifierProvider<InboxController>.value(value: _inbox),
        ChangeNotifierProvider<SignalToolsController>.value(value: _tools),
      ],
      child: const AyzrAnalystApp(),
    );
  }
}
