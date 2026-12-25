import AppIntents

struct CastIntent: AppIntent {
    static let title: LocalizedStringResource = "Cast"
    static let description = IntentDescription("Spends bait and fishing time on one cast.")
    static let isDiscoverable = false

    func perform() async throws -> some IntentResult {
        WidgetModel.cast()
        return .result()
    }
}
