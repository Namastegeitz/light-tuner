package app.lighttuner

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Looper
import android.os.SystemClock
import android.service.quicksettings.Tile
import android.view.WindowManager
import android.widget.TextView
import app.lighttuner.core.Gains
import app.lighttuner.core.brightnessToMultiplier
import app.lighttuner.core.filterGains
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.TimeZone
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.android.controller.ServiceController
import org.robolectric.shadow.api.Shadow
import org.robolectric.shadows.ShadowSettings
import org.robolectric.shadows.ShadowWindowManagerImpl

/** Runs the real service, tile, widget and receivers on simulated Android 9, 13 and 15. (Simulating 16 needs Java 21.) */
@RunWith(RobolectricTestRunner::class)
class TintTest {
    private val app: Context get() = RuntimeEnvironment.getApplication()
    private val store by lazy { Store(app) }
    private val notes get() = app.getSystemService(NotificationManager::class.java)
    private var service: ServiceController<TintService>? = null
    private val home: TimeZone = TimeZone.getDefault()

    @Before fun setUp() {
        TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"))
        ShadowSettings.setCanDrawOverlays(true)
        setTime(12)
    }

    @After fun tearDown() {
        if (TintService.showing) service?.destroy()
        TimeZone.setDefault(home)
        millis = System::currentTimeMillis
        assertFalse("a test left the layer on", TintService.showing)
    }

    /** The app's clock starts at this time and then moves with the simulated phone. */
    private fun setTime(hour: Int, minute: Int = 0) {
        val start = SystemClock.uptimeMillis()
        val from = at(hour, minute)
        millis = { from + SystemClock.uptimeMillis() - start }
    }

