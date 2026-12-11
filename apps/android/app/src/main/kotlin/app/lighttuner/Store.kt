package app.lighttuner

import android.content.Context
import android.content.SharedPreferences
import app.lighttuner.core.Curve
import app.lighttuner.core.CurveData
import app.lighttuner.core.Mode
import app.lighttuner.core.OneDay
import app.lighttuner.core.Place
import app.lighttuner.core.Settings
import app.lighttuner.core.Step
import app.lighttuner.core.activePlace
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONArray
import org.json.JSONObject

/** How the user wants the phone layer to behave. Separate from the day schedule. */
data class LayerOptions(
    /** The phone's own Night Light handles colour, so the layer is plain black and only dims. */
    val phoneColors: Boolean = false,
    /** Allows warmer colour than 7 to 1 contrast. Text gets harder to read. */
    val warmer: Boolean = false,
    val remindWind: Boolean = false,
    val remindBreak: Boolean = false,
)

/** Saved settings and the shared data files. Everything stays in this app's private storage. */
class Store(private val context: Context) {
    private val prefs: SharedPreferences = context.getSharedPreferences("light-tuner", Context.MODE_PRIVATE)

    /** Whether the user last asked for the tint to be on. Only used to bring it back after a restart. The real state is [TintService.showing]. */
    var wanted: Boolean
        get() = prefs.getBoolean("wanted", false)
        set(v) = prefs.edit().putBoolean("wanted", v).apply()

    /** The page's whole saved state, kept as text so a new version of the page can add to it. */
    var page: String
        get() = prefs.getString("page", null) ?: "null"
        set(v) = prefs.edit().putString("page", v).apply()

    var options: LayerOptions
        get() = LayerOptions(prefs.getBoolean("phoneColors", false), prefs.getBoolean("warmer", false), prefs.getBoolean("remindWind", false), prefs.getBoolean("remindBreak", false))
        set(v) = prefs.edit().putBoolean("phoneColors", v.phoneColors).putBoolean("warmer", v.warmer)
            .putBoolean("remindWind", v.remindWind).putBoolean("remindBreak", v.remindBreak).apply()

    val curve: Curve by lazy { Curve(readCurve(asset("data/curve.json"))) }
    private val cities: List<Place> by lazy {
        val rows = JSONArray(asset("data/cities.json"))
        List(rows.length()) { i -> rows.getJSONArray(i).let { Place(it.getString(0), it.getDouble(1), it.getDouble(2), it.getString(3)) } }
    }

    private fun asset(name: String) = context.assets.open(name).bufferedReader().use { it.readText() }

    /** The schedule to use right now, with sun times for wherever the phone is. */
    fun settings(now: Instant = now(), zone: ZoneId = ZoneId.systemDefault()): Settings {
        val saved = runCatching { readSettings(JSONObject(page).optJSONObject("settings")) }.getOrElse { Settings() }
        return saved.copy(place = activePlace(saved.place, cities, zone, now))
    }
}

fun readCurve(text: String): CurveData {
    val o = JSONObject(text)
    fun step(s: JSONObject) = Step(s.getDouble("kelvin"), s.getDouble("brightness"))
    val wind = o.getJSONArray("windDown")
    return CurveData(
        o.getDouble("wakeFadeMinutes"), o.getDouble("morningMinutes"), o.getDouble("windDownMinutes"), o.getDouble("nightFadeMinutes"),
        o.getDouble("minimumDayMinutes"), o.getDouble("brightnessFloor"), step(o.getJSONObject("full")), step(o.getJSONObject("late")),
        List(wind.length()) { step(wind.getJSONObject(it)) }, o.getJSONObject("night").getDouble("brightness"),
    )
}

/** Reads the page's settings. Anything missing or broken falls back to its default. */
fun readSettings(o: JSONObject?): Settings {
    val d = Settings()
    if (o == null) return d
    fun number(key: String, lo: Double, hi: Double, fallback: Double) =
        (o.opt(key) as? Number)?.toDouble()?.takeIf { it.isFinite() }?.coerceIn(lo, hi) ?: fallback
    fun minutes(from: JSONObject, key: String): Int? = (from.opt(key) as? Number)?.toDouble()?.takeIf { it.isFinite() }?.let { Math.floorMod(Math.round(it), 1440L).toInt() }
    val days = o.optJSONObject("oneDay")
    val oneDay = buildMap {
        days?.keys()?.forEach { key ->
            val date = runCatching { LocalDate.parse(key) }.getOrNull()
            val day = days.optJSONObject(key)
            if (date != null && day != null) put(date, OneDay(minutes(day, "wake"), minutes(day, "bed")))
        }
    }
    val place = o.optJSONObject("place")?.let { p ->
        val lat = p.optDouble("lat")
        val lon = p.optDouble("lon")
        if (lat in -90.0..90.0 && lon in -180.0..180.0) Place(p.optString("name"), lat, lon, p.optString("timeZone")) else null
    }
    return Settings(
        wake = minutes(o, "wake") ?: d.wake, bed = minutes(o, "bed") ?: d.bed, oneDay = oneDay,
        mode = when (o.optString("mode")) { "sun" -> Mode.SUN; "custom" -> Mode.CUSTOM; "always" -> Mode.ALWAYS; else -> Mode.BEDTIME },
        customStart = minutes(o, "customStart") ?: d.customStart, customEnd = minutes(o, "customEnd") ?: d.customEnd,
        place = place, warmth = number("warmth", -50.0, 50.0, d.warmth), dimming = number("dimming", 0.0, 100.0, d.dimming),
        deepDim = o.optBoolean("deepDim", d.deepDim), fade = number("fade", 1.0, 240.0, d.fade),
    )
}
