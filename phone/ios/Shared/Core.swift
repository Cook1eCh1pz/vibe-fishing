import Foundation
import JavaScriptCore

/// The game's rules: core.js from the web build, run without a page.
final class Core {
    private let context: JSContext

    init?(source: String) {
        guard let context = JSContext() else { return nil }
        context.exceptionHandler = { _, error in NSLog("core.js: %@", error?.toString() ?? "unknown error") }
        context.evaluateScript(source)
        guard context.evaluateScript("typeof TouchBass === 'object' || typeof TouchBass === 'function'")?.toBool() == true
        else { return nil }
        // Inner saves are turned into text here, so Swift never re-encodes (and rounds) their numbers.
        context.evaluateScript("""
        function __tbCall(name, args) {
          const r = TouchBass[name](...args)
          const o = typeof r === 'string' ? JSON.parse(r) : r
          if (o && o.save && typeof o.save !== 'string') o.save = JSON.stringify(o.save)
          return JSON.stringify(o)
        }
        """)
        self.context = context
    }

    static func bundled(_ bundle: Bundle = .main) -> Core? {
        let url = bundle.url(forResource: "core", withExtension: "js")
            ?? bundle.url(forResource: "core", withExtension: "js", subdirectory: "dist")
        return url.flatMap { try? String(contentsOf: $0, encoding: .utf8) }.flatMap(Core.init)
    }

    private func call(_ name: String, _ args: [Any]) -> String? {
        let out = context.objectForKeyedSubscript("__tbCall")?.call(withArguments: [name, args])
        return out?.isString == true ? out?.toString() : nil
    }

    private func call<T: Decodable>(_ name: String, _ args: [Any], as: T.Type) -> T? {
        guard let text = call(name, args) else { return nil }
        do { return try JSONDecoder().decode(T.self, from: Data(text.utf8)) } catch {
            NSLog("core.js %@: %@", name, "\(error)")
            return nil
        }
    }

    func newSave(_ now: Date) -> String? { call("newSave", [now.ms]) }

    func credit(_ save: String, days: String, now: Date) -> Credit? {
        call("credit", [save, days, now.ms], as: Credit.self)
    }

    func quickCast(_ save: String, now: Date, seed: UInt32 = .random(in: 1 ... .max)) -> Cast? {
        call("quickCast", [save, now.ms, Double(seed)], as: Cast.self)
    }

    func widget(_ save: String, now: Date, width: Int, height: Int, seed: Int) -> WidgetState? {
        call("widget", [save, now.ms, width, height, seed], as: WidgetState.self)
    }
}

struct Credit: Decodable {
    struct Gained: Decodable { var steps, kcal, min: Double }
    var save: String
    var gained: Gained
}

struct Cast: Decodable {
    struct Fish: Decodable { var name, tierName, color: String; var value: Double; var isNew: Bool }
    var save: String
    var ok: Bool
    var reason: String?
    var `catch`: Fish?
}

struct WidgetState: Decodable {
    struct Bait: Decodable { var name: String; var count: Double }
    struct Last: Decodable { var name, tierName, color: String }
    var w, h: Int
    var px: String
    var steps, kcal, minutes, coins, level: Double
    var stepsText, kcalText, coinsText: String
    var bait: Bait
    var rod: String
    var last: Last?
    var canCast: Bool
    var hint: String
}

extension Date {
    var ms: Double { (timeIntervalSince1970 * 1000).rounded() }
}
