import SharedCore
import SwiftUI
import UIKit

private enum InsightsFilter: String, CaseIterable, Identifiable {
    case all = "All"
    case won = "Wins"
    case intercepted = "Intercepted"

    var id: String { rawValue }
}

private struct HeatmapInspection: Equatable {
    let weekdayLabel: String
    let hourLabel: String
    let hits: Int
}

struct InsightsView: View {
    @Environment(\.colorScheme) private var scheme
    @ObservedObject var viewModel: TroveAppViewModel

    @Namespace private var filterNamespace
    @State private var selectedFilter: InsightsFilter = .all
    @State private var inspectedCell: HeatmapInspection?
    @State private var renderedStoryImage: UIImage?

    private let weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    private let trackedHours = [19, 20, 21, 22, 23, 0]

    private var filteredHistory: [EveningSessionState] {
        let reversed = Array(viewModel.sessionHistory.reversed())
        switch selectedFilter {
        case .all: return reversed
        case .won: return reversed.filter { $0.status == .won }
        case .intercepted: return reversed.filter { $0.shieldHits > 0 }
        }
    }

    var body: some View {
        NavigationStack {
            ZStack {
                TroveColors.canvas(scheme).ignoresSafeArea()

                ScrollView(showsIndicators: false) {
                    VStack(spacing: TroveSpacing.md) {
                        // Strava-inspired Weekly Summary Triad
                        weeklySummaryTriad

                        // Flighty / GitHub-inspired Weekly Trigger Heatmap
                        heatmapCard

                        // Shareable 9:16 Stories Editorial Card
                        shareCardSection

                        // Staggered EveningSession History Feed
                        historyFeedCard
                    }
                    .padding(.horizontal, TroveSpacing.screenHorizontal)
                    .padding(.top, TroveSpacing.xs)
                    .padding(.bottom, 112)
                }
            }
            .navigationTitle("Activity")
            .navigationBarTitleDisplayMode(.large)
            .onAppear { renderStoryCard() }
            .onChange(of: viewModel.profile.totalSavedUsd) { _, _ in renderStoryCard() }
        }
    }

    private var weeklySummaryTriad: some View {
        let winsCount = viewModel.sessionHistory.filter { $0.status == .won }.count
        return HStack(spacing: TroveSpacing.xs) {
            summaryMetricTile(
                title: "Evenings Won",
                value: "\(winsCount)",
                tint: TroveColors.textPrimary(scheme)
            )
            summaryMetricTile(
                title: "Best Streak",
                value: "\(max(viewModel.profile.longestStreak, viewModel.profile.currentStreak))d",
                tint: TroveColors.amber
            )
            summaryMetricTile(
                title: "Goal Funded",
                value: "\(viewModel.profile.goalProgressPercent)%",
                tint: TroveColors.sage
            )
        }
    }

    private func summaryMetricTile(title: String, value: String, tint: Color) -> some View {
        TactileCard(cornerRadius: TroveRadius.inner, padding: TroveSpacing.sm) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(TroveColors.textSecondary(scheme))
                    .lineLimit(1)
                Text(value)
                    .font(.system(size: 20, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(tint)
            }
        }
    }

