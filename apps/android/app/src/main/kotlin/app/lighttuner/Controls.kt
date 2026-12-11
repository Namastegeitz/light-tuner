package app.lighttuner

import android.app.AlarmManager
import android.app.Application
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings as SystemSettings
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.widget.RemoteViews
import java.time.Instant
import java.time.ZoneId

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        val notes = getSystemService(NotificationManager::class.java)
        notes.createNotificationChannel(NotificationChannel(CHANNEL_TINT, getString(R.string.channel_tint), NotificationManager.IMPORTANCE_LOW).apply {
            description = getString(R.string.channel_tint_about)
            setShowBadge(false)
        })
        notes.createNotificationChannel(NotificationChannel(CHANNEL_REMINDERS, getString(R.string.channel_reminders), NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = getString(R.string.channel_reminders_about)
            setShowBadge(false)
        })
    }

    companion object {
        const val CHANNEL_TINT = "tint"
        const val CHANNEL_REMINDERS = "reminders"
    }
}

/** The Quick Settings tile. It shows whether the layer is really there, not the last tap. */
class TintTile : TileService() {
    override fun onStartListening() = render()

    override fun onClick() {
        if (!TintService.showing && !SystemSettings.canDrawOverlays(this)) { openApp(); return }
        if (!TintService.send(this, if (TintService.showing) TintService.ACTION_OFF else TintService.ACTION_ON)) openApp()
    }

    private fun render() {
        val tile = qsTile ?: return
        val on = TintService.showing
        tile.state = if (on) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        if (Build.VERSION.SDK_INT >= 29) tile.subtitle = getString(if (on) R.string.on else R.string.off)
        tile.updateTile()
    }

    private fun openApp() {
        val intent = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PendingIntent.getActivity(this, 1, intent, PendingIntent.FLAG_IMMUTABLE))
        else @Suppress("DEPRECATION", "StartActivityAndCollapseDeprecated") startActivityAndCollapse(intent)
    }

    companion object {
        fun update(context: Context) = requestListeningState(context, ComponentName(context, TintTile::class.java))
    }
}

/** The home-screen widget: one tap on or off. */
class TintWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = ids.forEach { manager.updateAppWidget(it, views(context)) }

    companion object {
        fun views(context: Context): RemoteViews {
            val on = TintService.showing
            val ready = SystemSettings.canDrawOverlays(context)
            val tap = if (on || ready) TintService.intent(context, if (on) TintService.ACTION_OFF else TintService.ACTION_ON)
            else PendingIntent.getActivity(context, 2, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            return RemoteViews(context.packageName, R.layout.widget).apply {
                setTextViewText(R.id.widget_state, context.getString(if (on) R.string.on else R.string.off))
                setTextViewText(R.id.widget_hint, context.getString(if (on) R.string.tap_to_turn_off else if (ready) R.string.tap_to_turn_on else R.string.needs_permission))
                setOnClickPendingIntent(R.id.widget, tap)
            }
        }

        fun update(context: Context) {
            val manager = AppWidgetManager.getInstance(context) ?: return
            manager.getAppWidgetIds(ComponentName(context, TintWidget::class.java)).forEach { manager.updateAppWidget(it, views(context)) }
        }
    }
}

/** Brings the tint back after a restart or update, and moves reminders when the clock or time zone changes. */
class SystemEvents : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val restarted = intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        if (restarted && Store(context).wanted) TintService.send(context, TintService.ACTION_ON)
        if (restarted) TintWidget.update(context)
        Reminders.schedule(context)
    }
}

/** Wind-down reminders by alarm, so they arrive with the tint off too. Eye breaks come from [TintService], which knows when the screen is on. */
object Reminders {
    private const val WIND = 2
    private const val BREAK = 3
    private const val WINDOW = 10 * 60_000L

    private fun alarm(context: Context) = PendingIntent.getBroadcast(context, 0, Intent(context, ReminderReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /** Sets the next wind-down reminder, or clears it. Returns when it will arrive, for tests. */
    fun schedule(context: Context, now: Instant = now()): Instant? {
        val store = Store(context)
        val alarms = context.getSystemService(AlarmManager::class.java)
        alarms.cancel(alarm(context))
        if (!store.options.remindWind) return null
        val zone = ZoneId.systemDefault()
        val at = store.curve.nextWindDown(now, store.settings(now, zone), zone) ?: return null
        // Inexact on purpose: exact alarms need a special permission, and a few minutes do not matter here.
        alarms.setWindow(AlarmManager.RTC_WAKEUP, at.toEpochMilli(), WINDOW, alarm(context))
        return at
    }

    fun showWind(context: Context) {
        val store = Store(context)
        val zone = ZoneId.systemDefault()
        val plan = store.curve.planAt(now(), store.settings(), zone)
        show(context, WIND, context.getString(R.string.remind_wind_title), context.getString(R.string.remind_wind_text, TintService.clock(plan.wakeAt.plusMillis((plan.bed * 60_000).toLong()))))
    }

    fun showBreak(context: Context) = show(context, BREAK, context.getString(R.string.remind_break_title), context.getString(R.string.remind_break_text))

    private fun show(context: Context, id: Int, title: String, text: String) {
        val note = Notification.Builder(context, App.CHANNEL_REMINDERS)
            .setSmallIcon(R.drawable.ic_tint).setContentTitle(title).setContentText(text).setAutoCancel(true)
            .setTimeoutAfter(if (id == BREAK) 60_000 else 3_600_000)
            .setContentIntent(PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
            .build()
        context.getSystemService(NotificationManager::class.java).notify(id, note)
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (Store(context).options.remindWind) Reminders.showWind(context)
        Reminders.schedule(context)
    }
}
