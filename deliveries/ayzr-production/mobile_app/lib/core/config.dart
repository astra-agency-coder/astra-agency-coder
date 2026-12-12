/// AYZR runtime configuration.
/// Point these to your production VPS (see DEPLOYMENT_GUIDE.md §3).
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'AYZR_API_URL',
    defaultValue: 'https://api.yourdomain.com',
  );

  static const String socketUrl = String.fromEnvironment(
    'AYZR_SOCKET_URL',
    defaultValue: 'https://api.yourdomain.com',
  );

  static const String appDeepLinkScheme = 'ayzr';

  /// Google Client ID matching android/ios OAuth clients (Google One-Tap).
  static const String googleClientId = String.fromEnvironment(
    'AYZR_GOOGLE_CLIENT_ID',
    defaultValue: '',
  );
}
