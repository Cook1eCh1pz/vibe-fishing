import XCTest

/// Puts the real widget on the real Home Screen and presses CAST, after HealthTests has filled the wallet.
final class HomeScreenTests: XCTestCase {
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() { continueAfterFailure = false }

    func testWidgetOnTheHomeScreen() throws {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.webViews.staticTexts["46:00"].waitForExistence(timeout: 30), "HealthTests runs first and fills the wallet")
        sleep(2)
        XCUIDevice.shared.press(.home)
        sleep(2)
        XCUIDevice.shared.press(.home)
        sleep(1)
        snap("home-before")
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 2.5)
        tap(["Edit"])
        tap(["Add Widget"])
        let search = home.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 15), home.debugDescription)
        search.tap()
        search.typeText("Touch Bass")
        sleep(3)
        snap("gallery-search")
        let result = home.staticTexts.matching(NSPredicate(format: "label == 'Touch Bass'")).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 15), home.debugDescription)
        // The row is not "hittable" to XCTest, though a finger can press it.
        result.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        sleep(4)
        snap("gallery-small")
        home.swipeLeft()
        sleep(2)
        snap("gallery-medium")
        tap([" Add Widget", "Add Widget"])
        sleep(2)
        XCUIDevice.shared.press(.home)
        sleep(5)
        snap("home-widget")
        let cast = home.buttons["CAST"]
        XCTAssertTrue(cast.waitForExistence(timeout: 15), home.debugDescription)
        cast.tap()
        // One cast costs a minute.
        let paid = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS '45m'")).firstMatch
        let worked = paid.waitForExistence(timeout: 20)
        snap("home-widget-after-cast")
        XCTAssertTrue(worked, "CAST did nothing\n\(home.debugDescription)")
        // The app was only asleep, so this is the page being handed the widget's newer save.
        app.activate()
        let seen = app.webViews.staticTexts["45:00"].waitForExistence(timeout: 20)
        snap("app-after-widget-cast")
        XCTAssertTrue(seen, "the page kept its old save\n\(app.debugDescription)")
    }

    private func tap(_ names: [String]) {
        for _ in 0..<10 {
            for name in names {
                let button = home.buttons[name]
                if button.exists, button.isHittable { return button.tap() }
            }
            sleep(1)
        }
        snap("stuck")
        XCTFail("no button \(names)\n\(home.debugDescription)")
    }
}
