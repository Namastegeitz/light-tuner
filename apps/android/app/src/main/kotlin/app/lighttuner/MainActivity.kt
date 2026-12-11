package app.lighttuner

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.StatusBarManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.Icon
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings as SystemSettings
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject

/**
 * Hosts the main screen. The screen is the same tested page as the web app, built into this app, and every
 * switch on it talks to the native service through [PhoneBridge]. There is no internet permission.
 */
class MainActivity : Activity() {
    internal lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var back: Any? = null
    private lateinit var bridge: PhoneBridge

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        @Suppress("DEPRECATION") // Android 15 and up always do this. Android 11 to 14 still need to be told.
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false)
        bridge = PhoneBridge(this)
        web = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.blockNetworkLoads = true
            webViewClient = Local()
            addJavascriptInterface(bridge, "LightTunerPhone")
        }
        // The page sits inside the system bars, and the space behind them takes the page's own sky colour.
        root = FrameLayout(this).apply {
            setBackgroundColor(getColor(R.color.plum))
            addView(web, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            if (Build.VERSION.SDK_INT >= 30) setOnApplyWindowInsetsListener { v, insets ->
                val i = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                v.setPadding(i.left, i.top, i.right, i.bottom)
                WindowInsets.CONSUMED
            } else fitsSystemWindows = true
        }
        setContentView(root)
        web.loadUrl("$HOME/index.html")
    }

    override fun onResume() {
        super.onResume()
        TintService.onChange = { tellPage() }
        // Coming back from the permission screen: finish what the user started.
        if (bridge.waitingForPermission && SystemSettings.canDrawOverlays(this)) {
            bridge.waitingForPermission = false
            TintService.send(this, TintService.ACTION_ON)
        }
        tellPage()
    }

    override fun onPause() {
        TintService.onChange = null
        stage(false, false)
        if (TintService.showing) TintService.send(this, TintService.ACTION_PREVIEW)
        super.onPause()
    }

    override fun onDestroy() {
        bridge.torch(false)
        web.destroy()
        super.onDestroy()
    }

    /** The sky colour behind the system bars, with icons that stay readable on it. */
    internal fun theme(color: Int) {
        root.setBackgroundColor(color)
        val light = Color.luminance(color) > 0.35f
        if (Build.VERSION.SDK_INT >= 30) {
            val both = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (light) both else 0, both)
        }
    }

    /** While a timer runs the screen stays awake. The night light also hides the system bars and clears the layer. */
    internal fun stage(on: Boolean, full: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        TintService.stepAside(on && full)
        if (Build.VERSION.SDK_INT < 30) return
        window.insetsController?.apply {
            systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            if (on && full) hide(WindowInsets.Type.systemBars()) else show(WindowInsets.Type.systemBars())
        }
    }

    /** While a panel is open, Back closes it. Otherwise Android's own Back, with its preview, leaves the app. */
    internal fun catchBack(on: Boolean) {
        if (Build.VERSION.SDK_INT < 33) return
        (back as? OnBackInvokedCallback)?.let { onBackInvokedDispatcher.unregisterOnBackInvokedCallback(it) }
        back = if (on) OnBackInvokedCallback { web.evaluateJavascript("window.lightTunerBack && window.lightTunerBack()", null) }
            .also { onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, it) } else null
    }

    @Deprecated("Used below Android 13, where the callback above does not exist")
    @SuppressLint("GestureBackNavigation")
    override fun onBackPressed() {
        web.evaluateJavascript("window.lightTunerBack ? window.lightTunerBack() : false") { handled ->
            if (handled != "true") @Suppress("DEPRECATION") super.onBackPressed()
        }
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, permissions, results)
        tellPage()
    }

    internal fun tellPage() = web.post { web.evaluateJavascript("window.lightTunerChanged && window.lightTunerChanged()", null) }

    /** Serves the built-in page. Links to studies open in the user's own browser, and nothing else can load. */
    private inner class Local : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val url = request.url
            val path = url.path?.trimStart('/')?.ifEmpty { "index.html" }
            if (url.scheme == "https" && url.host == HOST && path != null && !path.contains("..")) {
                val stream = runCatching { assets.open("www/$path") }.getOrNull()
                if (stream != null) return WebResourceResponse(mime(path), if (path.endsWith(".woff2") || path.endsWith(".png")) null else "utf-8", stream)
            }
            return WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), "".byteInputStream())
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == HOST) return false
            if (request.url.scheme == "https") openOutside(Intent(Intent.ACTION_VIEW, request.url))
            return true
        }
    }

    internal fun openOutside(intent: Intent) {
        try { startActivity(intent) } catch (_: ActivityNotFoundException) { /* no browser or settings page on this phone */ }
    }

    companion object {
        /** Reserved by Google for pages inside an app. It never reaches the internet. */
        const val HOST = "appassets.androidplatform.net"
        const val HOME = "https://$HOST"
        fun mime(path: String) = when (path.substringAfterLast('.')) {
            "html" -> "text/html"
            "js" -> "text/javascript"
            "css" -> "text/css"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "woff2" -> "font/woff2"
            else -> "application/octet-stream"
        }
    }
}