    private var heatmapCard: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Evening Trigger Heatmap")
                            .font(TroveTypography.sectionTitle())
                            .foregroundStyle(TroveColors.textPrimary(scheme))
                        Text("Tap any cell to inspect impulse timing")
                            .font(TroveTypography.caption())
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                    }
                    Spacer()
                }

                if let inspectedCell {
                    HStack(spacing: 6) {
                        Image(systemName: "sparkle.magnifyingglass")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(TroveColors.amber)
                        Text("\(inspectedCell.weekdayLabel) · \(inspectedCell.hourLabel): \(inspectedCell.hits) \(inspectedCell.hits == 1 ? "intercept" : "intercepts")")
                            .font(.system(size: 12, weight: .semibold))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.textPrimary(scheme))
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(TroveColors.softCard(scheme), in: Capsule(style: .continuous))
                    .transition(.opacity.combined(with: .scale(scale: 0.96)))
                }

                VStack(spacing: 6) {
                    HStack(spacing: 6) {
                        Text("")
                            .frame(width: 34)
                        ForEach(trackedHours, id: \.self) { hour in
                            Text(shortHourLabel(hour))
                                .font(.system(size: 11, weight: .medium, design: .rounded))
                                .monospacedDigit()
                                .foregroundStyle(TroveColors.textSecondary(scheme))
                                .frame(maxWidth: .infinity)
                        }
                    }

                    ForEach(1...7, id: \.self) { weekday in
                        HStack(spacing: 6) {
                            Text(weekdayLabels[weekday - 1])
                                .font(.system(size: 11, weight: .medium))
                                .foregroundStyle(TroveColors.textSecondary(scheme))
                                .frame(width: 34, alignment: .leading)

                            ForEach(trackedHours, id: \.self) { hour in
                                let hits = hitCount(weekday: weekday, hour: hour)
                                let isInspected =
                                    inspectedCell?.weekdayLabel == weekdayLabels[weekday - 1]
                                    && inspectedCell?.hourLabel == shortHourLabel(hour)

                                Button {
                                    TroveHaptics.selectionTick()
                                    withAnimation(TroveMotion.snappy) {
                                        inspectedCell = HeatmapInspection(
                                            weekdayLabel: weekdayLabels[weekday - 1],
                                            hourLabel: shortHourLabel(hour),
                                            hits: hits
                                        )
                                    }
                                } label: {
                                    RoundedRectangle(cornerRadius: 6, style: .continuous)
                                        .fill(cellColor(forHits: hits))
                                        .frame(height: 26)
                                        .overlay(
                                            RoundedRectangle(cornerRadius: 6, style: .continuous)
                                                .strokeBorder(
                                                    isInspected ? TroveColors.textPrimary(scheme) : Color.clear,
                                                    lineWidth: 1.2
                                                )
                                        )
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("\(weekdayLabels[weekday - 1]) \(shortHourLabel(hour)), \(hits) intercepts")
                            }
                        }
                    }
                }
            }
        }
    }

    private var shareCardSection: some View {
        let monthName = Date().formatted(.dateTime.month(.wide))
        let winsCount = viewModel.sessionHistory.filter { $0.status == .won }.count

        return TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("Shareable Story Card")
                    .font(TroveTypography.sectionTitle())
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                ShareableSavingsCard(
                    monthName: monthName,
                    monthSavedUsd: viewModel.savedThisMonth(),
                    totalSavedUsd: viewModel.profile.totalSavedUsd,
                    streakDays: viewModel.profile.currentStreak,
                    eveningsProtected: winsCount,
                    goalTitle: viewModel.profile.goalTitle,
                    goalPercent: viewModel.profile.goalProgressPercent,
                    isCompactPreview: true
                )
                .clipShape(RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))

                if let renderedStoryImage {
                    ShareLink(
                        item: Image(uiImage: renderedStoryImage),
                        preview: SharePreview(
                            "My Month in Savings",
                            image: Image(uiImage: renderedStoryImage)
                        )
                    ) {
                        TactilePrimaryPillLabel(
                            title: "Export 9:16 Story Card",
                            systemImage: "square.and.arrow.up"
                        )
                    }
                    .buttonStyle(TactileButtonStyle())
                    .simultaneousGesture(TapGesture().onEnded {
                        Task { await viewModel.analytics.track(.monthlyCardShared) }
                    })
                }
            }
        }
    }

    private var historyFeedCard: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                HStack {
                    Text("Evening History")
                        .font(TroveTypography.sectionTitle())
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                    Spacer()
                }

                // Animated Filter Tabs
                HStack(spacing: 4) {
                    ForEach(InsightsFilter.allCases) { filter in
                        let isSelected = selectedFilter == filter
                        Button {
                            TroveHaptics.selectionTick()
                            withAnimation(TroveMotion.snappy) {
                                selectedFilter = filter
                            }
                        } label: {
                            Text(filter.rawValue)
                                .font(.system(size: 13, weight: isSelected ? .semibold : .medium))
                                .foregroundStyle(
                                    isSelected ? TroveColors.textPrimary(scheme) : TroveColors.textSecondary(scheme)
                                )
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 38)
                                .background {
                                    if isSelected {
                                        RoundedRectangle(cornerRadius: 11, style: .continuous)
                                            .fill(TroveColors.card(scheme))
                                            .troveHairlineStroke(scheme, cornerRadius: 11)
                                            .matchedGeometryEffect(id: "INSIGHTS_FILTER", in: filterNamespace)
                                    }
                                }
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(4)
                .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: 14, style: .continuous))

                if filteredHistory.isEmpty {
                    Text("Your evening wins and shield intercepts will appear here after your first protected night.")
                        .font(TroveTypography.bodyText())
                        .troveBodyLineSpacing()
                        .foregroundStyle(TroveColors.textSecondary(scheme))
                        .padding(.vertical, TroveSpacing.xs)
                } else {
                    VStack(spacing: 0) {
                        ForEach(Array(filteredHistory.enumerated()), id: \.element.id) { idx, session in
                            HStack(spacing: TroveSpacing.sm) {
                                ZStack {
                                    RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                                        .fill(session.status == .won ? TroveColors.sageGlow : TroveColors.amberGlow)
                                        .frame(width: 34, height: 34)
                                    Image(systemName: session.status == .won ? "checkmark" : "shield.slash")
                                        .font(.system(size: 14, weight: .semibold))
                                        .foregroundStyle(session.status == .won ? TroveColors.sage : TroveColors.amber)
                                }

                                VStack(alignment: .leading, spacing: 2) {
                                    Text(session.sessionDateKey)
                                        .font(.system(size: 15, weight: .semibold, design: .rounded))
                                        .monospacedDigit()
                                        .foregroundStyle(TroveColors.textPrimary(scheme))
                                    Text("\(session.shieldHits) intercepts · \(session.status.rawValue.capitalized)")
                                        .font(.system(size: 12, weight: .medium))
                                        .foregroundStyle(TroveColors.textSecondary(scheme))
                                }

                                Spacer()

                                Text(session.status == .won ? "+$\(Int(session.savedAmountUsd.rounded()))" : "$0")
                                    .font(.system(size: 16, weight: .bold, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(session.status == .won ? TroveColors.sage : TroveColors.textSecondary(scheme))
                            }
                            .padding(.vertical, 10)
                            .staggeredEntrance(index: idx)

                            if idx < filteredHistory.count - 1 {
                                Rectangle()
                                    .fill(TroveColors.hairline(scheme))
                                    .frame(height: 0.6)
                            }
                        }
                    }
                }
            }
        }
    }

    private func shortHourLabel(_ hour: Int) -> String {
        switch hour {
        case 0: return "12a"
        case 12: return "12p"
        case 13...23: return "\(hour - 12)p"
        default: return "\(hour)a"
        }
    }

    private func hitCount(weekday: Int, hour: Int) -> Int {
        let cal = Calendar.current
        return viewModel.sessionHistory.reduce(0) { acc, session in
            guard cal.component(.weekday, from: session.startedAt) == weekday else { return acc }
            return acc + session.hitHours.filter { $0 == hour }.count
        }
    }

    private func cellColor(forHits hits: Int) -> Color {
        switch hits {
        case 0: return TroveColors.softCard(scheme)
        case 1: return TroveColors.sage.opacity(0.42)
        case 2: return TroveColors.sage.opacity(0.82)
        default: return TroveColors.amber.opacity(0.88)
        }
    }

    @MainActor
    private func renderStoryCard() {
        let monthName = Date().formatted(.dateTime.month(.wide))
        let winsCount = viewModel.sessionHistory.filter { $0.status == .won }.count
        let card = ShareableSavingsCard(
            monthName: monthName,
            monthSavedUsd: viewModel.savedThisMonth(),
            totalSavedUsd: viewModel.profile.totalSavedUsd,
            streakDays: viewModel.profile.currentStreak,
            eveningsProtected: winsCount,
            goalTitle: viewModel.profile.goalTitle,
            goalPercent: viewModel.profile.goalProgressPercent,
            isCompactPreview: false
        )
        .frame(width: 360, height: 640) // Exact 9:16 Stories aspect ratio
        let renderer = ImageRenderer(content: card)
        renderer.scale = 3.0
        renderedStoryImage = renderer.uiImage
    }
}