    private fun settle(ms: Long = 1_500) = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms))
    private fun send(action: String, at: Long = 0): ServiceController<TintService> {
        val intent = Intent(app, TintService::class.java).setAction(action).putExtra(TintService.EXTRA_AT, at)
        val c = service?.takeIf { TintService.showing }?.withIntent(intent) ?: Robolectric.buildService(TintService::class.java, intent).create().also { service = it }
        c.startCommand(0, 1)
        settle()
        return c
    }
    private fun at(hour: Int, minute: Int = 0) = LocalDate.of(2026, 12, 11).atTime(hour, minute).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
    private fun layers() = Shadow.extract<ShadowWindowManagerImpl>(app.getSystemService(WindowManager::class.java)).views
    private fun note(): Notification = shadowOf(notes).allNotifications.first { it.channelId == App.CHANNEL_TINT }

    @Test fun `turning on adds one layer that never takes touches or focus`() {
        assertFalse(TintService.showing)
        send(TintService.ACTION_ON)
        assertTrue(TintService.showing)
        assertTrue(store.wanted)
        val views = layers()
        assertEquals(1, views.size)
        val p = views[0].layoutParams as WindowManager.LayoutParams
        assertEquals(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, p.type)
        val needed = WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        assertEquals(needed, p.flags and needed)
        send(TintService.ACTION_ON)
        assertEquals("a second start must not stack a second layer", 1, layers().size)
    }

    @Test fun `off removes the layer at once`() {
        send(TintService.ACTION_ON)
        val c = service!!
        c.withIntent(Intent(app, TintService::class.java).setAction(TintService.ACTION_OFF)).startCommand(0, 2)
        assertFalse(TintService.showing)
        assertFalse(store.wanted)
        assertTrue(layers().isEmpty())
        assertTrue(shadowOf(c.get()).isStoppedBySelf)
        c.destroy()
    }

    @Test fun `without the permission nothing is shown and nothing claims to be on`() {
        ShadowSettings.setCanDrawOverlays(false)
        send(TintService.ACTION_ON)
        assertFalse(TintService.showing)
        assertFalse(store.wanted)
        service!!.destroy()
    }

    @Test fun `taking the permission away while on turns every switch off`() {
        send(TintService.ACTION_ON)
        var told = 0
        TintService.onChange = { told++ }
        ShadowSettings.setCanDrawOverlays(false)
        settle(11_000)
        TintService.onChange = null
        assertFalse(TintService.showing)
        assertFalse(store.wanted)
        assertTrue(told > 0)
    }

    @Test fun `noon is clear, and the evening is warm but stays readable`() {
        store.page = """{"settings":{"wake":420,"bed":1380}}"""
        send(TintService.ACTION_ON)
        send(TintService.ACTION_PREVIEW, at(12))
        assertEquals(0.0, TintService.layer!!.opacity, 1e-6)
        send(TintService.ACTION_PREVIEW, at(21, 30))
        val evening = TintService.layer!!
        assertTrue("$evening", evening.opacity > 0.2 && evening.color.r > evening.color.b)
        send(TintService.ACTION_PREVIEW, at(23, 45))
        val night = TintService.layer!!
        assertTrue("$night", night.contrast >= 7 - 1e-6 && night.opacity <= 0.8 + 1e-9)
        val p = layers()[0].layoutParams as WindowManager.LayoutParams
        assertEquals("touches pass only if the window alpha carries the opacity", night.opacity.toFloat(), p.alpha, 1e-4f)
    }

    @Test fun `a preview ends by itself`() {
        send(TintService.ACTION_ON)
        val before = TintService.layer!!.opacity
        send(TintService.ACTION_PREVIEW, at(21, 30))
        assertTrue(TintService.layer!!.opacity > before + 0.1)
        settle(62_000)
        assertEquals(before, TintService.layer!!.opacity, 1e-3)
    }

    @Test fun `pause clears the screen for a minute and says so`() {
        store.page = """{"settings":{"mode":"always"}}"""
        send(TintService.ACTION_ON)
        assertTrue(TintService.layer!!.opacity > 0.1)
        assertEquals(listOf("Off", "Pause 1 minute"), note().actions.map { it.title.toString() })
        send(TintService.ACTION_PAUSE)
        assertTrue(TintService.paused)
        assertTrue("paused is still on", TintService.showing)
        assertEquals(0.0, TintService.layer!!.opacity, 1e-6)
        assertEquals(listOf("Off", "Resume"), note().actions.map { it.title.toString() })
        send(TintService.ACTION_RESUME)
        assertTrue(TintService.layer!!.opacity > 0.1)
    }

    @Test fun `the fade between layers never overshoots`() {
        val a = TintService.layerFor(store.curve.at(Instant.ofEpochMilli(at(12)), readSettings(null), ZoneId.systemDefault()), LayerOptions(), 0.8)
        val b = TintService.layerFor(store.curve.at(Instant.ofEpochMilli(at(23, 30)), readSettings(null), ZoneId.systemDefault()), LayerOptions(), 0.8)
        var last = a.opacity
        for (i in 0..100) {
            val m = TintService.between(a, b, i / 100.0)
            assertTrue(m.opacity >= last - 1e-9 && m.opacity <= b.opacity + 1e-9)
            assertTrue(listOf(m.color.r, m.color.g, m.color.b).all { it in 0.0..1.0 })
            last = m.opacity
        }
        assertEquals(b, TintService.between(a, b, 1.0))
    }

    /** Redrawing every frame, all evening, would drain the battery. */
    @Test fun `the layer rests between small steps`() {
        setTime(18, 45)
        send(TintService.ACTION_ON)
        val before = TintService.redraws
        var last = TintService.layer!!
        repeat(5 * 60) {
            settle(60_000)
            val next = TintService.layer!!
            assertTrue("a visible jump at minute $it", TintService.distance(last, next) < 0.06)
            last = next
        }
        assertTrue("by bedtime the layer is dark: $last", last.opacity > 0.5)
        val used = TintService.redraws - before
        assertTrue("$used redraws in five hours", used in 30..1_500)
    }

    @Test fun `Night Light mode only dims, and the warmer option is warmer`() {
        val point = store.curve.at(Instant.ofEpochMilli(at(23, 30)), readSettings(null), ZoneId.systemDefault())
        val dim = TintService.layerFor(point, LayerOptions(phoneColors = true), 0.8)
        assertEquals(Gains(0.0, 0.0, 0.0), dim.color)
        val calm = TintService.layerFor(point, LayerOptions(), 0.8)
        val warm = TintService.layerFor(point, LayerOptions(warmer = true), 0.8)
        assertTrue(warm.strength >= calm.strength && warm.contrast <= calm.contrast + 1e-9)
        assertTrue(brightnessToMultiplier(point.brightness) < 1 && filterGains(point.kelvin, point.red).b < 1)
    }

    @Config(sdk = [33, 35]) // Android 9 has no service types
    @Test fun `the service declares its type and the app cannot reach the internet`() {
        val info = app.packageManager.getPackageInfo(app.packageName, PackageManager.GET_PERMISSIONS or PackageManager.GET_SERVICES)
        val asked = info.requestedPermissions!!.toSet()
        assertFalse(Manifest.permission.INTERNET in asked)
        assertFalse(Manifest.permission.ACCESS_NETWORK_STATE in asked)
        assertFalse(Manifest.permission.SCHEDULE_EXACT_ALARM in asked)
        assertFalse(Manifest.permission.CAMERA in asked)
        assertFalse(Manifest.permission.BIND_ACCESSIBILITY_SERVICE in asked)
        assertEquals(ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE, info.services!!.first { it.name.endsWith("TintService") }.foregroundServiceType)
    }

    @Test fun `the tile shows the real state`() {
        val tile = Robolectric.buildService(TintTile::class.java).create().get()
        tile.onStartListening()
        assertEquals(Tile.STATE_INACTIVE, tile.qsTile.state)
        store.wanted = true
        tile.onStartListening()
        assertEquals("a saved wish is not the real state", Tile.STATE_INACTIVE, tile.qsTile.state)
        send(TintService.ACTION_ON)
        tile.onStartListening()
        assertEquals(Tile.STATE_ACTIVE, tile.qsTile.state)
        tile.onClick()
        assertEquals(TintService.ACTION_OFF, shadowOf(RuntimeEnvironment.getApplication()).nextStartedService.action)
    }

    @Test fun `the widget shows the real state and flips it`() {
        fun state() = TintWidget.views(app).apply(app, null).findViewById<TextView>(R.id.widget_state).text.toString()
        assertEquals("Off", state())
        send(TintService.ACTION_ON)
        assertEquals("On", state())
        val manager = AppWidgetManager.getInstance(app)
        val id = shadowOf(manager).createWidget(TintWidget::class.java, R.layout.widget)
        TintWidget.update(app)
        assertEquals("On", shadowOf(manager).getViewFor(id).findViewById<TextView>(R.id.widget_state).text.toString())
        assertEquals(1, manager.getAppWidgetIds(ComponentName(app, TintWidget::class.java)).size)
    }

    @Test fun `after a restart the tint returns only if it was on`() {
        val shadow = shadowOf(RuntimeEnvironment.getApplication())
        SystemEvents().onReceive(app, Intent(Intent.ACTION_BOOT_COMPLETED))
        assertNull(shadow.nextStartedService)
        store.wanted = true
        SystemEvents().onReceive(app, Intent(Intent.ACTION_BOOT_COMPLETED))
        assertEquals(TintService.ACTION_ON, shadow.nextStartedService.action)
        SystemEvents().onReceive(app, Intent(Intent.ACTION_TIMEZONE_CHANGED))
        assertNull("a time change alone must not start it", shadow.nextStartedService)
    }

    @Test fun `the wind-down reminder is off by default, set when asked and moves with bedtime`() {
        val alarms = shadowOf(app.getSystemService(AlarmManager::class.java))
        val noon = Instant.ofEpochMilli(at(12))
        assertNull(Reminders.schedule(app, noon))
        assertTrue(alarms.scheduledAlarms.isEmpty())
        store.options = LayerOptions(remindWind = true)
        assertEquals(at(20), Reminders.schedule(app, noon)!!.toEpochMilli())
        store.page = JSONObject("""{"settings":{"bed":1440}}""").put("settings", JSONObject().put("bed", 1320)).toString()
        assertEquals(at(19), Reminders.schedule(app, noon)!!.toEpochMilli())
        assertEquals("only ever one alarm", 1, alarms.scheduledAlarms.size)
        ReminderReceiver().onReceive(app, Intent())
        assertNotNull(shadowOf(notes).allNotifications.firstOrNull { it.channelId == App.CHANNEL_REMINDERS })
        store.options = LayerOptions()
        Reminders.schedule(app, noon)
        assertTrue(alarms.scheduledAlarms.isEmpty())
    }

    @Test fun `eye breaks come after 20 minutes of tint, only if asked`() {
        fun breaks() = shadowOf(notes).allNotifications.count { it.extras.getString(Notification.EXTRA_TITLE) == "Rest your eyes" }
        send(TintService.ACTION_ON)
        settle(21 * 60_000L)
        assertEquals(0, breaks())
        store.options = LayerOptions(remindBreak = true)
        settle(19 * 60_000L)
        assertEquals(0, breaks())
        settle(2 * 60_000L)
        assertEquals(1, breaks())
    }
}
