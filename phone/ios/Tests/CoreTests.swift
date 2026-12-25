import JavaScriptCore
import SwiftUI
import WidgetKit
import XCTest

final class JSContextBox {
    let context = JSContext()!
    var error: String?
    init() { context.exceptionHandler = { [weak self] _, e in self?.error = e?.toString() } }
    @discardableResult func run(_ js: String) -> String? { context.evaluateScript(js)?.toString() }
}

/// Runs the same core.js that ships inside the app.
final class CoreTests: XCTestCase {
    private let now = Date.now
    private var core: Core!
    private var store: SaveStore!
    private var today: String { DayMath.key(now, .current) }

    override func setUpWithError() throws {
        core = try XCTUnwrap(Core.bundled(), "core.js is missing from the app or did not run")
        UserDefaults().removePersistentDomain(forName: "tests")
        store = SaveStore(defaults: UserDefaults(suiteName: "tests")!, isShared: true)
    }

    private func richSave() throws -> String {
        let days = [today: DayTotals(steps: 12_000, kcal: 600, min: 45)]
        let fresh = try XCTUnwrap(core.newSave(now))
        return try XCTUnwrap(core.credit(fresh, days: DayMath.json(days), now: now)).save
    }

    func testCreditIsPaidOnce() throws {
        let fresh = try XCTUnwrap(core.newSave(now))
        let first = try XCTUnwrap(core.credit(fresh, days: DayMath.json([today: DayTotals(steps: 4321, kcal: 210, min: 30)]), now: now))
        XCTAssertEqual([first.gained.steps, first.gained.kcal, first.gained.min], [4321, 210, 43], "no Watch: 100 steps make a minute")
        XCTAssertGreaterThan(try XCTUnwrap(SaveStore.rev(first.save)), try XCTUnwrap(SaveStore.rev(fresh)))
        let again = try XCTUnwrap(core.credit(first.save, days: DayMath.json([today: DayTotals(steps: 4400, kcal: 210, min: 30)]), now: now))
        XCTAssertEqual([again.gained.steps, again.gained.kcal, again.gained.min], [79, 0, 1])
    }

    func testWidgetCreditsOnceAndLeavesALockedPhoneAlone() throws {
        store.put(try XCTUnwrap(core.newSave(now)))
        let days = [today: DayTotals(steps: 5000, kcal: 200, min: 20)]
        WidgetModel.credit(days, store: store, core: core, now: now)
        let rev = store.rev
        WidgetModel.credit(days, store: store, core: core, now: now)
        XCTAssertEqual(store.rev, rev)
    }

    func testTheWidgetStartsAndStopsFishing() throws {
        store.put(try richSave())
        let size = CGSize(width: 170, height: 170)
        func state(_ at: Date) throws -> WidgetState { try XCTUnwrap(WidgetModel.entry(size: size, store: store, core: core, now: at).state) }
        XCTAssertFalse(try state(now).isFishing)
        WidgetModel.toggle(store: store, core: core, now: now)
        XCTAssertTrue(try state(now).isFishing)
        let later = now + 10 * 60
        XCTAssertEqual(try state(later).minutes, try state(now).minutes - 10, accuracy: 1)
        XCTAssertNotNil(try state(later).last, "ten minutes in, something was caught")
        let ahead = WidgetModel.entries(size: size, store: store, core: core, now: now)
        XCTAssertGreaterThan(ahead.count, 4)
        XCTAssertEqual(ahead[2].state?.last?.name, try state(ahead[2].date).last?.name, "a look ahead is what then happens")
        WidgetModel.toggle(store: store, core: core, now: later)
        XCTAssertFalse(try state(later).isFishing)
        XCTAssertEqual(try state(later + 3600).minutes, try state(later).minutes, "stopped means the energy is kept")
    }

    func testEnergyRunsOutByItself() throws {
        store.put(try richSave())
        WidgetModel.toggle(store: store, core: core, now: now)
        let entry = WidgetModel.entry(size: CGSize(width: 170, height: 170), store: store, core: core, now: now + 24 * 3600)
        XCTAssertEqual(entry.state?.minutes, 0)
        XCTAssertEqual(entry.hint, "Move for energy")
    }

