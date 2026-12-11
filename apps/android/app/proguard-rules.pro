# The bundled screen calls these methods by name.
-keepclassmembers class app.lighttuner.PhoneBridge {
    @android.webkit.JavascriptInterface <methods>;
}
