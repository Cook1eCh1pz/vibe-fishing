import AppIntents
import SwiftUI
import WidgetKit

struct FamilyView: View {
    let entry: FishEntry
    let family: WidgetFamily

    var body: some View {
        if let state = entry.state {
            switch family {
            case .accessoryCircular: CircularView(state: state)
            case .accessoryRectangular: RectangularView(state: state, hint: entry.hint)
            case .systemMedium: MediumView(state: state, hint: entry.hint)
            default: SmallView(state: state, hint: entry.hint)
            }
        } else {
            Text("Open Touch Bass").font(.system(size: 14, weight: .heavy, design: .rounded)).foregroundStyle(.white)
        }
    }
}

// MARK: Home Screen

struct SmallView: View {
    let state: WidgetState
    let hint: String?

    var body: some View {
        VStack(spacing: 6) {
            HStack(spacing: 0) {
                Pill("shoeprints.fill", state.stepsText, .mint)
                Spacer(minLength: 4)
                EnergyPill(state: state)
            }
            if state.isFishing, let last = state.last { CatchView(last: last) }
            Spacer(minLength: 0)
            FishButton(state: state, hint: hint)
        }
        .padding(10)
    }
}

struct MediumView: View {
    let state: WidgetState
    let hint: String?

    var body: some View {
        VStack(spacing: 6) {
            HStack(spacing: 5) {
                Pill("shoeprints.fill", state.stepsText, .mint)
                Pill("flame.fill", state.kcalText, .orange)
                EnergyPill(state: state)
                Spacer(minLength: 0)
                Pill("dollarsign.circle.fill", state.coinsText, .yellow)
            }
            Spacer(minLength: 0)
            HStack(alignment: .bottom, spacing: 8) {
                VStack(alignment: .leading, spacing: 5) {
                    if let last = state.last { CatchView(last: last) }
                    if !state.isFishing { Pill("circle.circle.fill", state.baitText, .pink) }
                }
                Spacer(minLength: 0)
                FishButton(state: state, hint: hint).frame(width: 118)
            }
        }
        .padding(12)
    }
}

struct Pill: View {
    let icon: String, text: String, tint: Color
    init(_ icon: String, _ text: String, _ tint: Color) { (self.icon, self.text, self.tint) = (icon, text, tint) }

    var body: some View {
        HStack(spacing: 3) {
            Image(systemName: icon).font(.system(size: 10, weight: .black)).foregroundStyle(tint)
            Text(text).font(.system(size: 13, weight: .heavy, design: .rounded)).foregroundStyle(.white)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .padding(.horizontal, 6)
        .frame(height: 24)
        .background(Chunk(fill: .ink))
    }
}

/// Energy left. While he fishes it counts down by itself.
struct EnergyPill: View {
    let state: WidgetState

    var body: some View {
        if let end = state.end {
            HStack(spacing: 3) {
                Image(systemName: "bolt.fill").font(.system(size: 10, weight: .black)).foregroundStyle(.yellow)
                Text(timerInterval: min(.now, end)...end, countsDown: true)
                    .font(.system(size: 13, weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(.white)
                    .frame(width: 44, alignment: .leading)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.6)
            .padding(.horizontal, 6)
            .frame(height: 24)
            .background(Chunk(fill: Color(hex: "#0d5a3c")))
        } else {
            Pill("bolt.fill", state.minutesText, .yellow)
        }
    }
}

struct CatchView: View {
    let last: WidgetState.Last

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(last.name).font(.system(size: 13, weight: .heavy, design: .rounded)).foregroundStyle(.white)
            Text(last.tierName).font(.system(size: 11, weight: .black, design: .rounded)).foregroundStyle(Color(hex: last.color))
        }
        .lineLimit(1)
        .minimumScaleFactor(0.65)
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Chunk(fill: .ink, edge: Color(hex: last.color)))
    }
}

struct FishButton: View {
    let state: WidgetState
    let hint: String?

    var body: some View {
        if let hint {
            // Not a button: a tap here falls through to the widget and opens the app.
            label(hint, 13).foregroundStyle(.white).background(Chunk(fill: .ink))
        } else {
            Button(intent: FishIntent()) {
                if state.isFishing {
                    label("STOP", 17).foregroundStyle(.white).background(Chunk(fill: Color(hex: "#36a5ff"), edge: .white, shade: Color(hex: "#1c70cc")))
                } else {
                    label("FISH", 17).foregroundStyle(Color.ink).background(Chunk(fill: Color(hex: "#ffd34a"), edge: .white, shade: Color(hex: "#c97a1e")))
                }
            }
            .buttonStyle(.plain)
        }
    }

