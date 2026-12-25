import SwiftUI
import UIKit
import WebKit
import WidgetKit

struct GameView: UIViewRepresentable {
    let game: GameController
    func makeUIView(context: Context) -> WKWebView { game.web }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Owns the page and carries messages between it, the save and Apple Health.
@MainActor
final class GameController: NSObject, ObservableObject {
    let web: WKWebView
    @Published private(set) var lastReading: HealthReading?
    @Published private(set) var storedRev = SaveStore.shared.rev

    private let store = SaveStore.shared
    private let health = HealthReader()
    private var pageRev = -1
    private var inBackground = false

    override init() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isTextInteractionEnabled = false
        web = WKWebView(frame: .zero, configuration: config)
        super.init()

        let background = UIColor(named: "Launch")
        web.isOpaque = false
        web.backgroundColor = background
        web.underPageBackgroundColor = background
        web.allowsLinkPreview = false
        web.scrollView.backgroundColor = background
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.bouncesZoom = false
        web.scrollView.showsVerticalScrollIndicator = false
        web.scrollView.showsHorizontalScrollIndicator = false
        web.navigationDelegate = self
        web.uiDelegate = self
        config.userContentController.add(Weak(self), name: "tb")
        #if DEBUG
        web.isInspectable = true
        #endif
        load()
    }

    private func load() {
        let scripts = web.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: Bridge.bootScript(save: store.save),
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        pageRev = store.rev
        guard let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "dist") else { return }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func becameActive() {
        inBackground = false
        // The widget may have fished while the page slept.
        if let save = store.save, store.rev > pageRev { giveSave(save) }
        sync()
    }

    func enteredBackground() {
        inBackground = true
        WidgetCenter.shared.reloadAllTimelines()
    }

    func sync() { Task { if let reading = await health.read() { deliver(reading) } } }

    func deliver(_ reading: HealthReading) {
        lastReading = reading
        web.evaluateJavaScript(Bridge.call("onHealth", DayMath.json(reading.days), reading.status.rawValue))
    }

    private func giveSave(_ save: String) {
        pageRev = SaveStore.rev(save) ?? pageRev
        web.evaluateJavaScript(Bridge.call("onSave", save))
    }

    private func handle(_ message: PageMessage) {
        switch message {
        case .save(let save):
            pageRev = SaveStore.rev(save) ?? pageRev
            if store.put(save) {
                storedRev = store.rev
                if inBackground { WidgetCenter.shared.reloadAllTimelines() }
            } else if let newer = store.save, store.rev > pageRev {
                giveSave(newer)
            }
        case .sync:
            sync()
        case .authorize:
            Task { deliver(await health.authorize()) }
        case .haptic(let style):
            Haptics.play(style)
        }
    }
}

extension GameController: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let message = PageMessage(message.body) { handle(message) }
    }

    /// The content controller keeps its handler alive, which would keep the web view alive too.
    private final class Weak: NSObject, WKScriptMessageHandler {
        weak var target: GameController?
        init(_ target: GameController) { self.target = target }
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            target?.userContentController(controller, didReceive: message)
        }
    }
}

extension GameController: WKNavigationDelegate, WKUIDelegate {
    func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, ["http", "https"].contains(url.scheme) else { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        UIApplication.shared.open(url)
    }

    func webView(_ web: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, ["http", "https"].contains(url.scheme) { UIApplication.shared.open(url) }
        return nil
    }

    // iOS may end the page's process while the app sleeps, which would leave a blank screen.
    func webViewWebContentProcessDidTerminate(_ web: WKWebView) { load() }

    func webView(_ web: WKWebView, runJavaScriptAlertPanelWithMessage text: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor () -> Void) {
        ask(text, cancel: false) { _ in completionHandler() }
    }

    func webView(_ web: WKWebView, runJavaScriptConfirmPanelWithMessage text: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor (Bool) -> Void) {
        ask(text, cancel: true, completionHandler)
    }

    private func ask(_ text: String, cancel: Bool, _ done: @escaping @MainActor (Bool) -> Void) {
        guard let root = web.window?.rootViewController else { return done(false) }
        let alert = UIAlertController(title: nil, message: text, preferredStyle: .alert)
        if cancel { alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in done(false) }) }
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done(true) })
        root.present(alert, animated: true)
    }
}

enum Haptics {
    @MainActor
    static func play(_ style: String) {
        switch style {
        case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "error": UINotificationFeedbackGenerator().notificationOccurred(.error)
        case "heavy": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
        case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
    }
}
