package app.lighttuner.core

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlin.math.max
import kotlin.math.min

const val DAY = 1440
internal const val MINUTE = 60_000.0

internal fun lerp(a: Double, b: Double, p: Double) = a * (1 - p) + b * p
internal fun clamp(v: Double, lo: Double, hi: Double) = min(hi, max(lo, v))

/** The instant when the wall clock shows [minutes] on [date]. A skipped time lands after the gap, a repeated one on its first pass. */
fun instantAt(date: LocalDate, minutes: Int, zone: ZoneId): Instant =
    ZonedDateTime.ofLocal(date.atStartOfDay().plusMinutes(minutes.toLong()), zone, null).toInstant()

internal fun minutesBetween(a: Instant, b: Instant) = (b.toEpochMilli() - a.toEpochMilli()) / MINUTE
internal fun Instant.plusMinutes(m: Double): Instant = Instant.ofEpochMilli(toEpochMilli() + (m * MINUTE).toLong())
