import Foundation

/// Saved settings, shared by the app and its widgets through an App Group. Nothing leaves the phone.
enum SharedStore {
    static let group = "group.app.lighttuner"
    private static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    /// The page's whole saved state, as the page wrote it.
    static var saved: String {
        get { defaults.string(forKey: "page") ?? "null" }
        set { defaults.set(newValue, forKey: "page") }
    }

    /// The user asked for wind-down reminders.
    static var reminders: Bool {
        get { defaults.bool(forKey: "reminders") }
        set { defaults.set(newValue, forKey: "reminders") }
    }
}
