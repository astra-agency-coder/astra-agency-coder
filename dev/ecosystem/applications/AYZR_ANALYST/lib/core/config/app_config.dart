/// Application configuration — AYZR Analyst (independent app).
///
/// Values come from `--dart-define` at build time (see `.env.example` and
/// DOCUMENTATION/BUILD_AND_RUN_AR.md). No secrets are embedded in code.
abstract final class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://api.ayzr.example.com',
  );

  static const String socketUrl = String.fromEnvironment(
    'SOCKET_URL',
    defaultValue: 'https://api.ayzr.example.com',
  );

  static const String flavor =
      String.fromEnvironment('AYZR_FLAVOR', defaultValue: 'production');

  /// Hard limits taken from the approved spec (A01/A02).
  static const int channelMessageMaxLength = 4000;
  static const int analystNoteMaxLength = 2000;
}

/// REST endpoints used by the analyst app.
///
/// ⚠️ INTEGRATION NOTE — READ BEFORE SHIPPING:
/// The original backend source project was NOT part of the provided inputs,
/// so every path below MUST be confirmed against the real backend and adjusted
/// in this single catalog. Screens/controllers never hardcode paths.
/// Expected contracts are documented in DOCUMENTATION/API_MAPPING_AR.md.
abstract final class Endpoints {
  // --- Auth / analyst authorization ---
  static const String login = '/auth/login'; // POST {email,password} → {token,user(role=analyst)}
  static const String me = '/auth/me'; // GET → analyst profile + role
  static const String logout = '/auth/logout'; // POST

  // --- Channel (A01) ---
  static const String channelFeed = '/analyst/channel'; // GET → mixed items
  static const String channelMessage =
      '/analyst/channel/message'; // POST {text, audiences[]} (≤4000)

  // --- Audience (A03) ---
  static const String audience = '/analyst/audience'; // GET current / PUT set

  // --- Publish recommendation (A02) ---
  static const String publishRecommendation =
      '/analyst/recommendations'; // POST full payload

  // --- Recommendation admin tools (A06–A10) ---
  static String signal(String id) => '/analyst/recommendations/$id'; // GET
  static String hitTarget(String id) =>
      '/analyst/recommendations/$id/hit-target'; // POST {target:1|2|3}
  static String secureTrade(String id) =>
      '/analyst/recommendations/$id/secure'; // POST {price}
  static String editTargets(String id) =>
      '/analyst/recommendations/$id/targets'; // PUT {tp1,tp2?,tp3?,sl}
  static String hitStopLoss(String id) =>
      '/analyst/recommendations/$id/hit-sl'; // POST
  static String closeManual(String id) =>
      '/analyst/recommendations/$id/close'; // POST
  static String boostCounters(String id) =>
      '/analyst/recommendations/$id/boost'; // POST {likes,registrations}

  // --- VIP inbox / chat (A04/A05) ---
  static const String vipConversations =
      '/analyst/vip/conversations'; // GET list
  static String vipMessages(String conversationId) =>
      '/analyst/vip/conversations/$conversationId/messages'; // GET / POST {text}
}

/// Socket.IO event names (server → client unless noted).
///
/// ⚠️ Same integration note as [Endpoints]: confirm names against the real
/// server; everything subscribes through [SocketService.on].
abstract final class SocketEvents {
  static const String channelUpdate = 'channel:update'; // new/edited items
  static const String recommendationUpdate = 'recommendation:update';
  static const String vipMessage = 'chat:vip:message'; // عقد الخادم الفعلي {conversation_id, message} — إصلاح تكامل
  static const String join = 'join'; // C→S: 'analyst'
}
