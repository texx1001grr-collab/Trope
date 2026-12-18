import SharedCore
import SwiftUI
import WidgetKit

struct TroveWidgetEntry: TimelineEntry {
    let date: Date
    let totalSavedUsd: Double
    let currentStreak: Int
    let goalTitle: String
    let goalTargetUsd: Double

    var goalPercent: Int {
        guard goalTargetUsd > 0 else { return 0 }
        return min(100, Int(((totalSavedUsd / goalTargetUsd) * 100.0).rounded()))
    }
}

struct TroveWidgetProvider: TimelineProvider {
    private let store = AppGroupStore(suiteName: TroveConstants.appGroupID)

    func placeholder(in context: Context) -> TroveWidgetEntry {
        TroveWidgetEntry(
            date: Date(),
            totalSavedUsd: 228,
            currentStreak: 6,
            goalTitle: "Japan Trip",
            goalTargetUsd: 2000
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (TroveWidgetEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<TroveWidgetEntry>) -> Void) {
        let entry = loadEntry()
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }

    private func loadEntry() -> TroveWidgetEntry {
        let profile = store.profile
        return TroveWidgetEntry(
            date: Date(),
            totalSavedUsd: profile.totalSavedUsd,
            currentStreak: profile.currentStreak,
            goalTitle: profile.goalTitle,
            goalTargetUsd: profile.goalTargetUsd
        )
    }
}

struct TroveWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: TroveWidgetEntry

    var body: some View {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 1) {
                    Text("\(entry.currentStreak)d")
                        .font(.system(.headline, design: .rounded).bold())
                        .monospacedDigit()
                    Text("$\(Int(entry.totalSavedUsd.rounded()))")
                        .font(.system(.caption2, design: .rounded))
                        .monospacedDigit()
                }
            }
            .containerBackground(.fill.tertiary, for: .widget)

        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 4) {
                    Image(systemName: "flame.fill")
                        .font(.caption2)
                    Text("Trove · \(entry.currentStreak)d streak")
                        .font(.caption.weight(.semibold))
                        .monospacedDigit()
                }
                Text("$\(Int(entry.totalSavedUsd.rounded())) saved")
                    .font(.system(.headline, design: .rounded).bold())
                    .monospacedDigit()
                Text("\(entry.goalTitle) · \(entry.goalPercent)%")
                    .font(.caption2)
                    .monospacedDigit()
                    .foregroundStyle(.secondary)
            }
            .containerBackground(.fill.tertiary, for: .widget)

        default:
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    HStack(spacing: 4) {
                        Image(systemName: "leaf.fill")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(TrovePalette.sage)
                        Text("TROVE")
                            .font(.system(size: 10, weight: .bold, design: .rounded))
                            .tracking(1.4)
                            .foregroundStyle(TrovePalette.sage)
                    }
                    Spacer()
                    HStack(spacing: 3) {
                        Image(systemName: "flame.fill")
                            .font(.system(size: 10, weight: .semibold))
                            .foregroundStyle(TrovePalette.amber)
                        Text("\(entry.currentStreak)d")
                            .font(.system(size: 11, weight: .semibold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(TrovePalette.darkPrimaryText)
                    }
                }

                Spacer(minLength: 4)

                Text("$\(Int(entry.totalSavedUsd.rounded()))")
                    .font(.system(size: 32, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .tracking(-1.0)
                    .foregroundStyle(TrovePalette.darkPrimaryText)

                VStack(alignment: .leading, spacing: 5) {
                    Text("\(entry.goalTitle) · \(entry.goalPercent)%")
                        .font(.system(size: 11, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.65))
                        .lineLimit(1)

                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(Color.white.opacity(0.10))
                            Capsule()
                                .fill(TrovePalette.sage)
                                .frame(width: max(6, geo.size.width * CGFloat(entry.goalPercent) / 100.0))
                        }
                    }
                    .frame(height: 4)
                }
            }
            .padding(16)
            .containerBackground(for: .widget) {
                ZStack {
                    TrovePalette.darkCanvas
                    RadialGradient(
                        colors: [TrovePalette.sage.opacity(0.22), Color.clear],
                        center: .topTrailing,
                        startRadius: 4,
                        endRadius: 150
                    )
                }
            }
        }
    }
}

@main
struct TroveWidgetBundle: WidgetBundle {
    var body: some Widget {
        TroveSavingsWidget()
    }
}

struct TroveSavingsWidget: Widget {
    let kind = "TroveSavingsWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: TroveWidgetProvider()) { entry in
            TroveWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Trove Savings & Streak")
        .description("Track total evening savings and your current streak.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}
