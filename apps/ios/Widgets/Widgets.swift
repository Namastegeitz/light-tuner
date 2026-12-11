import AppIntents
import SwiftUI
import WidgetKit

@main
struct TunerWidgets: WidgetBundle {
    var body: some Widget {
        LightWidget()
        NightLightControl()
    }
}

struct LightEntry: TimelineEntry {
    let date: Date
    let now: LightNow?
}

/// Works out the whole next day of changes up front, so the widget updates on time without the app.
struct LightProvider: TimelineProvider {
    func placeholder(in context: Context) -> LightEntry {
        LightEntry(date: Date(), now: LightNow(phase: "wind", title: "Winding down", next: "Deepest tint at 11:00 pm", evening: true))
    }

    func getSnapshot(in context: Context, completion: @escaping (LightEntry) -> Void) {
        completion(entry(at: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<LightEntry>) -> Void) {
        let start = Date()
        let dates = [start] + Engine.shared.changes(from: start, hours: 24).map { $0.date.addingTimeInterval(1) }
        let refresh = (dates.last ?? start).addingTimeInterval(60)
        completion(Timeline(entries: dates.map(entry(at:)), policy: .after(refresh)))
    }

    private func entry(at date: Date) -> LightEntry { LightEntry(date: date, now: Engine.shared.now(at: date)) }
}

/// The same sky colors as the main screen.
private func sky(_ phase: String?) -> (Color, Color) {
    func rgb(_ hex: UInt32) -> Color { Color(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255) }
    switch phase {
    case "morning": return (rgb(0xFFDF86), rgb(0x2E1D00))
    case "day": return (rgb(0x6FC3F5), rgb(0x06263B))
    case "late": return (rgb(0xFF9F70), rgb(0x36101A))
    case "night": return (rgb(0x1A0406), rgb(0xFFF1E6))
    default: return (rgb(0x351029), rgb(0xFFF1E6))
    }
}

private func symbol(_ phase: String?) -> String {
    switch phase {
    case "morning": return "sunrise"
    case "day": return "sun.max"
    case "late": return "sun.haze"
    case "night": return "moon.stars"
    default: return "sunset"
    }
}

struct LightView: View {
    @Environment(\.widgetFamily) private var family
    let entry: LightEntry

    private var title: String { entry.now?.title ?? "Light Tuner" }
    private var next: String { entry.now?.next ?? "Open the app once to start." }

    /// Counts down to wind-down while it is still ahead.
    @ViewBuilder private var countdown: some View {
        if let wind = entry.now?.windDate, wind > entry.date {
            Text("Wind-down in \(Text(wind, style: .relative))")
        } else {
            Text(next)
        }
    }

    var body: some View {
        let (background, ink) = sky(entry.now?.phase)
        Group {
            switch family {
            case .accessoryCircular:
                ZStack {
                    AccessoryWidgetBackground()
                    Image(systemName: symbol(entry.now?.phase)).font(.title2)
                }
            case .accessoryInline:
                Label(title, systemImage: symbol(entry.now?.phase))
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    Label(title, systemImage: symbol(entry.now?.phase)).font(.headline)
                    countdown.font(.body)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            default:
                VStack(alignment: .leading, spacing: 6) {
                    Image(systemName: symbol(entry.now?.phase)).font(.title)
                    Spacer(minLength: 0)
                    Text(title).font(.headline)
                    countdown.font(.subheadline)
                }
                .foregroundStyle(ink)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .containerBackground(for: .widget) { family.isAccessory ? Color.clear : background }
    }
}

private extension WidgetFamily {
    var isAccessory: Bool { self == .accessoryCircular || self == .accessoryInline || self == .accessoryRectangular }
}

struct LightWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LightTuner.Now", provider: LightProvider()) { LightView(entry: $0) }
            .configurationDisplayName("Light Tuner")
            .description("What your light is doing, and a countdown to wind-down.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

/// A Control Center and Lock Screen button that opens the night light.
struct NightLightControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "LightTuner.NightLight") {
            ControlWidgetButton(action: OpenScreenIntent(.nightLight)) {
                Label("Night light", systemImage: "moon.stars")
            }
        }
        .displayName("Night light")
        .description("Opens the Light Tuner night light.")
    }
}
