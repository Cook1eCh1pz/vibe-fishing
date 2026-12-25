import Foundation

/// What the page sends to `webkit.messageHandlers.tb`.
enum PageMessage: Equatable {
    case save(String), sync, authorize, haptic(String)

    init?(_ body: Any) {
        guard let body = body as? [String: Any], let type = body["type"] as? String else { return nil }
        switch type {
        case "save":
            guard let save = body["save"] as? String else { return nil }
            self = .save(save)
        case "sync": self = .sync
        case "authorize": self = .authorize
        case "haptic": self = .haptic(body["style"] as? String ?? "light")
        default: return nil
        }
    }
}

/// JavaScript that the app runs in the page.
enum Bridge {
    static func literal(_ text: String?) -> String {
        guard let text, let data = try? JSONEncoder().encode(text) else { return "null" }
        return String(decoding: data, as: UTF8.self)
    }

    static func bootScript(save: String?) -> String {
        "window.__TB_NATIVE__ = {save: \(literal(save)), version: \"1.0\"};"
    }

    // The trailing null keeps WebKit from complaining about a result it cannot convert.
    static func call(_ function: String, _ args: String...) -> String {
        "window.TB?.\(function)?.(\(args.map(literal).joined(separator: ","))); null"
    }
}
