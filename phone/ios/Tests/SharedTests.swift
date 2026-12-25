import XCTest

final class SaveStoreTests: XCTestCase {
    private var store: SaveStore!

    override func setUp() {
        UserDefaults().removePersistentDomain(forName: "tests")
        store = SaveStore(defaults: UserDefaults(suiteName: "tests")!, isShared: true)
    }

    func testKeepsTheNewerSave() {
        XCTAssertTrue(store.put(#"{"rev":5,"a":"first"}"#))
        XCTAssertFalse(store.put(#"{"rev":4}"#), "stale")
        XCTAssertFalse(store.put(#"{"rev":5,"a":"second"}"#), "same age")
        XCTAssertEqual(store.save, #"{"rev":5,"a":"first"}"#)
        XCTAssertTrue(store.put(#"{"rev":6}"#))
        XCTAssertEqual(store.rev, 6)
    }

    func testRefusesWhatIsNotASave() {
        for bad in ["", "null", "[]", "{}", #"{"rev":"9"}"#] { XCTAssertFalse(store.put(bad), bad) }
        XCTAssertNil(store.save)
    }

    func testNoteExpires() {
        CastNote(text: "Bass", detail: "", color: "#ffffff", at: .now).store(store)
        XCTAssertEqual(CastNote.load(store)?.text, "Bass")
        XCTAssertNil(CastNote.load(store, now: .now + CastNote.lifetime + 1))
    }

    func testFindsTheGroupASideloadSignerRenamed() {
        let plist = """
        <?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>Entitlements</key><dict>
        <key>com.apple.security.application-groups</key><array><string>group.com.cook1ech1pz.touchbass.AB12CD34EF</string></array>
        </dict></dict></plist>
        """
        let signed = Data([0x30, 0x82, 0xff]) + Data(plist.utf8) + Data([0, 1, 2])
        XCTAssertEqual(AppGroup.id(inProfile: signed), "group.com.cook1ech1pz.touchbass.AB12CD34EF")
        XCTAssertNil(AppGroup.id(inProfile: Data("junk".utf8)))
    }
}

final class BridgeTests: XCTestCase {
    func testReadsPageMessages() {
        XCTAssertEqual(PageMessage(["type": "save", "save": "{}"]), .save("{}"))
        XCTAssertEqual(PageMessage(["type": "sync"]), .sync)
        XCTAssertEqual(PageMessage(["type": "authorize"]), .authorize)
        XCTAssertEqual(PageMessage(["type": "haptic", "style": "heavy"]), .haptic("heavy"))
        for bad: Any in ["sync", ["type": "save"], ["type": "nope"], 3] { XCTAssertNil(PageMessage(bad)) }
    }

    func testTextSurvivesTheTripIntoJavaScript() {
        let save = "{\"rev\":1,\"n\":\"a\\\"b'c\\\\ </script>\n\u{2028}\u{1F41F}\"}"
        let js = JSContextBox()
        js.run("var window = this;" + Bridge.bootScript(save: save))
        XCTAssertEqual(js.run("__TB_NATIVE__.save"), save)
        XCTAssertEqual(js.run("__TB_NATIVE__.version"), "1.0")
        js.run("var got; window.TB = { onHealth(d, s) { got = d + '|' + s } }")
        js.run(Bridge.call("onHealth", save, "ok"))
        XCTAssertEqual(js.run("got"), save + "|ok")
        js.run(Bridge.call("onSave", save))  // A page without onSave must not throw.
        XCTAssertNil(js.error)
        js.run(Bridge.bootScript(save: nil))
        XCTAssertEqual(js.run("String(__TB_NATIVE__.save)"), "null")
    }
}

final class DayMathTests: XCTestCase {
    private var london: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Europe/London")!
        return c
    }()
    private func at(_ text: String) -> Date { ISO8601DateFormatter().date(from: text)! }

    func testDaysAreLocalNotUTC() {
        XCTAssertEqual(DayMath.key(at("2026-06-30T23:30:00Z"), london), "2026-07-01")
        var tokyo = london
        tokyo.timeZone = TimeZone(identifier: "Asia/Tokyo")!
        XCTAssertEqual(DayMath.key(at("2026-12-24T16:00:00Z"), tokyo), "2026-12-25")
    }

    func testSevenDaysAcrossTheClockChange() {
        let days = DayMath.intervals(at("2026-10-27T12:00:00Z"), london)
        XCTAssertEqual(days.map { DayMath.key($0.start, london) },
                       ["2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25", "2026-10-26", "2026-10-27"])
        XCTAssertEqual(days[4].duration, 25 * 3600)
        for (a, b) in zip(days, days.dropFirst()) { XCTAssertEqual(a.end, b.start) }
    }

    func testMinutesSplitAtMidnightAndCountOverlapsOnce() {
        let days = DayMath.intervals(at("2026-12-25T12:00:00Z"), london)
        let run = DateInterval(start: at("2026-12-24T23:50:00Z"), duration: 30 * 60)
        let sameRun = DateInterval(start: at("2026-12-25T00:10:00Z"), duration: 20 * 60)
        XCTAssertEqual(DayMath.minutes([sameRun, run], in: days[5]), 10)
        XCTAssertEqual(DayMath.minutes([sameRun, run], in: days[6]), 30)
        XCTAssertEqual(DayMath.minutes([], in: days[6]), 0)
    }

    func testWalkLastsUntilTheNextActivity() {
        let now = at("2026-12-25T12:00:00Z")
        let list = [MotionReader.Activity(start: now - 600, active: false), .init(start: now - 300, active: true),
                    .init(start: now - 180, active: false), .init(start: now - 60, active: true)]
        XCTAssertEqual(MotionReader.spans(list, now).map(\.duration), [120, 60])
    }

    func testDaysJSON() {
        XCTAssertEqual(DayMath.json(["2026-12-25": DayTotals(steps: 8123, kcal: 410, min: 36)]),
                       #"{"2026-12-25":{"kcal":410,"min":36,"steps":8123}}"#)
    }
}
