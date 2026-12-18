import SharedCore
import SwiftUI

/// Strava / Spotify Wrapped inspired 9:16 Stories editorial share card
struct ShareableSavingsCard: View {
    let monthName: String
    let monthSavedUsd: Double
    let totalSavedUsd: Double
    let streakDays: Int
    let eveningsProtected: Int
    let goalTitle: String
    let goalPercent: Int
    var isCompactPreview: Bool = false

    var body: some View {
        ZStack(alignment: .topLeading) {
            // Warm evening gradient canvas
            LinearGradient(
                colors: [
                    TrovePalette.darkCanvas,
                    Color(red: 0x15 / 255.0, green: 0x20 / 255.0, blue: 0x1A / 255.0),
                    Color(red: 0x1F / 255.0, green: 0x2E / 255.0, blue: 0x26 / 255.0)
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            // Atmospheric radial glow
            RadialGradient(
                colors: [TrovePalette.sage.opacity(0.28), Color.clear],
                center: .topTrailing,
                startRadius: 20,
                endRadius: 340
            )

            RadialGradient(
                colors: [TrovePalette.amber.opacity(0.14), Color.clear],
                center: .bottomLeading,
                startRadius: 10,
                endRadius: 260
            )

            VStack(alignment: .leading, spacing: isCompactPreview ? 18 : 28) {
                // Editorial Top Wordmark
                HStack {
                    HStack(spacing: 6) {
                        Image(systemName: "leaf.fill")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(TrovePalette.sage)
                        Text("TROVE")
                            .font(.system(size: 13, weight: .bold, design: .rounded))
                            .tracking(2.2)
                            .foregroundStyle(TrovePalette.darkPrimaryText)
                    }
                    Spacer()
                    Text(monthName.uppercased())
                        .font(.system(size: 11, weight: .semibold))
                        .tracking(1.4)
                        .foregroundStyle(TrovePalette.amber)
                }

                Spacer(minLength: isCompactPreview ? 8 : 32)

                VStack(alignment: .leading, spacing: 8) {
                    Text("MY MONTH IN SAVINGS")
                        .font(.system(size: 11, weight: .semibold))
                        .tracking(1.8)
                        .foregroundStyle(TrovePalette.sage)

                    Text("$\(Int(monthSavedUsd.rounded()))")
                        .font(.system(size: isCompactPreview ? 56 : 74, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .tracking(-2.4)
                        .foregroundStyle(TrovePalette.darkPrimaryText)

                    Text("kept out of late-night delivery & impulse carts.")
                        .font(.system(size: isCompactPreview ? 15 : 18, weight: .medium))
                        .lineSpacing(4)
                        .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.72))
                }

                Spacer(minLength: isCompactPreview ? 12 : 40)

                // Editorial metric triad
                VStack(spacing: 14) {
                    Rectangle()
                        .fill(Color.white.opacity(0.12))
                        .frame(height: 0.8)

                    HStack(alignment: .top) {
                        metricColumn(
                            label: "STREAK",
                            value: "\(streakDays) nights",
                            accent: TrovePalette.amber
                        )
                        Spacer()
                        metricColumn(
                            label: "EVENINGS WON",
                            value: "\(eveningsProtected)",
                            accent: TrovePalette.darkPrimaryText
                        )
                        Spacer()
                        metricColumn(
                            label: goalTitle.uppercased(),
                            value: "\(goalPercent)%",
                            accent: TrovePalette.sage
                        )
                    }

                    // Slim progress hairline
                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(Color.white.opacity(0.12))
                            Capsule()
                                .fill(TrovePalette.sage)
                                .frame(width: max(8, geo.size.width * min(1, CGFloat(goalPercent) / 100.0)))
                        }
                    }
                    .frame(height: 5)
                }

                HStack {
                    Text("Total toward \(goalTitle): $\(Int(totalSavedUsd.rounded()))")
                        .font(.system(size: 12, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.60))
                    Spacer()
                    Text("usetrove.app")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.45))
                }
            }
            .padding(isCompactPreview ? 24 : 32)
        }
        .overlay(
            RoundedRectangle(cornerRadius: isCompactPreview ? TroveRadius.card : 0, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 0.8)
        )
    }

    private func metricColumn(label: String, value: String, accent: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.system(size: 10, weight: .semibold))
                .tracking(1.1)
                .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.54))
                .lineLimit(1)
            Text(value)
                .font(.system(size: isCompactPreview ? 17 : 20, weight: .bold, design: .rounded))
                .monospacedDigit()
                .foregroundStyle(accent)
        }
    }
}
