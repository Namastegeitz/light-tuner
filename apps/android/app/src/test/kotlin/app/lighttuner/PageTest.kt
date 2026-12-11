package app.lighttuner

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import android.webkit.WebResourceRequest
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.shadows.ShadowSettings

/** The screen inside the app: what it can load, and what its buttons ask the phone to do. */
@RunWith(RobolectricTestRunner::class)
class PageTest {
    private val app: Context get() = RuntimeEnvironment.getApplication()
    private val activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
    private val bridge = PhoneBridge(activity)

    private class Request(private val url: String) : WebResourceRequest {
        override fun getUrl(): Uri = Uri.parse(url)
        override fun isForMainFrame() = true
        override fun isRedirect() = false
        override fun hasGesture() = false
        override fun getMethod() = "GET"
        override fun getRequestHeaders(): Map<String, String> = emptyMap()
    }

    @Test fun `every file the page names is inside the app`() {
        val client = shadowOf(activity.web).webViewClient
        val html = client.shouldInterceptRequest(activity.web, Request("${MainActivity.HOME}/index.html"))!!
        assertEquals("text/html", html.mimeType)
        val text = html.data.bufferedReader().readText()
        val files = Regex("(?:src|href)=\"\\./([^\"]+\\.(?:js|css))\"").findAll(text).map { it.groupValues[1] }.toList()
        assertTrue("$files", files.size >= 2)
        files.forEach { assertEquals(it, 200, (client.shouldInterceptRequest(activity.web, Request("${MainActivity.HOME}/$it"))!!).let { r -> if (r.statusCode == 0) 200 else r.statusCode }) }
    }

    @Test fun `nothing outside the app can load`() {
        val client = shadowOf(activity.web).webViewClient
        for (url in listOf("https://example.com/x.js", "http://appassets.androidplatform.net/index.html", "${MainActivity.HOME}/../data/cities.json", "${MainActivity.HOME}/missing.js", "file:///data/x"))
            assertEquals(url, 404, client.shouldInterceptRequest(activity.web, Request(url))!!.statusCode)
        assertTrue(client.shouldOverrideUrlLoading(activity.web, Request("https://doi.org/10.1/x")))
        assertEquals(Intent.ACTION_VIEW, shadowOf(activity).nextStartedActivity.action)
        assertTrue("other kinds of link are dropped", client.shouldOverrideUrlLoading(activity.web, Request("intent://evil#Intent;end")))
        assertNull(shadowOf(activity).nextStartedActivity)
    }

    @Test fun `the switch asks for permission first, then starts`() {
        ShadowSettings.setCanDrawOverlays(false)
        assertFalse(JSONObject(bridge.state()).getBoolean("allowed"))
        bridge.setOn(true)
        assertEquals(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, shadowOf(activity).nextStartedActivity.action)
        assertNull(shadowOf(RuntimeEnvironment.getApplication()).nextStartedService)
        assertFalse("not on until the layer is there", JSONObject(bridge.state()).getBoolean("on"))
        ShadowSettings.setCanDrawOverlays(true)
        bridge.setOn(true)
        assertEquals(TintService.ACTION_ON, shadowOf(RuntimeEnvironment.getApplication()).nextStartedService.action)
    }

    @Test fun `settings from the page reach the service, and junk does not`() {
        bridge.save("""{"settings":{"wake":360,"bed":1290}}""")
        assertEquals(1290, Store(app).settings().bed)
        bridge.save("not json")
        assertEquals(1290, Store(app).settings().bed)
        bridge.setOption("warmer", true)
        bridge.setOption("made-up", true)
        assertTrue(Store(app).options == LayerOptions(warmer = true))
    }

    @Test fun `the sun follows the phone to a new time zone`() {
        bridge.save("""{"settings":{"place":{"name":"New Jersey","lat":39.75,"lon":-74.98,"timeZone":"America/New_York"}}}""")
        val place = Store(app).settings(zone = java.time.ZoneId.of("Asia/Tokyo")).place
        assertNotNull(place)
        assertEquals("Asia/Tokyo", place!!.zone)
    }
}
