import Foundation
import JavaScriptCore

/// What the light is doing now. Made by the same tested engine as the web app and the Android app.
struct LightNow: Codable, Equatable, Sendable {
    var phase: String
    var title: String
    /// What comes next, such as "Wind-down at 8:00 pm". Empty when the light never changes.
    var next: String
    /// True from wind-down until morning.
    var evening: Bool
    var nextAt: Double?
    var windAt: Double?
    var bedAt: Double?

    var windDate: Date? { windAt.map { Date(timeIntervalSince1970: $0 / 1000) } }
}

struct LightChange: Codable, Sendable {
    var at: Double
    var phase: String
    var date: Date { Date(timeIntervalSince1970: at / 1000) }
}

/// Runs `engine/core.js`, built from packages/core, in Apple's JavaScriptCore. One engine for every phone.
final class Engine: @unchecked Sendable {
    static let shared = Engine()

    private let lock = NSLock()
    private let context: JSContext?
    private let core: JSValue?

    private init() {
        guard let url = Bundle.main.url(forResource: "core", withExtension: "js", subdirectory: "engine"),
              let source = try? String(contentsOf: url, encoding: .utf8),
              let context = JSContext() else {
            self.context = nil
            core = nil
            return
        }
        context.evaluateScript(source)
        self.context = context
        core = context.objectForKeyedSubscript("LightTunerCore")
    }

    var ready: Bool { core?.isObject == true }

    private func call<T: Decodable>(_ name: String, _ arguments: [Any]) -> T? {
        lock.lock()
        defer { lock.unlock() }
        guard let text = core?.invokeMethod(name, withArguments: arguments)?.toString(),
              let data = text.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }

    func now(at date: Date = Date(), saved: String = SharedStore.saved, zone: TimeZone = .current) -> LightNow? {
        call("now", [saved, date.timeIntervalSince1970 * 1000, zone.identifier])
    }

    /// Every change in the next `hours` hours, so widgets can update themselves.
    func changes(from date: Date, hours: Int, saved: String = SharedStore.saved, zone: TimeZone = .current) -> [LightChange] {
        call("changes", [saved, date.timeIntervalSince1970 * 1000, zone.identifier, hours]) ?? []
    }

    /// When each wind-down starts over the next `days` days, including one-night changes.
    func windDowns(from date: Date, days: Int, saved: String = SharedStore.saved, zone: TimeZone = .current) -> [Date] {
        let list: [Double] = call("windDowns", [saved, date.timeIntervalSince1970 * 1000, zone.identifier, days]) ?? []
        return list.map { Date(timeIntervalSince1970: $0 / 1000) }
    }
}
