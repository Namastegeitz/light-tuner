package app.lighttuner

import android.animation.ValueAnimator
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.hardware.input.InputManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings as SystemSettings
import android.util.Log
import android.view.View
import android.view.WindowManager
import app.lighttuner.core.CurvePoint
import app.lighttuner.core.Layer
import app.lighttuner.core.Phase
import app.lighttuner.core.Settings
import app.lighttuner.core.brightnessToMultiplier
import app.lighttuner.core.dimLayer
import app.lighttuner.core.filterGains
import app.lighttuner.core.readableLayer
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import kotlin.math.abs

/** One clock for everything, so tests can move it. */
internal var millis: () -> Long = System::currentTimeMillis
internal fun now(): Instant = Instant.ofEpochMilli(millis())

/** Holds the see-through layer over every app and moves it along the day curve. */
class TintService : Service() {
    private lateinit var store: Store
    private lateinit var windows: WindowManager
    private val ui = Handler(Looper.getMainLooper())
    private var view: View? = null
    private val params = WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
            WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
        PixelFormat.TRANSLUCENT,
    ).apply {
        title = "Light Tuner"
        alpha = 0f
        if (Build.VERSION.SDK_INT >= 30) layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
        else if (Build.VERSION.SDK_INT >= 28) layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        if (Build.VERSION.SDK_INT >= 30) fitInsetsTypes = 0
    }

    private var shown = Layer(0.0, filterGains(6500.0), 1.0)
    private var fade: ValueAnimator? = null
    private var pausedUntil = 0L
    private var preview: Instant? = null
    /** Our own night light mixes its own colour, so the layer clears while it is open. */
    private var aside = false
    private var lastNote = ""
    private var screenMinutes = 0

    private val tick = object : Runnable {
        override fun run() {
            refresh()
            ui.postDelayed(this, TICK)
        }
    }
    private val eyeBreak = object : Runnable {
        override fun run() {
            if (store.options.remindBreak && ++screenMinutes >= BREAK_MINUTES) {
                screenMinutes = 0
                Reminders.showBreak(this@TintService)
            }
            ui.postDelayed(this, 60_000)
        }
    }
    private val endPreview = Runnable { preview = null; refresh() }

    private val events = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            when (intent.action) {
                Intent.ACTION_SCREEN_OFF -> rest()
                else -> wake()
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        store = Store(this)
        windows = getSystemService(WindowManager::class.java)
        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_TIME_CHANGED)
            addAction(Intent.ACTION_TIMEZONE_CHANGED)
            addAction(Intent.ACTION_CONFIGURATION_CHANGED)
        }
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(events, filter, RECEIVER_NOT_EXPORTED) else registerReceiver(events, filter)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Android requires the notification first, whatever happens next.
        if (!enterForeground()) { stopSelf(); return START_NOT_STICKY }
        if (intent?.action == ACTION_OFF) {
            store.wanted = false
            turnOff()
            return START_NOT_STICKY
        }
        if (!attach()) {
            store.wanted = false
            turnOff()
            return START_NOT_STICKY
        }
        store.wanted = true
        when (intent?.action) {
            ACTION_PAUSE -> pausedUntil = millis() + PAUSE_MS
            ACTION_RESUME, ACTION_ON -> pausedUntil = 0
            ACTION_PREVIEW -> {
                val at = intent.getLongExtra(EXTRA_AT, 0)
                preview = if (at > 0) Instant.ofEpochMilli(at) else null
                ui.removeCallbacks(endPreview)
                if (preview != null) ui.postDelayed(endPreview, 60_000)
            }
        }
        wake()
        Reminders.schedule(this)
        announce()
        return START_STICKY
    }

    override fun onDestroy() {
        rest()
        fade?.cancel()
        detach()
        unregisterReceiver(events)
        announce()
        super.onDestroy()
    }

    private fun enterForeground(): Boolean = try {
        val note = notification(store.settings())
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(NOTE_ID, note)
        true
    } catch (e: RuntimeException) { // ForegroundServiceStartNotAllowedException on Android 12 and up
        Log.w(TAG, "Android did not allow the service to start", e)
        false
    }

    private fun attach(): Boolean {
        if (view?.isAttachedToWindow == true || view != null) return true
        if (!SystemSettings.canDrawOverlays(this)) return false
        val v = View(this).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
        return try {
            windows.addView(v, params)
            view = v
            live = this
            true
        } catch (e: RuntimeException) { // the permission was taken away between the check and the call
            Log.w(TAG, "The layer could not be added", e)
            false
        }
    }

    private fun detach() {
        view?.let { runCatching { windows.removeViewImmediate(it) } }
        view = null
        if (live === this) live = null
    }

    /** Removes the layer at once, then stops. Off must always clear the screen. */
    private fun turnOff() {
        fade?.cancel()
        detach()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        announce()
    }

    private fun rest() {
        ui.removeCallbacks(tick)
        ui.removeCallbacks(eyeBreak)
    }

    private fun wake() {
        rest()
        refresh()
        ui.postDelayed(tick, TICK)
        ui.postDelayed(eyeBreak, 60_000)
    }

    private fun maxOpacity(): Double =
        if (Build.VERSION.SDK_INT >= 31) getSystemService(InputManager::class.java).maximumObscuringOpacityForTouch.toDouble().coerceIn(0.0, MAX_OPACITY) else MAX_OPACITY

    /** Works out the layer for now and moves to it. */
    private fun refresh() {
        if (view == null) return
        // The user may have removed the permission in system settings while we were running.
        if (!SystemSettings.canDrawOverlays(this)) { store.wanted = false; turnOff(); return }
        val settings = store.settings()
        val paused = millis() < pausedUntil
        val point = store.curve.at(preview ?: now(), settings, ZoneId.systemDefault())
        moveTo(if (paused || aside) CLEAR else layerFor(point, store.options, maxOpacity()))
        val note = noteText(settings)
        if (note != lastNote) getSystemService(NotificationManager::class.java).notify(NOTE_ID, notification(settings))
        if (paused) ui.postDelayed({ refresh() }, pausedUntil - millis() + 50)
    }

    /**
     * Along the day curve each step is far too small to see, so it is set once and the phone can rest.
     * Only a visible jump, such as switching on, gets a fade.
     */
    private fun moveTo(target: Layer) {
        val from = shown
        val jump = distance(from, target)
        if (fade?.isRunning == true && jump >= INVISIBLE) fade?.cancel()
        if (view?.background != null && jump < INVISIBLE && target.opacity > 0) return
        if (jump < VISIBLE || !ValueAnimator.areAnimatorsEnabled()) { fade?.cancel(); show(target); return }
        fade = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = FADE
            addUpdateListener { show(between(from, target, (it.animatedValue as Float).toDouble())) }
            start()
        }
    }

    private fun show(layer: Layer) {
        val v = view ?: return
        if (layer == shown && v.background != null) return
        shown = layer
        // Android judges touches by the window's own alpha, so the opacity goes there and the colour stays solid.
        params.alpha = layer.opacity.toFloat()
        v.setBackgroundColor(Color.rgb((layer.color.r * 255).toInt(), (layer.color.g * 255).toInt(), (layer.color.b * 255).toInt()))
        redraws++
        runCatching { windows.updateViewLayout(v, params) }
    }

    private fun announce() {
        TintTile.update(this)
        TintWidget.update(this)
        onChange?.invoke()
    }

    private fun noteText(s: Settings): String {
        if (millis() < pausedUntil) return getString(R.string.note_paused)
        val zone = ZoneId.systemDefault()
        val now = now()
        if (s.mode == app.lighttuner.core.Mode.ALWAYS) return getString(R.string.note_always)
        val plan = store.curve.planAt(now, s, zone)
        fun at(m: Double) = clock(plan.wakeAt.plusMillis((m * 60_000).toLong()))
        val x = (now.toEpochMilli() - plan.wakeAt.toEpochMilli()) / 60_000.0
        return when (store.curve.at(now, s, zone).phase) {
            Phase.MORNING, Phase.DAY -> if (x < plan.easeStart) getString(R.string.note_true_color, at(plan.easeStart)) else getString(R.string.note_warming, at(plan.wind))
            Phase.LATE -> getString(R.string.note_warming, at(plan.wind))
            Phase.WIND -> getString(R.string.note_wind, at(plan.bed))
            Phase.NIGHT -> getString(R.string.note_night, at(plan.end))
        }
    }

    private fun notification(s: Settings): Notification {
        val text = noteText(s).also { lastNote = it }
        fun button(label: Int, action: String) = Notification.Action.Builder(null, getString(label), intent(this, action)).build()
        val paused = millis() < pausedUntil
        return Notification.Builder(this, App.CHANNEL_TINT)
            .setSmallIcon(R.drawable.ic_tint)
            .setContentTitle(text)
            .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
            .setOngoing(true)
            .setShowWhen(false)
            .setColor(getColor(R.color.ember))
            .addAction(button(R.string.off, ACTION_OFF))
            .addAction(if (paused) button(R.string.resume, ACTION_RESUME) else button(R.string.pause, ACTION_PAUSE))
            .apply { if (Build.VERSION.SDK_INT >= 31) setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE) }
            .build()
    }

    companion object {
        private const val TAG = "LightTuner"
        private const val NOTE_ID = 1
        private const val TICK = 10_000L
        private const val FADE = 1_000L
        /** Less than one step of an 8-bit screen. */
        private const val INVISIBLE = 1.0 / 255
        private const val VISIBLE = 4.0 / 255
        const val PAUSE_MS = 60_000L
        const val BREAK_MINUTES = 20
        const val MAX_OPACITY = 0.8
        const val ACTION_ON = "app.lighttuner.ON"
        const val ACTION_OFF = "app.lighttuner.OFF"
        const val ACTION_PAUSE = "app.lighttuner.PAUSE"
        const val ACTION_RESUME = "app.lighttuner.RESUME"
        const val ACTION_REFRESH = "app.lighttuner.REFRESH"
        const val ACTION_PREVIEW = "app.lighttuner.PREVIEW"
        const val EXTRA_AT = "at"
        private val CLEAR = Layer(0.0, filterGains(6500.0), 1.0)

        /** The running service that owns the layer. Null whenever there is no layer, whatever the reason. */
        @Volatile private var live: TintService? = null

        /** The real state: true only while the layer is in place. Every switch, tile and widget reads this. */
        val showing: Boolean get() = live?.view != null
        val paused: Boolean get() = live?.let { millis() < it.pausedUntil } == true
        internal val layer: Layer? get() = live?.shown
        internal var redraws = 0
            private set

        /** Called on the main thread whenever [showing] may have changed. */
        var onChange: (() -> Unit)? = null

        fun intent(context: Context, action: String): PendingIntent =
            PendingIntent.getForegroundService(context, action.hashCode(), Intent(context, TintService::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

        fun stepAside(on: Boolean) {
            val service = live ?: return
            if (service.aside == on) return
            service.aside = on
            service.refresh()
        }

        /** Returns false if Android refused, so the caller can send the user to the app instead. */
        fun send(context: Context, action: String, at: Long = 0): Boolean = try {
            context.startForegroundService(Intent(context, TintService::class.java).setAction(action).putExtra(EXTRA_AT, at))
            true
        } catch (e: RuntimeException) {
            Log.w(TAG, "Android did not allow $action", e)
            false
        }

        fun layerFor(point: CurvePoint, options: LayerOptions, maxOpacity: Double): Layer {
            val multiplier = brightnessToMultiplier(point.brightness)
            if (options.phoneColors) return dimLayer(point.brightness, maxOpacity)
            return readableLayer(filterGains(point.kelvin, point.red), multiplier, maxOpacity, if (options.warmer) 3.0 else 7.0)
        }

        /** The largest change, in any channel, that a white or black pixel would go through. */
        internal fun distance(a: Layer, b: Layer): Double {
            fun part(x: Double, y: Double) = maxOf(abs(x * a.opacity - y * b.opacity), abs((x * a.opacity + 1 - a.opacity) - (y * b.opacity + 1 - b.opacity)))
            return maxOf(part(a.color.r, b.color.r), part(a.color.g, b.color.g), part(a.color.b, b.color.b))
        }

        fun between(a: Layer, b: Layer, p: Double): Layer {
            // Mix what the eye sees (colour times opacity), so a fade never passes through a wrong colour.
            val o = a.opacity + (b.opacity - a.opacity) * p
            fun mix(x: Double, y: Double) = if (o <= 0) y else ((x * a.opacity * (1 - p) + y * b.opacity * p) / o).coerceIn(0.0, 1.0)
            return if (p >= 1) b else b.copy(opacity = o, color = app.lighttuner.core.Gains(mix(a.color.r, b.color.r), mix(a.color.g, b.color.g), mix(a.color.b, b.color.b)))
        }

        fun clock(at: Instant): String = DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT).withZone(ZoneId.systemDefault()).format(at)

        fun screenIsOn(context: Context) = context.getSystemService(PowerManager::class.java).isInteractive
    }
}
