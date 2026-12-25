import XCTest

final class HealthTests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = false }

    /// A new player: the page's own button opens the real Health sheet, and an empty Health is not a crash.
    func test1FirstRun() throws {
        app.launchArguments = ["-tbProbe"]
        app.launch()
        let answer = app.webViews.buttons["No, just my phone"]
        XCTAssertTrue(answer.waitForExistence(timeout: 60), app.debugDescription)
        sleep(2)
        snap("app-welcome")
        answer.tap()
        try acceptHealthSheet()
        XCTAssertTrue(wait(120) { $0.contains("\"status\":\"denied\"") && $0.contains("\"steps\":0}") }, probe())
        sleep(2)
        snap("app-first-run")
    }

    /// A real sample in Apple Health, through the real permission sheet, into the page, and back out of its save.
    func test2StepsReachThePage() throws {
        app.launchArguments = ["-tbSeedHealth", "-tbProbe"]
        app.launch()
        try acceptHealthSheet()

        let want = ["\"steps\":4321", "\"kcal\":210", "\"min\":30", "\"status\":\"ok\"", "\"shared\":true"]
        let read = wait(120) { text in want.allSatisfy(text.contains) }
        XCTAssertTrue(read, "native reading: \(probe())")
        // The wallet comes from the save that the page posted back, so the page itself paid these in.
        let paid = wait(120) { text in text.contains("\"steps\":4321.0") && text.contains("\"kcal\":210.0") }
        XCTAssertTrue(paid, "page's save: \(probe())")
        print("PROBE \(probe())")
        snap("app-after-health")

        // A second launch reads the same totals and must not pay twice.
        app.launchArguments = ["-tbProbe"]
        app.terminate()
        app.launch()
        XCTAssertTrue(wait(120) { $0.contains("\"status\":\"ok\"") }, probe())
        sleep(3)
        XCTAssertTrue(probe().contains("\"steps\":4321.0"), "paid twice? \(probe())")
        snap("app-relaunched")
    }

    private func acceptHealthSheet() throws {
        let allow = app.buttons["UIA.Health.Allow.Button"]
        let all = app.descendants(matching: .any)["UIA.Health.AuthSheet.AllCategoryButton"]
        // On a slow simulator iOS now and then opens its Health sheet empty. A second launch asks again.
        if !all.waitForExistence(timeout: 60) {
            print("SHEET\n\(app.debugDescription)")
            app.terminate()
            app.launch()
            _ = all.waitForExistence(timeout: 60)
        }
        XCTAssertTrue(all.exists, "the Health sheet did not appear")
        snap("health-sheet")
        all.tap()
        if !allow.waitForExistence(timeout: 5) || !allow.isEnabled { print("SHEET\n\(app.debugDescription)") }
        allow.tap()
    }

    private func probe() -> String {
        let element = app.descendants(matching: .any)["probe"]
        return element.exists ? element.label : "no probe"
    }

    private func wait(_ seconds: TimeInterval, _ ok: (String) -> Bool) -> Bool {
        let end = Date.now + seconds
        while Date.now < end { if ok(probe()) { return true }; usleep(500_000) }
        return false
    }
}

extension XCTestCase {
    func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
