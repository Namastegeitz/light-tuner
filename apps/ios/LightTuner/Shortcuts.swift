import AppIntents

/// Phrases Siri knows without any setup.
struct TunerShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: OpenScreenIntent(.nightLight),
            phrases: ["\(.applicationName) night light", "Start the \(.applicationName) night light"],
            shortTitle: "Night light",
            systemImageName: "moon.stars"
        )
        AppShortcut(
            intent: IsEveningIntent(),
            phrases: ["Is it evening in \(.applicationName)", "What is \(.applicationName) doing"],
            shortTitle: "Light now",
            systemImageName: "sun.horizon"
        )
    }
}