    private func label(_ text: String, _ size: CGFloat) -> some View {
        Text(text).font(.system(size: size, weight: .black, design: .rounded)).lineLimit(1).minimumScaleFactor(0.7)
            .padding(.horizontal, 6).frame(maxWidth: .infinity).frame(height: 36)
    }
}

/// A blocky plate with a hard lower edge.
struct Chunk: View {
    var fill: Color
    var edge: Color = .white.opacity(0.25)
    var shade: Color = .black.opacity(0.45)

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 7).fill(shade).offset(y: 2)
            RoundedRectangle(cornerRadius: 7).fill(fill)
            RoundedRectangle(cornerRadius: 7).strokeBorder(edge, lineWidth: 1.5)
        }
    }
}

struct SceneView: View {
    let state: WidgetState?

    var body: some View {
        Color.ink.overlay {
            if let state, let picture = Picture.make(state) {
                scene(picture).frame(width: CGFloat(state.w) * WidgetModel.pixel, height: CGFloat(picture.height) * WidgetModel.pixel)
            }
        }
        .clipped()
    }

    @ViewBuilder
    private func scene(_ picture: CGImage) -> some View {
        let image = Image(decorative: picture, scale: 1).interpolation(.none).resizable()
        if #available(iOS 18, *) { image.widgetAccentedRenderingMode(.fullColor) } else { image }
    }
}

enum Picture {
    /// "rrggbb" for each pixel, row by row. The lowest rows repeat to make the extra ground.
    static func make(_ state: WidgetState) -> CGImage? {
        let hex = Array(state.px.utf8), count = state.w * state.h
        guard count > 0, hex.count == count * 6 else { return nil }
        func nibble(_ c: UInt8) -> UInt8 { c < 58 ? c &- 48 : (c | 32) &- 87 }
        var bytes = [UInt8](repeating: 0, count: count * 3)
        for i in bytes.indices { bytes[i] = nibble(hex[i * 2]) << 4 | nibble(hex[i * 2 + 1]) & 15 }
        let row = state.w * 3, ground = 6
        guard state.h >= ground else { return nil }
        for _ in 0..<WidgetModel.lift { bytes += bytes[(bytes.count - ground * row)..<(bytes.count - (ground - 1) * row)] }
        let height = state.h + WidgetModel.lift
        guard let data = CGDataProvider(data: Data(bytes) as CFData), let space = CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
        return CGImage(width: state.w, height: height, bitsPerComponent: 8, bitsPerPixel: 24, bytesPerRow: state.w * 3,
                       space: space, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.none.rawValue),
                       provider: data, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    }
}

// MARK: Lock Screen

struct CircularView: View {
    let state: WidgetState

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: -1) {
                Image(systemName: "fish.fill").font(.system(size: 15, weight: .bold))
                Text(state.minutes.short).font(.system(size: 18, weight: .black, design: .rounded)).minimumScaleFactor(0.6)
                Text("MIN").font(.system(size: 9, weight: .heavy, design: .rounded))
            }
            .padding(4)
        }
        .widgetAccentable()
    }
}

struct RectangularView: View {
    let state: WidgetState
    let hint: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Label("Touch Bass", systemImage: "fish.fill")
                .font(.system(size: 14, weight: .black, design: .rounded))
                .widgetAccentable()
            HStack(spacing: 8) {
                Label(state.stepsText, systemImage: "shoeprints.fill")
                Label(state.minutesText, systemImage: "bolt.fill")
            }
            .font(.system(size: 14, weight: .bold, design: .rounded))
            Text(state.isFishing ? "Fishing. \(state.last?.name ?? "Line is out")" : hint ?? state.baitText)
                .font(.system(size: 12, weight: .semibold, design: .rounded))
                .opacity(0.8)
        }
        .labelStyle(TightLabel())
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
}

struct TightLabel: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 3) { configuration.icon; configuration.title }
    }
}

// MARK: Small helpers

extension WidgetState {
    var end: Date? { isFishing ? endsAt.map { Date(timeIntervalSince1970: $0 / 1000) } : nil }
    var minutesText: String { "\(minutes.short)m" }
    /// A count of -1 is bait that never runs out.
    var baitText: String { bait.count < 0 ? bait.name : "\(bait.name) ×\(bait.count.short)" }
}

extension Double {
    var short: String { formatted(.number.notation(.compactName).precision(.fractionLength(0)).locale(Locale(identifier: "en"))) }
}

extension Color {
    static let ink = Color(hex: "#0b1030")

    init(hex: String) {
        let value = UInt32(hex.drop { $0 == "#" }, radix: 16) ?? 0xffffff
        self.init(.sRGB, red: Double(value >> 16 & 255) / 255, green: Double(value >> 8 & 255) / 255, blue: Double(value & 255) / 255)
    }
}
