import CoreMotion
import Foundation

/// The phone's own motion history (also seven days). It needs a permission but no entitlement,
/// so it still works after a sideload signer has removed HealthKit.
struct MotionReader {
    struct Activity { var start: Date; var active: Bool }

    /// A common rule of thumb: 10,000 steps burn about 400 kcal.
    static let kcalPerStep = 0.04

    var calendar: Calendar

    private func allowed(_ mayAsk: Bool) -> Bool {
        switch CMPedometer.authorizationStatus() {
        case .authorized: return true
        case .notDetermined: return mayAsk
        default: return false
        }
    }

    func read(_ mayAsk: Bool, _ now: Date) async -> HealthReading {
        guard CMPedometer.isStepCountingAvailable() else { return HealthReading(status: .unavailable) }
        guard allowed(mayAsk) else { return HealthReading(status: .denied) }
        let pedometer = CMPedometer()
        var days: Days = [:]
        for day in DayMath.intervals(now, calendar) {
            let steps = await withCheckedContinuation { done in
                pedometer.queryPedometerData(from: day.start, to: min(day.end, now)) { data, _ in
                    done.resume(returning: data?.numberOfSteps.intValue)
                }
            }
            guard let steps else { continue }
            days[DayMath.key(day.start, calendar)] = DayTotals(steps: steps, kcal: Int(Double(steps) * Self.kcalPerStep))
        }
        for (key, min) in await minutes(mayAsk, now) ?? [:] { days[key, default: DayTotals()].min = min }
        return HealthReading(days: days, status: days.isEmpty ? .denied : .ok)
    }

    /// Minutes spent walking, running or cycling, by day.
    func minutes(_ mayAsk: Bool, _ now: Date) async -> [String: Int]? {
        guard CMMotionActivityManager.isActivityAvailable(), allowed(mayAsk) else { return nil }
        let intervals = DayMath.intervals(now, calendar)
        let manager = CMMotionActivityManager()
        let found: [CMMotionActivity]? = await withCheckedContinuation { done in
            manager.queryActivityStarting(from: intervals.first!.start, to: now, to: OperationQueue()) { list, _ in
                done.resume(returning: list)
            }
        }
        guard let found else { return nil }
        let spans = Self.spans(found.map {
            Activity(start: $0.startDate, active: ($0.walking || $0.running || $0.cycling) && $0.confidence != .low)
        }, now)
        return Dictionary(uniqueKeysWithValues: intervals.map {
            (DayMath.key($0.start, calendar), Int(DayMath.minutes(spans, in: $0)))
        })
    }

    /// Each activity lasts until the next one starts.
    static func spans(_ list: [Activity], _ now: Date) -> [DateInterval] {
        zip(list, list.dropFirst().map(\.start) + [now]).compactMap { activity, end in
            activity.active && end > activity.start ? DateInterval(start: activity.start, end: end) : nil
        }
    }
}
