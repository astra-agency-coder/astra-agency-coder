/// Application configuration.
///
/// All values come from `--dart-define` at build time (see
/// DOCUMENTATION/BUILD_AND_RUN_AR.md and `.env.example`). No secret keys are
/// ever embedded in code.
abstract final class AppConfig {
  /// Base URL of the existing AYZR backend REST API.
  ///
  /// Example: flutter run --dart-define=API_BASE_URL=https://api.ayzr.example.com
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.ayzr.example.com',
  );

  /// Socket.IO server URL used for live updates.
  static const String socketUrl = String.fromEnvironment(
    'SOCKET_URL',
    defaultValue: 'https://api.ayzr.example.com',
  );

  /// Google sign-in trigger for the login screen. The actual OAuth flow is
  /// owned by the existing backend (`GET/POST auth endpoint`).
  static const String googleAuthPath = String.fromEnvironment(
    'GOOGLE_AUTH_PATH',
    defaultValue: '/auth/google',
  );

  /// Build flavor label shown nowhere in the UI (kept for support tickets).
  static const String flavor = String.fromEnvironment('AYZR_FLAVOR',
      defaultValue: 'production');
}

/// REST endpoints used by the app.
///
/// ⚠️ INTEGRATION NOTE — READ BEFORE SHIPPING:
/// The original backend source project was NOT part of the provided inputs,
/// so the exact path of every endpoint below MUST be confirmed against the
/// real backend and adjusted in this single catalog (one place only).
/// The whole UI/data layer reads endpoints exclusively from here, so wiring
/// the real paths requires no other code changes. Each entry documents the
/// expected request/response contract in DOCUMENTATION/API_MAPPING_AR.md.
abstract final class Endpoints {
  // --- Auth ---
  static const String login = '/auth/login'; // POST {email,password} → {token,user}
  static const String register =
      '/auth/register'; // POST {name,email,password} → {token,user}
  static const String googleAuth = AppConfig.googleAuthPath; // GET → web OAuth
  static const String me = '/auth/me'; // GET → current user (+tier, role)
  static const String logout = '/auth/logout'; // POST

  // --- Home ---
  static const String banners = '/banners'; // GET → Banner[]
  static const String marketSession = '/market/session'; // GET → session state
  static const String upcomingNews = '/news/upcoming'; // GET → news item?
  static const String platformStats = '/stats/platform'; // GET → PlatformStats

  // --- Recommendations ---
  static const String recommendations = '/recommendations'; // GET (paginated)
  static String recommendation(String id) => '/recommendations/$id';
  static String likeRecommendation(String id) =>
      '/recommendations/$id/like'; // POST/DELETE → {likes,liked}
  static String registerRecommendation(String id) =>
      '/recommendations/$id/register'; // POST/DELETE → {registrations,registered}

  // --- Community ---
  static const String communityTop = '/community/top'; // GET → Trader[]
  static const String communityMe = '/community/me'; // GET → my public stats

  // --- Profile ---
  static const String profile = '/profile'; // GET → profile + tier + renewal
  static const String performance = '/profile/performance'; // GET → stats+trades

  // --- Settings ---
  static const String settings = '/settings'; // GET/PUT user settings

  // --- Support ---
  static const String tickets = '/support/tickets'; // GET list / POST create
  static String ticket(String id) => '/support/tickets/$id'; // GET detail
  static String ticketMessages(String id) =>
      '/support/tickets/$id/messages'; // GET list / POST send
  /// Multipart image upload for a ticket (TO-CONFIRM with backend).
  static String ticketAttachments(String id) =>
      '/support/tickets/$id/attachments';

  // --- VIP analyst chat ---
  static const String vipChatMessages =
      '/analyst/chat/messages'; // GET list / POST send
  /// Multipart image upload for the VIP chat (TO-CONFIRM with backend).
  static const String vipChatAttachments = '/analyst/chat/attachments';
}

/// Socket.IO event names.
///
/// ⚠️ Same integration note as [Endpoints]: the exact event names emitted by
/// the existing server must be confirmed. All names are centralized here;
/// screens subscribe through [SocketService.on] so a rename touches only
/// this file.
abstract final class SocketEvents {
  /// Server → client
  static const String recommendationNew = 'recommendation:new';
  static const String recommendationUpdate = 'recommendation:update';
  static const String marketSession = 'market:session';
  static const String newsUpcoming = 'news:upcoming';
  static const String statsPlatform = 'stats:platform';
  static const String vipMessage = 'chat:vip:message';
  static const String ticketMessage = 'chat:ticket:message';
  static const String communityUpdate = 'community:update';

  /// Client → server
  static const String joinChannel = 'join'; // room: 'user' | 'vip:<id>'
}
