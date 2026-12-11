package app.lighttuner.core

import kotlin.math.ln
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/** Red, green and blue multipliers from 0 to 1. A port of packages/core/src/color.ts. */
data class Gains(val r: Double, val g: Double, val b: Double) {
    inline fun map(f: (Double) -> Double) = Gains(f(r), f(g), f(b))
    val lowest get() = min(r, min(g, b))
}

private const val GAMMA = 2.2

fun kelvinToRgb(kelvin: Double): Gains {
    val t = clamp(kelvin, 1000.0, 6600.0) / 100
    fun channel(v: Double) = clamp(v, 0.0, 255.0) / 255
    return Gains(1.0, channel(99.4708025861 * ln(t) - 161.1195681661), if (t <= 19) 0.0 else channel(138.5177312231 * ln(t - 10) - 305.0447927307))
}

fun filterGains(kelvin: Double, red: Double = 0.0): Gains {
    val raw = kelvinToRgb(min(kelvin, 6500.0))
    val white = kelvinToRgb(6500.0)
    val p = clamp((kelvin - 6000) / 500, 0.0, 1.0)
    return Gains(1.0, min(1.0, raw.g / lerp(1.0, white.g, p)) * (1 - red), min(1.0, raw.b / lerp(1.0, white.b, p)) * (1 - red))
}

fun brightnessToMultiplier(b: Double) = clamp(b, 0.0, 1.0).pow(1 / GAMMA)

fun luminance(c: Gains) = 0.2126 * c.r.pow(GAMMA) + 0.7152 * c.g.pow(GAMMA) + 0.0722 * c.b.pow(GAMMA)

/** [opacity] is the window's alpha and [color] its solid fill. [strength] is how much of the asked-for colour survived. */
data class Layer(val opacity: Double, val color: Gains, val contrast: Double, val strength: Double = 1.0)

/** The see-through layer that turns white into [target], keeping blacks as dark as possible. */
fun solveLayer(target: Gains, maxOpacity: Double = 0.8): Layer {
    val show = max(target.lowest, 1 - maxOpacity)
    val opacity = 1 - show
    val color = target.map { if (opacity <= 0) 0.0 else clamp((it - show) / opacity, 0.0, 1.0) }
    val black = color.map { it * opacity }
    return Layer(opacity, color, (luminance(black.map { it + show }) + 0.0005) / (luminance(black) + 0.0005))
}

/** The strongest colour that still keeps [minContrast]. Dimming is kept in full, because it leaves blacks black. */
fun readableLayer(gains: Gains, multiplier: Double, maxOpacity: Double = 0.8, minContrast: Double = 7.0): Layer {
    fun at(s: Double) = solveLayer(gains.map { lerp(1.0, it, s) * multiplier }, maxOpacity)
    val full = at(1.0)
    if (full.contrast >= minContrast) return full
    var lo = 0.0
    var hi = 1.0
    repeat(24) {
        val mid = (lo + hi) / 2
        if (at(mid).contrast >= minContrast) lo = mid else hi = mid
    }
    return at(lo).copy(strength = lo)
}

/** Plain black that only dims, for when the phone's own Night Light handles the colour. */
fun dimLayer(brightness: Double, maxOpacity: Double = 0.8): Layer =
    brightnessToMultiplier(brightness).let { solveLayer(Gains(it, it, it), maxOpacity) }
