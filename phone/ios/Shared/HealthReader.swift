import Foundation
import HealthKit

/// Reads the last week from Apple Health, and never writes to it.
struct HealthReader {
    let store = HKHealthStore()
    var calendar: Calendar = {
        // Day keys are Gregorian even on a phone set to another calendar.
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        return c
    }()

    static let steps = HKQuantityType(.stepCount)
    static let energy = HKQuantityType(.activeEnergyBurned)
    static let exercise = HKQuantityType(.appleExerciseTime)
    static let readTypes: Set<HKObjectType> = [steps, energy, exercise, HKObjectType.workoutType()]

    /// Asks for permission if it was never asked, then reads.
    func authorize() async -> HealthReading {
        if HKHealthStore.isHealthDataAvailable() {
            try? await store.requestAuthorization(toShare: [], read: Self.readTypes)
        }
        return await read(mayAsk: true) ?? HealthReading(status: .denied)
    }

    /// Nil means Health could not be read just now (a locked phone), so keep what you had.
    /// "denied" also covers "never asked" and "no data at all", which Health does not tell apart from a refusal.
    func read(mayAsk: Bool = false, now: Date = .now) async -> HealthReading? {
        guard HKHealthStore.isHealthDataAvailable() else { return await motion(mayAsk, now) }
        do {
            let asked = try await store.statusForAuthorizationRequest(toShare: [], read: Self.readTypes)
            guard asked == .unnecessary else { return HealthReading(status: .denied) }
            var days = try await healthDays(now)
            let total = days.values.reduce(into: DayTotals()) { $0.steps += $1.steps; $0.kcal += $1.kcal; $0.min += $1.min }
            // Without a Watch, Health has steps but no exercise minutes unless a workout was logged.
            if total.min == 0, total.steps > 0, let walked = await MotionReader(calendar: calendar).minutes(mayAsk, now) {
                for (key, min) in walked { days[key, default: DayTotals()].min = min }
            }
            return HealthReading(days: days, status: total == DayTotals() ? .denied : .ok)
        } catch let error as HKError where error.code == .errorDatabaseInaccessible {
            return nil
        } catch {
            // Most sideload signers remove the HealthKit entitlement. The motion chip needs none.
            NSLog("health: %@", "\(error)")
            return await motion(mayAsk, now)
        }
    }

    private func motion(_ mayAsk: Bool, _ now: Date) async -> HealthReading {
        await MotionReader(calendar: calendar).read(mayAsk, now)
    }

    private func healthDays(_ now: Date) async throws -> Days {
        let intervals = DayMath.intervals(now, calendar)
        async let steps = sums(Self.steps, .count(), intervals)
        async let energy = sums(Self.energy, .kilocalorie(), intervals)
        async let exercise = sums(Self.exercise, .minute(), intervals)
        async let workouts = workoutSpans(intervals)
        let (s, e, x, w) = try await (steps, energy, exercise, workouts)
        var days: Days = [:]
        for day in intervals {
            let key = DayMath.key(day.start, calendar)
            days[key] = DayTotals(steps: Int(s[key] ?? 0), kcal: Int(e[key] ?? 0),
                                  min: Int(max(x[key] ?? 0, DayMath.minutes(w, in: day))))
        }
        return days
    }

    /// Statistics, not samples: they count a step once when both the Watch and the iPhone saw it.
    private func sums(_ type: HKQuantityType, _ unit: HKUnit, _ intervals: [DateInterval]) async throws -> [String: Double] {
        let from = intervals.first!.start, to = intervals.last!.end
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(type: type, predicate: HKQuery.predicateForSamples(withStart: from, end: to)),
            options: .cumulativeSum, anchorDate: from, intervalComponents: DateComponents(day: 1))
        do {
            let result = try await query.result(for: store)
            var out: [String: Double] = [:]
            result.enumerateStatistics(from: from, to: to - 1) { day, _ in
                out[DayMath.key(day.startDate, calendar)] = day.sumQuantity()?.doubleValue(for: unit) ?? 0
            }
            return out
        } catch let error as HKError where error.code == .errorNoData {
            return [:]
        }
    }

    private func workoutSpans(_ intervals: [DateInterval]) async throws -> [DateInterval] {
        let when = HKQuery.predicateForSamples(withStart: intervals.first!.start, end: intervals.last!.end)
        let query = HKSampleQueryDescriptor(predicates: [.workout(when)], sortDescriptors: [])
        // `duration` leaves out pauses, so it is used in place of the end date.
        return try await query.result(for: store).map { DateInterval(start: $0.startDate, duration: max(0, $0.duration)) }
    }
}
