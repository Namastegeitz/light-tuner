import AVFoundation
import SwiftUI
import UIKit
import UserNotifications
import WebKit
import WidgetKit

/// The main screen: the same tested page as the web app and the Android app, served from inside the app.
struct ScreenView: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView { Page.shared.web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

@MainActor
final class Page: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    static let shared = Page()
    static let home = URL(string: "lighttuner://app/index.html")!

    let web: WKWebView

    private override init() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: "lighttuner")
        config.websiteDataStore = .nonPersistent()
        config.allowsInlineMediaPlayback = false
        web = WKWebView(frame: .zero, configuration: config)
        super.init()
        config.userContentController.addUserScript(WKUserScript(source: Page.hostScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(Weak(self), name: "tuner")
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.allowsBackForwardNavigationGestures = false
        web.load(URLRequest(url: Page.home))
    }

    /// Tells the page it is inside the iPhone app, with what it saved last time.
    private static func hostScript() -> String {
        // Written as a JSON string, so nothing the page saved can break out of it.
        let saved = (try? JSONEncoder().encode(SharedStore.saved)).flatMap { String(data: $0, encoding: .utf8) } ?? "\"null\""
        return """
        window.LightTunerIOS = { saved: \(saved), torch: \(Lamp.available), reminders: \(SharedStore.reminders),
          post: function (m) { window.webkit.messageHandlers.tuner.postMessage(m); } };
        """
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let json = body["save"] as? String, json.utf8.count < 50_000 {
            SharedStore.saved = json
            WidgetCenter.shared.reloadAllTimelines()
            Task { await Reminders.update() }
        }
        if let on = body["stage"] as? Bool { UIApplication.shared.isIdleTimerDisabled = on }
        if let on = body["torch"] as? Bool { Lamp.torch(on) }
        if let sky = body["theme"] as? [Double], sky.count == 3 {
            Router.shared.dark = (0.2126 * sky[0] + 0.7152 * sky[1] + 0.0722 * sky[2]) / 255 < 0.5
        }
        if let on = body["reminders"] as? Bool {
            Task {
                let now = await Reminders.set(on)
                web.evaluateJavaScript("window.LightTunerIOS.reminders = \(now); window.lightTunerChanged && window.lightTunerChanged()", completionHandler: nil)
            }
        }
    }

    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        Router.shared.attach { [weak self] script in
            self?.web.evaluateJavaScript(script, completionHandler: nil)
        }
    }

    func webViewWebContentProcessDidTerminate(_ view: WKWebView) { view.load(URLRequest(url: Page.home)) }

    /// Only the built-in page loads here. Study links open in Safari, and shortcut links open the Shortcuts app.
    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if url.scheme == "lighttuner" { return .allow }
        if url.scheme == "https" || url.scheme == "shortcuts" { await UIApplication.shared.open(url) }
        return .cancel
    }
}

/// Stops the page and its message handler from keeping each other alive.
private final class Weak: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

/// Serves the files built into the app. Nothing loads from the internet.
final class Files: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.url(forResource: "www", withExtension: nil)?.standardizedFileURL

    func webView(_ view: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        guard let root, let file = Optional(root.appendingPathComponent(path).standardizedFileURL),
              file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Length": "0"])!)
            task.didReceive(Data())
            task.didFinish()
            return
        }
        let headers = ["Content-Type": Files.type(of: file.pathExtension), "Content-Length": String(data.count)]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ view: WKWebView, stop task: WKURLSchemeTask) {}

    static func type(of ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "woff2": return "font/woff2"
        case "json", "webmanifest": return "application/json"
        default: return "application/octet-stream"
        }
    }
}

/// The flashlight at its lowest level, as a reading light bounced off a wall.
enum Lamp {
    private static var device: AVCaptureDevice? { AVCaptureDevice.default(for: .video) }
    static var available: Bool { device?.hasTorch == true }

    static func torch(_ on: Bool) {
        guard let device, device.hasTorch else { return }
        do {
            try device.lockForConfiguration()
            defer { device.unlockForConfiguration() }
            if on { try device.setTorchModeOn(level: 0.02) } else if device.torchMode != .off { device.torchMode = .off }
        } catch {
            // Another app is using the camera. The page's own glow still works.
        }
    }
}

/// One quiet notification at each wind-down, for the next 30 days, moved whenever the times change.
enum Reminders {
    private static let days = 30

    static func set(_ on: Bool) async -> Bool {
        var allowed = false
        if on { allowed = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false }
        SharedStore.reminders = on && allowed
        await update()
        return SharedStore.reminders
    }

    static func update() async {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        guard SharedStore.reminders else { return }
        let status = await center.notificationSettings().authorizationStatus
        guard status == .authorized || status == .provisional else { return }
        for (i, at) in Engine.shared.windDowns(from: Date(), days: days).enumerated() {
            let content = UNMutableNotificationContent()
            content.title = "Time to wind down"
            content.body = "Your light gets warmer from now until bedtime."
            let when = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: at)
            try? await center.add(UNNotificationRequest(identifier: "wind-\(i)", content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false)))
        }
    }
}
