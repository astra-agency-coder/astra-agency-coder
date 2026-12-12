# AYZR Mobile — quick start (full guide: ../DEPLOYMENT_GUIDE.md)

## 0. One-time platform glue (regenerate missing native scaffolding)

The repo ships the complete Dart codebase, `pubspec.yaml`, `AndroidManifest.xml`,
`MainActivity.kt` (FLAG_SECURE), Gradle files, `AppDelegate.swift` and `Info.plist`.
Generate the remaining standard native glue (Xcode project, storyboards, launcher
icons) — it never touches existing files:

```bash
cd mobile_app
flutter create --org com.ayzr --project-name ayzr .
flutter pub get
```

## 1. Build

```bash
# 1. Configure the backend address (+ Google client id) at build time:
flutter build apk --release \
  --dart-define=AYZR_API_URL=https://api.yourdomain.com \
  --dart-define=AYZR_SOCKET_URL=wss://api.yourdomain.com \
  --dart-define=AYZR_GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com

# 2. Or run in debug against a local backend:
flutter run \
  --dart-define=AYZR_API_URL=http://10.0.2.2:4000 \
  --dart-define=AYZR_SOCKET_URL=http://10.0.2.2:4000 \
  --dart-define=AYZR_GOOGLE_CLIENT_ID=...
```

## Push notifications (FCM)
1. Create a Firebase project, add an Android app (`com.ayzr.app`) and an iOS app.
2. Copy `android/app/google-services.json` (there is an `.example` file) and
   `ios/Runner/GoogleService-Info.plist`.
3. Uncomment the `com.google.gms.google-services` plugin lines in
   `android/settings.gradle.kts` + `android/app/build.gradle.kts`.
4. Paste the **service account JSON** into the backend's
   `FIREBASE_SERVICE_ACCOUNT_JSON` (infrastructure/.env) so pushes actually send.

## Anti-leak protection
- Android: `FLAG_SECURE` is enforced in `MainActivity.kt` (screenshots, screen
  recording, recents thumbnails are blocked) + copy protection.
- iOS: Apple exposes no public equivalent — the per-user watermark hash shown
  on VIP cards and PDF reports is the mitigation (feature #6 of the blueprint).
