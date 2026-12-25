import Foundation

/// One local day's activity, in the shape the game's `credit` takes.
struct DayTotals: Codable, Equatable {
    var steps = 0
    var kcal = 0
    var min = 0
}

typealias Days = [String: DayTotals]

enum DayMath {
    static let window = 7

    static func key(_ date: Date, _ calendar: Calendar) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }

    /// The last seven local days, oldest first. Today's ends at midnight, not now.
    static func intervals(_ now: Date, _ calendar: Calendar) -> [DateInterval] {
        let today = calendar.startOfDay(for: now)
        return (0..<window).reversed().compactMap { back in
            calendar.date(byAdding: .day, value: -back, to: today).flatMap { calendar.dateInterval(of: .day, for: $0) }
        }
    }

    /// Minutes of `spans` inside `day`. Overlaps count once: a watch and a phone app often log the same run.
    static func minutes(_ spans: [DateInterval], in day: DateInterval) -> Double {
        var total = 0.0, reached = day.start
        for span in spans.sorted(by: { $0.start < $1.start }) {
            let from = max(span.start, reached), to = min(span.end, day.end)
            if to > from { total += to.timeIntervalSince(from); reached = to }
        }
        return total / 60
    }

    static func json(_ days: Days) -> String {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        return (try? encoder.encode(days)).map { String(decoding: $0, as: UTF8.self) } ?? "{}"
    }
}

struct HealthReading {
    enum Status: String { case ok, denied, unavailable }
    var days: Days = [:]
    var status: Status
}
