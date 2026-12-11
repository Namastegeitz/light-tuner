import SwiftUI

@main
struct LightTunerApp: App {
    @StateObject private var router = Router.shared
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            ScreenView()
                .ignoresSafeArea()
                .background(Color(red: 0x35 / 255, green: 0x10 / 255, blue: 0x29 / 255))
                .preferredColorScheme(router.dark ? .dark : .light)
                .onOpenURL { Router.shared.returned(from: $0) }
        }
        .onChange(of: phase) { _, now in
            if now == .active { Task { await Reminders.update() } }
            // The flashlight never stays on behind the user's back.
            if now != .active { Lamp.torch(false) }
        }
    }
}
