package app.lighttuner.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

enum class Mode { BEDTIME, SUN, CUSTOM, ALWAYS }

data class Place(val name: String, val lat: Double, val lon: Double, val zone: String)

/** A single day's own times. A missing value follows the everyday setting. */
data class OneDay(val wake: Int?, val bed: Int?)

data class Settings(
    val wake: Int = 420,
    val bed: Int = 1380,
    val oneDay: Map<LocalDate, OneDay> = emptyMap(),
    val mode: Mode = Mode.BEDTIME,
    val customStart: Int = 1200,
    val customEnd: Int = 420,
    val place: Place? = null,
    val warmth: Double = 0.0,
    val dimming: Double = 100.0,
    val deepDim: Boolean = false,
    val fade: Double = 60.0,
) {
    fun wakeOn(date: LocalDate) = oneDay[date]?.wake ?: wake
    fun bedOn(date: LocalDate) = oneDay[date]?.bed ?: bed
}

/** After a flight the picked city's sunset would be hours off, so use the new time zone's own city until the user picks again. */
fun activePlace(picked: Place?, cities: List<Place>, zone: ZoneId, now: Instant): Place? {
    if (picked != null) {
        if (picked.zone == zone.id) return picked
        val theirs = runCatching { ZoneId.of(picked.zone).rules.getOffset(now) }.getOrNull()
        if (theirs == zone.rules.getOffset(now)) return picked
    }
    return cities.firstOrNull { it.zone == zone.id }
}
