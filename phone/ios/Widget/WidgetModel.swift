import Foundation
import WidgetKit

struct FishEntry: TimelineEntry {
    var date: Date
    /// Nil only when core.js could not run.
    var state: WidgetState?
    var note: CastNote?
}

enum WidgetModel {
    /// Points across one picture pixel. The picture is drawn slightly too big and centred, so pixels stay square.
    static let pixel: CGFloat = 2
    /// Rows of extra ground under the picture, so the dock and the angler stand above the button.
    static let lift = 10

    static func entry(size: CGSize, store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) -> FishEntry {
        guard let core, let save = store.save ?? core.newSave(now) else { return FishEntry(date: now) }
        var state = core.widget(save, now: now, width: Int((size.width / pixel).rounded(.up)),
                                height: Int((size.height / pixel).rounded(.up)) - lift, seed: Int(now.timeIntervalSince1970 / 900))
        if store.save == nil {
            state?.canCast = false
            // Without the shared group this widget can never see the app's save, so it must not pretend to play.
            state?.hint = store.isShared ? "Open to start fishing" : "Open to play"
        }
        return FishEntry(date: now, state: state, note: CastNote.load(store, now: now))
    }

    /// Pays the day totals into the save. `credit` only pays for what a day has gained since last time.
    static func credit(_ days: Days, store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) {
        guard let save = store.save, let paid = core?.credit(save, days: DayMath.json(days), now: now) else { return }
        let gained = paid.gained
        if gained.steps > 0 || gained.kcal > 0 || gained.min > 0 { store.put(paid.save) }
    }

    static func cast(store: SaveStore = .shared, core: Core? = .bundled(), now: Date = .now) {
        guard let core, let save = store.save, let cast = core.quickCast(save, now: now) else { return }
        store.put(cast.save)
        let note: CastNote
        if let fish = cast.catch {
            note = CastNote(text: fish.name, detail: (fish.isNew ? "NEW! " : "") + fish.tierName, color: fish.color, at: now)
        } else {
            note = CastNote(text: cast.reason ?? "It got away", detail: "", color: "#ffd34a", at: now)
        }
        note.store(store)
    }
}
