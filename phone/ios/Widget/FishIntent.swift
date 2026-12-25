import AppIntents

struct FishIntent: AppIntent {
    static let title: LocalizedStringResource = "Use fishing energy"
    static let description = IntentDescription("Starts fishing with the energy you have, or stops and keeps the rest.")
    static let isDiscoverable = false

    func perform() async throws -> some IntentResult {
        WidgetModel.toggle()
        return .result()
    }
}
