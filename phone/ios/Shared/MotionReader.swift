import CoreMotion
import Foundation

/// The phone's own step history (also seven days). It needs a permission but no entitlement,
/// so it still works after a sideload signer has removed HealthKit.
struct MotionReader {
    var calendar: Calendar

    /// The same rates core.js uses for a player without a Watch.
    static func totals(steps: Int) -> DayTotals { DayTotals(steps: steps, kcal: steps * 4 / 100, min: steps / 100) }

    func read(_ mayAsk: Bool, _ now: Date) async -> HealthReading {
        guard CMPedometer.isStepCountingAvailable() else { return HealthReading(status: .unavailable) }
        switch CMPedometer.authorizationStatus() {
        case .authorized: break
        case .notDetermined where mayAsk: break
        default: return HealthReading(status: .denied)
        }
        let pedometer = CMPedometer()
        var days: Days = [:]
        for day in DayMath.intervals(now, calendar) {
            let steps = await withCheckedContinuation { done in
                pedometer.queryPedometerData(from: day.start, to: min(day.end, now)) { data, _ in
                    done.resume(returning: data?.numberOfSteps.intValue)
                }
            }
            if let steps { days[DayMath.key(day.start, calendar)] = Self.totals(steps: steps) }
        }
        return HealthReading(days: days, status: days.isEmpty ? .denied : .ok)
    }
}
