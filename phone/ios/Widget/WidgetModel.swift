import Foundation
import WidgetKit

struct FishEntry: TimelineEntry {
    var date: Date
    /// Nil only when core.js could not run.
    var state: WidgetState?
    /// Shown in place of the button when nothing can be started here.
    var hint: String?
}

enum WidgetModel {
    /// Points across one picture pixel. The picture is drawn slightly too big and centred, so pixels stay square.
    static let pixel: CGFloat = 2
    /// Rows of extra ground under the picture, so the dock and the angler stand above the button.
    static let lift = 10

    static func entry(size: CGSize, store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) -> FishEntry {
        guard let core, let save = store.save ?? core.newSave(now) else { return FishEntry(date: now) }
        let state = core.widget(save, now: now, width: Int((size.width / pixel).rounded(.up)),
                                height: Int((size.height / pixel).rounded(.up)) - lift)
        // Without the shared group this widget can never see the app's save, so it must not pretend to play.
        let hint = store.save == nil ? (store.isShared ? "Open to start" : "Open to play") : state?.canFish == false ? "Move for energy" : nil
        return FishEntry(date: now, state: state, hint: hint)
    }

    /// Now, and a few looks ahead while he fishes: the catches to come are already decided by the save.
    static func entries(size: CGSize, store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) -> [FishEntry] {
        let first = entry(size: size, store: store, core: core, now: now)
        guard let end = first.state?.endsAt.map({ Date(timeIntervalSince1970: $0 / 1000) }), first.state?.isFishing == true else { return [first] }
        var times = (1...6).map { now + Double($0) * 4 * 60 }.filter { $0 < end }
        if end < now + 25 * 60 { times.append(end + 1) }
        return [first] + times.map { entry(size: size, store: store, core: core, now: $0) }
    }

    /// Pays the day totals into the save. `credit` only pays for what a day has gained since last time.
    static func credit(_ days: Days, store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) {
        guard let save = store.save, let paid = core?.credit(save, days: DayMath.json(days), now: now) else { return }
        let gained = paid.gained
        if gained.steps > 0 || gained.kcal > 0 || gained.min > 0 { store.put(paid.save) }
    }

    static func toggle(store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) {
        guard let save = store.save, let next = core?.toggle(save, now: now) else { return }
        store.put(next.save)
    }
}