/** What the page can ask the phone to do. Only the built-in page is ever loaded, so only it can call these. */
class PhoneBridge(private val activity: MainActivity) {
    private val store = Store(activity)
    @Volatile var waitingForPermission = false

    /** Everything the page needs to show the phone's real state. */
    @JavascriptInterface
    fun state(): String {
        val o = store.options
        return JSONObject()
            .put("on", TintService.showing)
            .put("paused", TintService.paused)
            .put("allowed", SystemSettings.canDrawOverlays(activity))
            .put("notes", Build.VERSION.SDK_INT < 33 || activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            .put("canAddTile", Build.VERSION.SDK_INT >= 33)
            .put("dimTorch", dimTorchId() != null)
            .put("phoneColors", o.phoneColors).put("warmer", o.warmer).put("remindWind", o.remindWind).put("remindBreak", o.remindBreak)
            .toString()
    }

    @JavascriptInterface fun load(): String = store.page

    @JavascriptInterface
    fun save(json: String) {
        if (json.length > 50_000 || runCatching { JSONObject(json) }.isFailure) return
        store.page = json
        activity.runOnUiThread {
            if (TintService.showing) TintService.send(activity, TintService.ACTION_REFRESH) else Reminders.schedule(activity)
        }
    }

    @JavascriptInterface
    fun setOn(on: Boolean) = activity.runOnUiThread {
        when {
            !on -> TintService.send(activity, TintService.ACTION_OFF)
            !SystemSettings.canDrawOverlays(activity) -> {
                waitingForPermission = true
                activity.openOutside(Intent(SystemSettings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${activity.packageName}")))
            }
            else -> TintService.send(activity, TintService.ACTION_ON)
        }
        Unit
    }

    /** Shows the whole phone as it will look at [at], in milliseconds. Zero goes back to now. */
    @JavascriptInterface
    fun preview(at: Double) = activity.runOnUiThread { if (TintService.showing) TintService.send(activity, TintService.ACTION_PREVIEW, at.toLong()) }

    @JavascriptInterface
    fun setOption(name: String, value: Boolean) = activity.runOnUiThread {
        val o = store.options
        store.options = when (name) {
            "phoneColors" -> o.copy(phoneColors = value)
            "warmer" -> o.copy(warmer = value)
            "remindWind" -> o.copy(remindWind = value)
            "remindBreak" -> o.copy(remindBreak = value)
            else -> o
        }
        if (value && name.startsWith("remind") && Build.VERSION.SDK_INT >= 33) activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        Reminders.schedule(activity)
        if (TintService.showing) TintService.send(activity, TintService.ACTION_REFRESH)
        activity.tellPage()
        Unit
    }

    @JavascriptInterface
    fun theme(red: Int, green: Int, blue: Int) = activity.runOnUiThread { activity.theme(Color.rgb(red.coerceIn(0, 255), green.coerceIn(0, 255), blue.coerceIn(0, 255))) }

    @JavascriptInterface
    fun panel(open: Boolean) = activity.runOnUiThread { activity.catchBack(open) }

    @JavascriptInterface
    fun stage(on: Boolean, full: Boolean) = activity.runOnUiThread { activity.stage(on, full) }

    @JavascriptInterface
    fun openNightLight() = activity.runOnUiThread { activity.openOutside(Intent(if (Build.VERSION.SDK_INT >= 29) "android.settings.NIGHT_DISPLAY_SETTINGS" else SystemSettings.ACTION_DISPLAY_SETTINGS)) }

    @JavascriptInterface
    fun addTile() = activity.runOnUiThread {
        if (Build.VERSION.SDK_INT >= 33) activity.getSystemService(StatusBarManager::class.java).requestAddTileService(
            ComponentName(activity, TintTile::class.java), activity.getString(R.string.app_name), Icon.createWithResource(activity, R.drawable.ic_tint), activity.mainExecutor,
        ) { }
    }

    /** The first flashlight that can be set below full strength. Plain on/off flashlights are far too bright for bed. */
    private fun dimTorchId(): String? {
        if (Build.VERSION.SDK_INT < 33) return null
        val cameras = activity.getSystemService(CameraManager::class.java) ?: return null
        return runCatching {
            cameras.cameraIdList.firstOrNull { (cameras.getCameraCharacteristics(it).get(CameraCharacteristics.FLASH_INFO_STRENGTH_MAXIMUM_LEVEL) ?: 1) > 1 }
        }.getOrNull()
    }

    /** The flashlight at its lowest level, as a reading light. */
    @JavascriptInterface
    fun torch(on: Boolean) {
        val id = dimTorchId() ?: return
        val cameras = activity.getSystemService(CameraManager::class.java)
        runCatching { if (on && Build.VERSION.SDK_INT >= 33) cameras.turnOnTorchWithStrengthLevel(id, 1) else cameras.setTorchMode(id, false) }
    }
}
