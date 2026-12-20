# Keep the JavaScript bridge methods reachable from the WebView.
-keepclassmembers class com.openscenexe.app.MainActivity$AppBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Capacitor talks to its plugins through reflection.
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