    func testAnUnopenedGameCannotFish() throws {
        let entry = WidgetModel.entry(size: CGSize(width: 170, height: 170), store: store, core: core, now: now)
        XCTAssertEqual(entry.hint, "Open to start")
        WidgetModel.toggle(store: store, core: core, now: now)
        XCTAssertNil(store.save)
    }

    func testEverySceneSizeHasAllItsPixels() throws {
        let save = try richSave()
        // Widget sizes in points, from the iPhone SE to the Pro Max.
        for size in [CGSize(width: 141, height: 141), .init(width: 170, height: 170), .init(width: 292, height: 141), .init(width: 364, height: 170)] {
            store.put(save)
            let entry = WidgetModel.entry(size: size, store: store, core: core, now: now)
            let state = try XCTUnwrap(entry.state)
            let picture = try XCTUnwrap(Picture.make(state), "\(size): \(state.w)x\(state.h) with \(state.px.count) characters")
            XCTAssertGreaterThanOrEqual(CGFloat(picture.height) * WidgetModel.pixel, size.height)
        }
    }

    /// iOS ends a widget that uses more than about 30 MB. This is the part of that which is ours.
    func testOneRefreshFitsInAWidgetsMemory() throws {
        store.put(try richSave())
        core = nil
        let before = Self.footprint
        let entry = WidgetModel.entry(size: CGSize(width: 364, height: 170), store: store, now: now)
        let picture = Picture.make(try XCTUnwrap(entry.state))
        let used = Double(Self.footprint - before) / 1_048_576
        print("PROBE one refresh used \(used) MB")
        XCTAssertNotNil(picture)
        XCTAssertLessThan(used, 18)
    }

    private static var footprint: Int64 {
        var info = task_vm_info_data_t(), count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / 4)
        _ = withUnsafeMutablePointer(to: &info) {
            $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count) }
        }
        return Int64(info.phys_footprint)
    }

    // MARK: Pictures of the widgets, kept as attachments

    @MainActor
    func testPicturesOfEveryFamily() throws {
        store.put(try richSave())
        let small = CGSize(width: 170, height: 170), medium = CGSize(width: 364, height: 170)
        func entry(_ size: CGSize) -> FishEntry { WidgetModel.entry(size: size, store: store, core: core, now: now) }
        try shoot("widget-small-ready", entry(small), .systemSmall, small)
        try shoot("widget-medium-ready", entry(medium), .systemMedium, medium)
        try shoot("widget-circular", entry(small), .accessoryCircular, CGSize(width: 76, height: 76))
        try shoot("widget-rectangular", entry(small), .accessoryRectangular, CGSize(width: 172, height: 76))
        WidgetModel.toggle(store: store, core: core, now: now - 300)
        try shoot("widget-small-fishing", entry(small), .systemSmall, small)
        try shoot("widget-medium-fishing", entry(medium), .systemMedium, medium)
        let tiny = CGSize(width: 141, height: 141)
        try shoot("widget-small-se", entry(tiny), .systemSmall, tiny)

        UserDefaults().removePersistentDomain(forName: "tests")
        store.put(try XCTUnwrap(core.newSave(now)))
        try shoot("widget-small-new", entry(small), .systemSmall, small)
        try shoot("widget-medium-new", entry(medium), .systemMedium, medium)
    }

    @MainActor
    private func shoot(_ name: String, _ entry: FishEntry, _ family: WidgetFamily, _ size: CGSize) throws {
        let home = family == .systemSmall || family == .systemMedium
        let view = ZStack {
            if home { SceneView(state: entry.state) } else { Color(white: 0.25) }
            FamilyView(entry: entry, family: family)
        }
        .frame(width: size.width, height: size.height)
        .clipShape(RoundedRectangle(cornerRadius: home ? 24 : 12))
        .environment(\.colorScheme, .dark)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 3
        let shot = XCTAttachment(image: try XCTUnwrap(renderer.uiImage))
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
