import AppIntents
import Combine
import Foundation

/// The parts of Light Tuner that Siri, widgets and Control Center can open.
enum Screen: String, AppEnum {
    case main, nightLight, breathe, restEyes

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Light Tuner screen"
    static let caseDisplayRepresentations: [Screen: DisplayRepresentation] = [
        .main: "Main screen", .nightLight: "Night light", .breathe: "Breathe", .restEyes: "Rest my eyes",
    ]

    /// The panel on the page.
    var panel: String? {
        switch self {
        case .main: return nil
        case .nightLight: return "lamp"
        case .breathe: return "air"
        case .restEyes: return "eye"
        }
    }
}

/// Opens the app on one screen. Used by Siri, Shortcuts and the Control Center button.
struct OpenScreenIntent: OpenIntent {
    static let title: LocalizedStringResource = "Open Light Tuner"
    static let description = IntentDescription("Opens Light Tuner on the screen you pick.")

    @Parameter(title: "Screen", default: .nightLight)
    var target: Screen

    init() {}
    init(_ target: Screen) { self.target = target }

    @MainActor
    func perform() async throws -> some IntentResult {
        Router.shared.open(target)
        return .result()
    }
}

/// Answers true from wind-down until morning, so a Shortcuts automation can switch the Color Filter.
struct IsEveningIntent: AppIntent {
    static let title: LocalizedStringResource = "Is it evening in Light Tuner?"
    static let description = IntentDescription("True from your wind-down until morning. Use it in a Shortcuts automation.")

    func perform() async throws -> some IntentResult & ReturnsValue<Bool> & ProvidesDialog {
        let now = Engine.shared.now()
        let words = [now?.title, now?.next].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ". ")
        return .result(value: now?.evening ?? false, dialog: "\(words.isEmpty ? "Light Tuner" : words)")
    }
}

/// Passes requests from Siri, widgets and Shortcuts to the page, waiting until it has loaded.
@MainActor
final class Router: ObservableObject {
    static let shared = Router()

    /// The page's sky is dark, so the status bar uses light text.
    @Published var dark = false

    private var deliver: ((String) -> Void)?
    private var waiting: [String] = []

    func open(_ screen: Screen) {
        guard let panel = screen.panel else { return }
        run("window.lightTunerOpen && window.lightTunerOpen('\(panel)')")
    }

    /// Apple's Shortcuts app sends the user back with how the shortcut went.
    func returned(from url: URL) {
        guard url.scheme == "lighttuner", let how = url.fragment, ["shortcut-success", "shortcut-cancel", "shortcut-error"].contains(how) else { return }
        run("location.hash = '#\(how)'")
    }

    func run(_ script: String) {
        if let deliver { deliver(script) } else { waiting.append(script) }
    }

    func attach(_ deliver: @escaping (String) -> Void) {
        self.deliver = deliver
        waiting.forEach(deliver)
        waiting = []
    }
}
