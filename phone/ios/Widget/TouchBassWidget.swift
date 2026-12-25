import SwiftUI
import WidgetKit

@main
struct TouchBassWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TouchBass", provider: FishProvider()) { entry in
            WidgetRoot(entry: entry)
        }
        .configurationDisplayName("Touch Bass")
        .description("Your fishing spot. Walk to earn bait, then cast from here.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular])
        .contentMarginsDisabled()
        .containerBackgroundRemovable(false)
    }
}

struct WidgetRoot: View {
    @Environment(\.widgetFamily) private var family
    let entry: FishEntry

    var body: some View {
        FamilyView(entry: entry, family: family)
            .containerBackground(for: .widget) {
                if family == .systemSmall || family == .systemMedium { SceneView(state: entry.state) }
            }
    }
}

struct FishProvider: TimelineProvider {
    func placeholder(in context: Context) -> FishEntry { WidgetModel.entry(size: context.displaySize) }

    func getSnapshot(in context: Context, completion: @escaping (FishEntry) -> Void) {
        completion(WidgetModel.entry(size: context.displaySize))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FishEntry>) -> Void) {
        let size = context.displaySize
        Task {
            // A locked phone gives no reading; the wallet then simply stays as it was.
            if let reading = await HealthReader().read(), reading.status == .ok { WidgetModel.credit(reading.days) }
            let entry = WidgetModel.entry(size: size)
            var entries = [entry]
            if let note = entry.note {
                var after = entry
                after.note = nil
                after.date = note.at + CastNote.lifetime
                entries.append(after)
            }
            completion(Timeline(entries: entries, policy: .after(.now + 20 * 60)))
        }
    }
}
