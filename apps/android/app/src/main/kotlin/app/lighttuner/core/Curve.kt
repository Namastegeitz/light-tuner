package app.lighttuner.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

enum class Phase { MORNING, DAY, LATE, WIND, NIGHT }

data class Step(val kelvin: Double, val brightness: Double)

/** The editable numbers from packages/core/data/curve.json. */
data class CurveData(
    val wakeFadeMinutes: Double, val morningMinutes: Double, val windDownMinutes: Double, val nightFadeMinutes: Double,
    val minimumDayMinutes: Double, val brightnessFloor: Double, val full: Step, val late: Step, val windDown: List<Step>, val nightBrightness: Double,
)

/** One waking day, in real minutes since waking. */
data class Plan(
    val date: LocalDate, val wakeAt: Instant, val morningEnd: Double, val late: Double?, val easeStart: Double,
    val wind: Double, val bed: Double, val red: Double, val wakeFade: Double, val end: Double,
)

/** [red] runs from 0 to 1 as green and blue are removed. At 1 only red is left. */
data class CurvePoint(val phase: Phase, val kelvin: Double, val red: Double, val brightness: Double)

data class Change(val phase: Phase, val at: Instant)

/** The day curve. A port of packages/core/src/curve.ts, checked against its exported values. */
class Curve(private val c: CurveData) {
    private class Anchors(val wake: Instant, val bed: Instant?, val start: Instant?, val sun: SunTimes?)

    private fun anchors(date: LocalDate, s: Settings, zone: ZoneId): Anchors {
        val sun = s.place?.let { sunTimes(date, it.lat, it.lon, zone) }
        if (s.mode == Mode.SUN && sun is SunTimes.Normal) return Anchors(sun.sunrise, null, sun.sunset, sun)
        if (s.mode == Mode.CUSTOM) {
            val wake = instantAt(date, s.customEnd, zone)
            var start = instantAt(date, s.customStart, zone)
            if (start <= wake) start = instantAt(date.plusDays(1), s.customStart, zone)
            return Anchors(wake, null, start, sun)
        }
        val wake = s.wakeOn(date)
        val bed = s.bedOn(date)
        return Anchors(instantAt(date, wake, zone), instantAt(if (bed > wake) date else date.plusDays(1), bed, zone), null, sun)
    }

    fun planAt(now: Instant, s: Settings, zone: ZoneId): Plan {
        var date = now.atZone(zone).toLocalDate().plusDays(1)
        var a = anchors(date, s, zone)
        var i = 0
        while (i++ < 3 && a.wake > now) {
            date = date.minusDays(1)
            a = anchors(date, s, zone)
        }
        val end = minutesBetween(a.wake, anchors(date.plusDays(1), s, zone).wake)
        val bed: Double
        val wind: Double
        if (a.start != null) {
            wind = min(minutesBetween(a.wake, a.start), end - 60)
            bed = wind + min(c.windDownMinutes, (end - wind) * 0.6)
        } else {
            bed = min(max(c.minimumDayMinutes, minutesBetween(a.wake, a.bed!!)), end - c.wakeFadeMinutes)
            wind = max(bed - c.windDownMinutes, bed * 0.4)
        }
        val morningEnd = min(c.morningMinutes, wind)
        val sun = a.sun
        val sunset = if (sun is SunTimes.Normal && s.mode == Mode.BEDTIME) minutesBetween(a.wake, sun.sunset) else null
        val late = sunset?.takeIf { it > morningEnd && it < wind }
        val ease = min(s.fade, wind / 2)
        val night = end - bed
        return Plan(
            date, a.wake, morningEnd, late, min(late ?: Double.POSITIVE_INFINITY, wind - ease), wind, bed,
            bed + min(s.fade, min(c.nightFadeMinutes, night / 2)), end - min(max(1.0, s.fade / 2), night / 2), end,
        )
    }

    private fun warmed(kelvin: Double, s: Settings) =
        clamp(c.full.kelvin - (c.full.kelvin - kelvin) * (1 + s.warmth / 100), c.windDown.last().kelvin, c.full.kelvin)

    private fun dimmed(brightness: Double, s: Settings): Double {
        val b = lerp(1.0, brightness, s.dimming / 100)
        return if (s.deepDim) b else max(c.brightnessFloor, b)
    }

    fun at(now: Instant, s: Settings, zone: ZoneId): CurvePoint {
        if (s.mode == Mode.ALWAYS) return c.windDown[2].let { CurvePoint(Phase.WIND, warmed(it.kelvin, s), 0.0, dimmed(it.brightness, s)) }
        val p = planAt(now, s, zone)
        val x = minutesBetween(p.wakeAt, now)
        val phase = when {
            x < p.morningEnd -> Phase.MORNING
            x >= p.bed -> Phase.NIGHT
            x >= p.wind -> Phase.WIND
            p.late != null && x >= p.late -> Phase.LATE
            else -> Phase.DAY
        }
        var kelvin = c.full.kelvin
        var brightness = c.full.brightness
        var red = 0.0
        val steps = c.windDown
        if (x >= p.easeStart && x < p.wind) {
            val q = (x - p.easeStart) / (p.wind - p.easeStart)
            kelvin = lerp(c.full.kelvin, c.late.kelvin, q)
            brightness = lerp(c.full.brightness, c.late.brightness, q)
        } else if (phase == Phase.WIND) {
            val h = (x - p.wind) / (p.bed - p.wind) * (steps.size - 1)
            val i = min(steps.size - 2, floor(h).toInt())
            kelvin = lerp(steps[i].kelvin, steps[i + 1].kelvin, h - i)
            brightness = lerp(steps[i].brightness, steps[i + 1].brightness, h - i)
        } else if (phase == Phase.NIGHT) {
            val down = clamp((x - p.bed) / (p.red - p.bed), 0.0, 1.0)
            val up = clamp((x - p.wakeFade) / (p.end - p.wakeFade), 0.0, 1.0)
            kelvin = lerp(steps.last().kelvin, c.full.kelvin, up)
            red = if (up > 0) 1 - min(1.0, up * 3) else down
            brightness = if (up > 0) lerp(c.nightBrightness, c.full.brightness, up) else lerp(steps.last().brightness, c.nightBrightness, down)
        }
        return CurvePoint(phase, warmed(kelvin, s), red, dimmed(brightness, s))
    }

    fun nextChange(now: Instant, s: Settings, zone: ZoneId): Change? {
        if (s.mode == Mode.ALWAYS) return null
        val p = planAt(now, s, zone)
        val x = minutesBetween(p.wakeAt, now)
        val marks = listOfNotNull(p.morningEnd to Phase.DAY, p.late?.let { it to Phase.LATE }, p.wind to Phase.WIND, p.bed to Phase.NIGHT, p.end to Phase.MORNING)
        val (at, phase) = marks.firstOrNull { it.first > x + 1e-6 } ?: marks.last()
        return Change(phase, p.wakeAt.plusMinutes(at))
    }

    /** The next time wind-down starts, strictly after [now]. Null in always-on mode. */
    fun nextWindDown(now: Instant, s: Settings, zone: ZoneId): Instant? {
        if (s.mode == Mode.ALWAYS) return null
        var t = now
        repeat(12) {
            val change = nextChange(t, s, zone) ?: return null
            if (change.phase == Phase.WIND && change.at > now) return change.at
            t = change.at.plusMillis(1000)
        }
        return null
    }
}
