package com.ayzr.app

import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * AYZR MainActivity.
 *
 * Anti-leak: FLAG_SECURE is applied at engine start (blocks screenshots,
 * screen recording and the recents app thumbnail) and is also exposed on the
 * `com.ayzr.app/secure` channel so the Dart layer can toggle it explicitly.
 */
class MainActivity : FlutterActivity() {
    private val secureChannel = "com.ayzr.app/secure"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        // Enforce screenshot/copy protection immediately at startup.
        window.setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        )

        flutterEngine.dartExecutor.binaryMessenger.let { messenger ->
            MethodChannel(messenger, secureChannel).setMethodCallHandler { call, result ->
                when (call.method) {
                    "enableFlagSecure" -> {
                        window.setFlags(
                            WindowManager.LayoutParams.FLAG_SECURE,
                            WindowManager.LayoutParams.FLAG_SECURE
                        )
                        result.success(true)
                    }
                    "disableFlagSecure" -> {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
        }
    }
}
