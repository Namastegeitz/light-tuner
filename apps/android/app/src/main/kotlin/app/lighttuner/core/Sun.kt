package app.lighttuner.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.PI
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.pow
import kotlin.math.round
import kotlin.math.sin
import kotlin.math.tan

sealed interface SunTimes {
    data class Normal(val sunrise: Instant, val sunset: Instant) : SunTimes
    /** The sun stays down all day. */
    data object NoSunrise : SunTimes
    /** The sun stays up all day. */
    data object NoSunset : SunTimes
}

private const val RAD = PI / 180
private const val HORIZON = 90.833
private const val DAY_MS = 86_400_000.0

private class Solar(val declination: Double, val equationOfTime: Double)

/** NOAA solar equations. A straight port of packages/core/src/sun.ts. */
private fun solar(t: Double): Solar {
    val c = (t / DAY_MS + 2440587.5 - 2451545) / 36525
    val l0 = (280.46646 + c * (36000.76983 + c * 0.0003032)) % 360
    val m = 357.52911 + c * (35999.05029 - 0.0001537 * c)
    val e = 0.016708634 - c * (0.000042037 + 0.0000001267 * c)
    val center = sin(m * RAD) * (1.914602 - c * (0.004817 + 0.000014 * c)) +
        sin(2 * m * RAD) * (0.019993 - 0.000101 * c) + sin(3 * m * RAD) * 0.000289
    val node = (125.04 - 1934.136 * c) * RAD
    val lambda = (l0 + center - 0.00569 - 0.00478 * sin(node)) * RAD
    val tilt0 = 23 + (26 + (21.448 - c * (46.815 + c * (0.00059 - c * 0.001813))) / 60) / 60
    val tilt = (tilt0 + 0.00256 * cos(node)) * RAD
    val y = tan(tilt / 2).pow(2)
    val l = l0 * RAD
    val mr = m * RAD
    val eq = (4 / RAD) * (y * sin(2 * l) - 2 * e * sin(mr) + 4 * e * y * sin(mr) * cos(2 * l) -
        0.5 * y * y * sin(4 * l) - 1.25 * e * e * sin(2 * mr))
    return Solar(asin(sin(tilt) * sin(lambda)), eq)
}

fun sunTimes(date: LocalDate, lat: Double, lon: Double, zone: ZoneId): SunTimes {
    val midday = instantAt(date, DAY / 2, zone).toEpochMilli().toDouble()
    var noon = floor(midday / DAY_MS) * DAY_MS + (720 - 4 * lon - solar(midday).equationOfTime) * 60000
    while (noon - midday > DAY_MS / 2) noon -= DAY_MS
    while (midday - noon > DAY_MS / 2) noon += DAY_MS

    fun find(side: Int): Any {
        var t = noon
        repeat(3) {
            val s = solar(t)
            val c = cos(HORIZON * RAD) / (cos(lat * RAD) * cos(s.declination)) - tan(lat * RAD) * tan(s.declination)
            if (c > 1) return SunTimes.NoSunrise
            if (c < -1) return SunTimes.NoSunset
            val dayStart = round((noon - (720 - 4 * lon) * 60000) / DAY_MS) * DAY_MS
            t = dayStart + (720 - 4 * lon - s.equationOfTime + side * 4 * (acos(c) / RAD)) * 60000
        }
        return t
    }
    val rise = find(-1)
    val set = find(1)
    if (rise === SunTimes.NoSunrise || set === SunTimes.NoSunrise) return SunTimes.NoSunrise
    if (rise === SunTimes.NoSunset || set === SunTimes.NoSunset) return SunTimes.NoSunset
    return SunTimes.Normal(Instant.ofEpochMilli((rise as Double).toLong()), Instant.ofEpochMilli((set as Double).toLong()))
}
