package app.lighttuner

import app.lighttuner.core.Curve
import app.lighttuner.core.Gains
import app.lighttuner.core.Phase
import app.lighttuner.core.SunTimes
import app.lighttuner.core.brightnessToMultiplier
import app.lighttuner.core.dimLayer
import app.lighttuner.core.filterGains
import app.lighttuner.core.kelvinToRgb
import app.lighttuner.core.readableLayer
import app.lighttuner.core.solveLayer
import app.lighttuner.core.sunTimes
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** Both phones must agree, so this port is checked against values written by the tested TypeScript engine. */
@RunWith(RobolectricTestRunner::class)
@org.robolectric.annotation.Config(sdk = [35])
class CoreTest {
    private val dir = System.getProperty("shared.data")!!
    private val vectors = JSONObject(File(dir, "vectors.json").readText())
    private val curve = Curve(readCurve(File(dir, "curve.json").readText()))
    private fun rows(name: String) = vectors.getJSONArray(name).let { a -> List(a.length()) { a.getJSONObject(it) } }
    private fun JSONArray.gains() = Gains(getDouble(0), getDouble(1), getDouble(2))
    private fun same(label: String, a: Gains, b: Gains) {
        assertEquals(label, a.r, b.r, 1e-9); assertEquals(label, a.g, b.g, 1e-9); assertEquals(label, a.b, b.b, 1e-9)
    }

    @Test fun `sun times match`() {
        assertTrue(rows("sun").size >= 20)
        for (v in rows("sun")) {
            val d = v.getJSONArray("date")
            val got = sunTimes(LocalDate.of(d.getInt(0), d.getInt(1), d.getInt(2)), v.getDouble("lat"), v.getDouble("lon"), ZoneId.of(v.getString("zone")))
            when (v.getString("kind")) {
                "normal" -> {
                    got as SunTimes.Normal
                    assertEquals("$v", v.getLong("sunrise").toDouble(), got.sunrise.toEpochMilli().toDouble(), 5.0)
                    assertEquals("$v", v.getLong("sunset").toDouble(), got.sunset.toEpochMilli().toDouble(), 5.0)
                }
                "no sunrise" -> assertEquals("$v", SunTimes.NoSunrise, got)
                "no sunset" -> assertEquals("$v", SunTimes.NoSunset, got)
                else -> error("unknown kind in $v")
            }
        }
    }

    @Test fun `day curve matches`() {
        var checked = 0
        for (v in rows("curve")) {
            val zone = ZoneId.of(v.getString("zone"))
            val s = readSettings(v.getJSONObject("settings"))
            val points = v.getJSONArray("points")
            for (i in 0 until points.length()) {
                val p = points.getJSONArray(i)
                val now = Instant.ofEpochMilli(p.getLong(0))
                val label = "${v.getString("name")} at ${now.atZone(zone)}"
                val got = curve.at(now, s, zone)
                assertEquals(label, p.getString(1), got.phase.name.lowercase())
                assertEquals(label, p.getDouble(2), got.kelvin, 0.1)
                assertEquals(label, p.getDouble(3), got.red, 1e-4)
                assertEquals(label, p.getDouble(4), got.brightness, 1e-4)
                val next = curve.nextChange(now, s, zone)
                if (p.getLong(5) == 0L) assertNull(label, next) else {
                    assertEquals(label, p.getLong(5).toDouble(), next!!.at.toEpochMilli().toDouble(), 5.0)
                    assertEquals(label, p.getString(6), next.phase.name.lowercase())
                }
                val plan = curve.planAt(now, s, zone)
                if (!p.isNull(7)) assertEquals(label, p.getDouble(7), plan.wind, 1e-3)
                if (!p.isNull(8)) assertEquals(label, p.getDouble(8), plan.bed, 1e-3)
                checked++
            }
        }
        assertTrue("only $checked points", checked > 500)
    }

    @Test fun `colour and layers match`() {
        for (v in rows("layers")) {
            val gains = filterGains(v.getDouble("kelvin"), v.getDouble("red"))
            val m = brightnessToMultiplier(v.getDouble("brightness"))
            same("gains $v", v.getJSONArray("gains").gains(), gains)
            same("raw $v", v.getJSONArray("raw").gains(), kelvinToRgb(v.getDouble("kelvin")))
            for ((key, layer) in listOf("solve" to solveLayer(gains.map { it * m }), "readable" to readableLayer(gains, m))) {
                val e = v.getJSONArray(key)
                assertEquals("$key $v", e.getDouble(0), layer.opacity, 1e-6)
                assertEquals("$key $v", e.getDouble(1), layer.color.r, 1e-6)
                assertEquals("$key $v", e.getDouble(2), layer.color.g, 1e-6)
                assertEquals("$key $v", e.getDouble(3), layer.color.b, 1e-6)
                assertEquals("$key $v", e.getDouble(4), layer.contrast, 1e-4)
                if (e.length() > 5) assertEquals("$key $v", e.getDouble(5), layer.strength, 1e-6)
            }
            assertEquals("dim $v", v.getDouble("dim"), dimLayer(v.getDouble("brightness")).opacity, 1e-6)
        }
    }

    @Test fun `broken saved settings fall back to safe ones`() {
        val s = readSettings(JSONObject("""{"wake":"x","bed":99999,"mode":"??","warmth":900,"dimming":-5,"place":{"lat":500},"oneDay":{"nope":{"bed":1},"2026-12-11":{"bed":60}}}"""))
        assertEquals(420, s.wake)
        assertEquals(99999 % 1440, s.bed)
        assertEquals(50.0, s.warmth, 0.0)
        assertEquals(0.0, s.dimming, 0.0)
        assertNull(s.place)
        assertEquals(setOf(LocalDate.of(2026, 12, 11)), s.oneDay.keys)
        assertEquals(60, s.bedOn(LocalDate.of(2026, 12, 11)))
    }

    @Test fun `next wind-down is three hours before bed, tonight or tomorrow`() {
        val zone = ZoneId.of("America/New_York")
        val s = readSettings(null)
        val noon = LocalDate.of(2026, 12, 11).atTime(12, 0).atZone(zone)
        assertEquals(noon.withHour(20).toInstant(), curve.nextWindDown(noon.toInstant(), s, zone))
        assertEquals(noon.plusDays(1).withHour(20).toInstant(), curve.nextWindDown(noon.withHour(21).toInstant(), s, zone))
        assertEquals(Phase.WIND, curve.at(noon.withHour(21).toInstant(), s, zone).phase)
    }
}
