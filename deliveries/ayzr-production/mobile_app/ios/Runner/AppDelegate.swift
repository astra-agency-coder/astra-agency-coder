import UIKit
import Flutter

/// AYZR iOS entry point.
/// FCM (Firebase) activates automatically once the operator adds the Firebase
/// pods + their own GoogleService-Info.plist into ios/Runner/.
@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    let hasFirebaseConfig =
      Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil

    #if canImport(FirebaseCore)
    if hasFirebaseConfig {
      FirebaseApp.configure()
      #if canImport(FirebaseMessaging)
      UNUserNotificationCenter.current().delegate = self
      application.registerForRemoteNotifications()
      #endif
    }
    #endif

    // The AYZR secure channel: iOS exposes no public FLAG_SECURE equivalent —
    // the in-app watermark layer is the anti-leak mitigation on this platform.
    let controller: FlutterViewController = window?.rootViewController as! FlutterViewController
    let secureChannel = FlutterMethodChannel(
      name: "com.ayzr.app/secure",
      binaryMessenger: controller.binaryMessenger
    )
    secureChannel.setMethodCallHandler { call, result in
      switch call.method {
      case "enableFlagSecure", "disableFlagSecure":
        result(true)
      default:
        result(FlutterMethodNotImplemented)
      }
    }

    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  #if canImport(FirebaseMessaging)
  override func application(
    _ application: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    Messaging.messaging().apnsToken = deviceToken
  }
  #endif
}
