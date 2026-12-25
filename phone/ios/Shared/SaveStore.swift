import Foundation

/// The one save, shared by the app and the widget.
struct SaveStore {
    static let shared = SaveStore()

    let defaults: UserDefaults
    /// False when the signer dropped the App Group: the widget then cannot see the app's save.
    let isShared: Bool
    private let key = "save"

    init() {
        let group = AppGroup.id
        if FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil,
           let shared = UserDefaults(suiteName: group) {
            self.init(defaults: shared, isShared: true)
        } else {
            self.init(defaults: .standard, isShared: false)
        }
    }

    init(defaults: UserDefaults, isShared: Bool) {
        self.defaults = defaults
        self.isShared = isShared
    }

    var save: String? { defaults.string(forKey: key) }
    var rev: Int { save.flatMap(Self.rev) ?? -1 }

    static func rev(_ save: String) -> Int? {
        let object = try? JSONSerialization.jsonObject(with: Data(save.utf8)) as? [String: Any]
        return (object?["rev"] as? NSNumber)?.intValue
    }

    /// Stores `save` only when it is newer than what is there.
    @discardableResult
    func put(_ save: String) -> Bool {
        guard let new = Self.rev(save), new > rev else { return false }
        defaults.set(save, forKey: key)
        return true
    }
}

/// What the last tap on CAST gave, shown on the widget for a moment.
struct CastNote: Codable, Equatable {
    var text: String
    var detail: String
    var color: String
    var at: Date

    static let lifetime: TimeInterval = 25

    static func load(_ store: SaveStore = .shared, now: Date = .now) -> CastNote? {
        guard let data = store.defaults.data(forKey: "castNote"),
              let note = try? JSONDecoder().decode(CastNote.self, from: data),
              now.timeIntervalSince(note.at) < lifetime else { return nil }
        return note
    }

    func store(_ store: SaveStore = .shared) {
        store.defaults.set(try? JSONEncoder().encode(self), forKey: "castNote")
    }
}

enum AppGroup {
    static let wanted = "group.com.cook1ech1pz.touchbass"

    /// Sideload signers rename the group (AltStore adds the team id), so ask the profile what it became.
    static let id: String = {
        guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
              let data = try? Data(contentsOf: url) else { return wanted }
        return id(inProfile: data) ?? wanted
    }()

    static func id(inProfile data: Data) -> String? {
        guard let from = data.range(of: Data("<?xml".utf8)),
              let to = data.range(of: Data("</plist>".utf8), in: from.lowerBound..<data.endIndex),
              let plist = try? PropertyListSerialization.propertyList(
                from: data[from.lowerBound..<to.upperBound], format: nil) as? [String: Any],
              let ents = plist["Entitlements"] as? [String: Any],
              let groups = ents["com.apple.security.application-groups"] as? [String] else { return nil }
        return groups.first { $0.hasPrefix(wanted) } ?? groups.first
    }
}
