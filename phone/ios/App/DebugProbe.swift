#if DEBUG
import HealthKit
import SwiftUI

/// For the UI tests only; not compiled into Release.
/// `-tbSeedHealth` writes a sample walk to Health. `-tbProbe` exposes what the page was given and what it saved.
struct DebugProbe: View {
    @ObservedObject var game: GameController
    static let args = ProcessInfo.processInfo.arguments

    var body: some View {
        Color.clear.frame(width: 1, height: 1)
            .task { if Self.args.contains("-tbSeedHealth") { await seed() } }
            .overlay {
                if Self.args.contains("-tbProbe") {
                    Color.clear.frame(width: 1, height: 1)
                        .accessibilityElement()
                        .accessibilityIdentifier("probe")
                        .accessibilityLabel(text)
                        .onChange(of: text, initial: true) { _, text in NSLog("PROBE %@", text) }
                }
            }
    }

    private var text: String {
        let store = SaveStore.shared
        let wallet = store.save.flatMap { Core.bundled()?.widget($0, now: .now, width: 32, height: 32, seed: 1) }
        return """
        {"status":"\(game.lastReading?.status.rawValue ?? "none")",\
        "days":\(DayMath.json(game.lastReading?.days ?? [:])),\
        "rev":\(game.storedRev),"shared":\(store.isShared),\
        "steps":\(wallet?.steps ?? -1),"kcal":\(wallet?.kcal ?? -1),"minutes":\(wallet?.minutes ?? -1)}
        """
    }

    private func seed() async {
        let health = HKHealthStore()
        let share: Set<HKSampleType> = [HealthReader.steps, HealthReader.energy, HKObjectType.workoutType()]
        do {
            try await health.requestAuthorization(toShare: share, read: HealthReader.readTypes)
            // Kept inside today even when the test runs just after midnight.
            let from = Calendar.current.startOfDay(for: .now), to = from + 30 * 60
            try await health.save([
                HKQuantitySample(type: HealthReader.steps, quantity: HKQuantity(unit: .count(), doubleValue: 4321), start: from, end: to),
                HKQuantitySample(type: HealthReader.energy, quantity: HKQuantity(unit: .kilocalorie(), doubleValue: 210), start: from, end: to),
            ])
            let config = HKWorkoutConfiguration()
            config.activityType = .walking
            let builder = HKWorkoutBuilder(healthStore: health, configuration: config, device: .local())
            try await builder.beginCollection(at: from)
            try await builder.endCollection(at: to)
            _ = try await builder.finishWorkout()
        } catch { NSLog("seed: %@", "\(error)") }
        game.sync()
    }
}
#endif
