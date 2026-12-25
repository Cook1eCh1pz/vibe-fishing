import AVFAudio
import SwiftUI

@main
struct TouchBassApp: App {
    @StateObject private var game = GameController()
    @Environment(\.scenePhase) private var phase

    init() {
        // Ambient: the game plays over the owner's own music and obeys the silent switch.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    var body: some Scene {
        WindowGroup {
            GameView(game: game)
                .ignoresSafeArea()
                .background(Color("Launch").ignoresSafeArea())
                .preferredColorScheme(.dark)
                .persistentSystemOverlays(.hidden)
                #if DEBUG
                .overlay(alignment: .top) { DebugProbe(game: game) }
                #endif
        }
        .onChange(of: phase) { _, phase in
            switch phase {
            case .active: game.becameActive()
            case .background: game.enteredBackground()
            default: break
            }
        }
    }
}
