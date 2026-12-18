import SharedCore
import SwiftUI

struct SanctuaryView: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ObservedObject var viewModel: TroveAppViewModel
    @Binding var isTabBarHidden: Bool
    var onNavigateToActivity: (() -> Void)? = nil

    @State private var showCravingModal = false
    @State private var showProtectionSheet = false
    @State private var keeperFloat = false
    @State private var shieldPulse = false
    @State private var celebrationFeedbackTrigger = 0

    private var shelterStage: KeeperShelterStage {
        SessionEngine.shelterStage(forTotalSaved: viewModel.profile.totalSavedUsd)
    }

    var body: some View {
        NavigationStack {
            ZStack {
                TroveColors.canvas(scheme).ignoresSafeArea()

                ScrollView(showsIndicators: false) {
                    VStack(spacing: TroveSpacing.md) {
                        // Top Status Row: Streak Flame Pill + Tappable Live Shield Pill
                        HStack(spacing: TroveSpacing.xs) {
                            streakFlamePill
                            Spacer()
                            Button {
                                TroveHaptics.lightTap()
                                showProtectionSheet = true
                            } label: {
                                shieldLivePill
                            }
                            .buttonStyle(.plain)
                        }
                        .padding(.top, TroveSpacing.xs)

                        if !viewModel.screenTime.isAuthorized {
                            ScreenTimeRevokedBanner()
                                .transition(.opacity.combined(with: .move(edge: .top)))
                        }

                        // Hero Savings + Main Trophy Card
                        heroSavingsCard

                        // Elevated Keeper Shelter Card with Finch-style tap reaction & savings/streak sync
                        KeeperSanctuaryCard(
                            stage: shelterStage,
                            totalSavedUsd: viewModel.profile.totalSavedUsd,
                            goalTitle: viewModel.profile.goalTitle,
                            avgOrderUsd: viewModel.profile.avgOrderUsd,
                            streak: viewModel.profile.currentStreak,
                            goalFraction: viewModel.profile.goalProgressFraction,
                            isFloating: keeperFloat
                        )

                        // Emergency CTA anchored comfortably near thumb reach
                        Button {
                            Task { await viewModel.analytics.track(.urgeButtonTapped) }
                            showCravingModal = true
                        } label: {
                            HStack(spacing: TroveSpacing.xs) {
                                Image(systemName: "wind")
                                    .font(.system(size: 17, weight: .semibold))
                                Text("I'm craving to order")
                                    .font(.system(size: 16, weight: .semibold, design: .rounded))
                            }
                            .foregroundStyle(TrovePalette.darkPrimaryText)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 56)
                            .background(
                                Capsule(style: .continuous)
                                    .fill(
                                        LinearGradient(
                                            colors: [
                                                TroveColors.sage,
                                                Color(red: 0x52 / 255.0, green: 0x82 / 255.0, blue: 0x67 / 255.0)
                                            ],
                                            startPoint: .topLeading,
                                            endPoint: .bottomTrailing
                                        )
                                    )
                            )
                            .overlay(
                                Capsule(style: .continuous)
                                    .strokeBorder(
                                        LinearGradient(
                                            colors: [
                                                TroveColors.amber.opacity(0.65),
                                                TroveColors.sage.opacity(0.45)
                                            ],
                                            startPoint: .topLeading,
                                            endPoint: .bottomTrailing
                                        ),
                                        lineWidth: 1.1
                                    )
                            )
                        }
                        .buttonStyle(TactileButtonStyle())
                        .padding(.top, TroveSpacing.xs)
                    }
                    .padding(.horizontal, TroveSpacing.screenHorizontal)
                    .padding(.bottom, 112) // Clears floating glass tab bar cleanly
                }
            }
            .navigationTitle("Home")
            .navigationBarTitleDisplayMode(.large)
            .sheet(isPresented: $showProtectionSheet) {
                ShieldSettingsView(viewModel: viewModel)
            }
            .fullScreenCover(isPresented: $showCravingModal) {
                CravingReliefModal(
                    avgOrderUsd: viewModel.profile.avgOrderUsd,
                    goalTitle: viewModel.profile.goalTitle
                )
            }
            .onChange(of: showCravingModal) { _, presented in
                withAnimation(TroveMotion.snappy) {
                    isTabBarHidden = presented
                }
            }
            .onChange(of: viewModel.pendingSettlementOutcome) { _, outcome in
                if case .won = outcome {
                    celebrationFeedbackTrigger += 1
                } else if case .overriddenFreezeAvailable = outcome {
                    TroveHaptics.warning()
                }
            }
            .sensoryFeedback(.success, trigger: celebrationFeedbackTrigger)
            .onAppear {
                guard !reduceMotion else { return }
                withAnimation(.easeInOut(duration: 2.6).repeatForever(autoreverses: true)) {
                    keeperFloat = true
                }
                withAnimation(.easeInOut(duration: 1.8).repeatForever(autoreverses: true)) {
                    shieldPulse = true
                }
            }
            .alert(
                "Last night needs a quick check-in",
                isPresented: Binding(
                    get: {
                        if case .overriddenFreezeAvailable = viewModel.pendingSettlementOutcome {
                            return true
                        }
                        return false
                    },
                    set: { _ in }
                )
            ) {
                Button("Use 1 Streak Freeze") {
                    TroveHaptics.softImpact()
                    viewModel.applyStreakFreeze()
                }
                Button("Start Fresh Today", role: .cancel) {
                    viewModel.declineFreezeAndReset()
                }
            } message: {
                Text("You unlocked a blocked app last night, so $0 was credited. Spend 1 Streak Freeze to preserve your streak, or reset guilt-free.")
            }
        }
    }

    private var streakFlamePill: some View {
        HStack(spacing: 6) {
            Image(systemName: "flame.fill")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(TroveColors.amber)
            AnimatedIntegerText(
                value: viewModel.profile.currentStreak,
                suffix: "d streak",
                font: .system(size: 13, weight: .semibold, design: .rounded),
                color: TroveColors.textPrimary(scheme)
            )
            Text("· \(viewModel.profile.streakFreezesAvailable) freeze")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(TroveColors.textSecondary(scheme))
        }
        .frame(minHeight: 32)
    }

    private var shieldLivePill: some View {
        HStack(spacing: 6) {
            Image(systemName: "shield.lefthalf.filled")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(
                    !viewModel.screenTime.isAuthorized
                        ? TroveColors.warmCoral
                        : viewModel.isEffectiveShieldActive ? TroveColors.sage : TroveColors.amber
                )
            Text(
                !viewModel.screenTime.isAuthorized
                    ? "Screen Time Needed"
                    : viewModel.isEffectiveShieldActive
                    ? "Shield Active"
                    : "Armed \(viewModel.blockWindows.first?.startFormatted ?? "19:30")"
            )
                .font(.system(size: 12, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(TroveColors.textSecondary(scheme))
            Image(systemName: "chevron.right")
                .font(.system(size: 10, weight: .semibold))
                .foregroundStyle(TroveColors.textTertiary(scheme))
        }
        .frame(minHeight: 32)
    }

    private var heroSavingsCard: some View {
        TactileCard(
            cornerRadius: TroveRadius.card,
            padding: TroveSpacing.lg,
            accentGlow: TroveColors.sageGlow
        ) {
            VStack(alignment: .leading, spacing: TroveSpacing.md) {
                HStack(alignment: .center, spacing: TroveSpacing.md) {
                    SavingsJarHeroView(
                        goalFraction: viewModel.profile.goalProgressFraction,
                        goalPercent: viewModel.profile.goalProgressPercent,
                        celebrationTrigger: celebrationFeedbackTrigger
                    )

                    VStack(alignment: .leading, spacing: 6) {
                        Text(viewModel.isShieldActive ? "Kitchen protected · Saved this month" : "Saved in your jar this month")
                            .font(TroveTypography.caption())
                            .foregroundStyle(TroveColors.textSecondary(scheme))

                        AnimatedCurrencyText(
                            amount: viewModel.savedThisMonth(),
                            font: TroveTypography.heroCounter(size: 46),
                            color: TroveColors.textPrimary(scheme)
                        )

                        Text("Lifetime jar: $\(Int(viewModel.profile.totalSavedUsd.rounded()))")
                            .font(TroveTypography.caption())
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                    }
                    Spacer(minLength: 0)
                }

                Rectangle()
                    .fill(TroveColors.hairline(scheme))
                    .frame(height: 0.7)

                // Main Trophy Progress Bar
                VStack(alignment: .leading, spacing: 10) {
                    HStack(alignment: .firstTextBaseline) {
                        HStack(spacing: 6) {
                            Image(systemName: "trophy.fill")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(TroveColors.amber)
                            Text("Main Trophy · \(viewModel.profile.goalTitle)")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(TroveColors.textPrimary(scheme))
                                .lineLimit(1)
                        }
                        Spacer()
                        AnimatedIntegerText(
                            value: viewModel.profile.goalProgressPercent,
                            suffix: "%",
                            font: .system(size: 15, weight: .bold, design: .rounded),
                            color: TroveColors.sage
                        )
                    }

                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule(style: .continuous)
                                .fill(TroveColors.softCard(scheme))
                            Capsule(style: .continuous)
                                .fill(
                                    LinearGradient(
                                        colors: [TroveColors.sage, TroveColors.amber.opacity(0.85)],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    )
                                )
                                .frame(
                                    width: max(
                                        10,
                                        geo.size.width * CGFloat(viewModel.profile.goalProgressFraction)
                                    )
                                )
                                .animation(TroveMotion.calm, value: viewModel.profile.goalProgressFraction)
                        }
                    }
                    .frame(height: 8)

                    HStack {
                        Text("$\(Int(viewModel.profile.totalSavedUsd.rounded())) of $\(Int(viewModel.profile.goalTargetUsd.rounded()))")
                            .font(.system(size: 12, weight: .medium))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                        Spacer()
                        Text("1 night = +\(String(format: "%.1f%%", viewModel.profile.singleOrderGoalImpactPercent))")
                            .font(.system(size: 12, weight: .medium))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.sage)
                    }
                }

                Rectangle()
                    .fill(TroveColors.hairline(scheme))
                    .frame(height: 0.7)

                // Strava-inspired 7-Day Weekly Cadence Strip
                weeklyCadenceStrip
            }
        }
    }

    private var weeklyCadenceStrip: some View {
        let dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        let wonCount = min(6, max(0, viewModel.profile.currentStreak))

        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Weekly Evening Cadence")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(TroveColors.textSecondary(scheme))
                Spacer()
                Text("\(viewModel.profile.currentStreak)/7 nights")
                    .font(.system(size: 12, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(TroveColors.sage)
            }

            HStack(spacing: 8) {
                ForEach(Array(dayLabels.enumerated()), id: \.offset) { index, label in
                    let isWon = index < wonCount
                    let isTonight = index == wonCount

                    VStack(spacing: 6) {
                        ZStack {
                            Circle()
                                .fill(
                                    isWon
                                        ? TroveColors.sageGlow
                                        : isTonight
                                        ? TroveColors.amberGlow
                                        : TroveColors.softCard(scheme)
                                )
                                .frame(width: 34, height: 34)
                                .overlay(
                                    Circle()
                                        .strokeBorder(
                                            isWon
                                                ? TroveColors.sage
                                                : isTonight
                                                ? TroveColors.amber
                                                : TroveColors.hairline(scheme),
                                            lineWidth: 1.0
                                        )
                                )

                            if isWon {
                                Image(systemName: "checkmark")
                                    .font(.system(size: 12, weight: .bold))
                                    .foregroundStyle(TroveColors.sage)
                            } else if isTonight {
                                Image(systemName: "shield.lefthalf.filled")
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundStyle(TroveColors.amber)
                            } else {
                                Circle()
                                    .fill(TroveColors.textTertiary(scheme))
                                    .frame(width: 4, height: 4)
                            }
                        }

                        Text(label)
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                    }
                    .frame(maxWidth: .infinity)
                }
            }
        }
    }
}

struct SavingsJarHeroView: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let goalFraction: Double
    let goalPercent: Int
    let celebrationTrigger: Int

    @State private var pulseContribution = false

    private var clampedFill: CGFloat {
        CGFloat(min(1.0, max(0.06, goalFraction)))
    }

    var body: some View {
        ZStack(alignment: .bottom) {
            // Subtle warm halo behind the vessel
            Circle()
                .fill(TroveColors.sage.opacity(pulseContribution ? 0.28 : 0.14))
                .frame(width: 112, height: 112)
                .blur(radius: 16)
                .offset(y: -8)

            VStack(spacing: 0) {
                // Cork & brass collar
                RoundedRectangle(cornerRadius: 4, style: .continuous)
                    .fill(
                        LinearGradient(
                            colors: [TroveColors.amber, TroveColors.amber.opacity(0.68)],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                    .frame(width: 44, height: 10)

                RoundedRectangle(cornerRadius: 4, style: .continuous)
                    .fill(TroveColors.softCard(scheme))
                    .frame(width: 56, height: 7)
                    .overlay(
                        RoundedRectangle(cornerRadius: 4, style: .continuous)
                            .strokeBorder(TroveColors.hairline(scheme), lineWidth: 0.7)
                    )

                // Glass body with calibrated fill level
                ZStack(alignment: .bottom) {
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .fill(TroveColors.softCard(scheme).opacity(0.65))

                    GeometryReader { geo in
                        let fillHeight = geo.size.height * clampedFill
                        ZStack(alignment: .bottom) {
                            LinearGradient(
                                colors: [
                                    TroveColors.sage,
                                    TroveColors.sage.opacity(0.75)
                                ],
                                startPoint: .bottom,
                                endPoint: .top
                            )
                            .frame(height: fillHeight)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                            .animation(TroveMotion.calm, value: clampedFill)

                            // Meniscus rim
                            Rectangle()
                                .fill(TroveColors.amber.opacity(0.55))
                                .frame(height: 2)
                                .offset(y: -max(0, fillHeight - 2))
                                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                        }
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 19, style: .continuous))

                    // Engraved 25% / 50% / 75% calibration notches
                    VStack(spacing: 0) {
                        Spacer()
                        calibrationTick
                        Spacer()
                        calibrationTick
                        Spacer()
                        calibrationTick
                        Spacer()
                    }
                    .padding(.horizontal, 12)

                    // Glass specular edge highlight
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .strokeBorder(
                            LinearGradient(
                                colors: [Color.white.opacity(0.28), TroveColors.hairline(scheme)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ),
                            lineWidth: 1.0
                        )

                    Text("\(goalPercent)%")
                        .font(.system(size: 13, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                        .padding(.bottom, 10)
                }
                .frame(width: 82, height: 112)
            }
            .scaleEffect(pulseContribution && !reduceMotion ? 1.04 : 1.0)
            .animation(TroveMotion.snappy, value: pulseContribution)
        }
        .frame(width: 96, height: 136)
        .onChange(of: celebrationTrigger) { _, _ in
            guard !reduceMotion else { return }
            pulseContribution = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.65) {
                pulseContribution = false
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Savings jar \(goalPercent) percent full")
    }

    private var calibrationTick: some View {
        Rectangle()
            .fill(Color.white.opacity(0.18))
            .frame(width: 14, height: 1)
            .frame(maxWidth: .infinity, alignment: .trailing)
    }
}

struct KeeperSanctuaryCard: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let stage: KeeperShelterStage
    let totalSavedUsd: Double
    let goalTitle: String
    let avgOrderUsd: Double
    let streak: Int
    let goalFraction: Double
    let isFloating: Bool

    @State private var tapCount = 0
    @State private var showSpeechBubble = false
    @State private var isHopping = false
    @State private var atmosphereIndex = 1 // 0 Dusk, 1 Midnight, 2 Dawn

    private let atmosphereLabels = ["Dusk", "Midnight", "Dawn"]

    private var encouragementMessage: String {
        let lines = [
            "Kitchen’s closed after dark — saving $\(Int(avgOrderUsd.rounded())) tonight.",
            "Every quiet evening brings \(goalTitle) closer.",
            "Deep breath. Cravings fade in under three minutes.",
            "Your lantern shelter is glowing steady tonight."
        ]
        return lines[abs(tapCount) % lines.count]
    }

    private var skyGradientColors: [Color] {
        switch atmosphereIndex {
        case 0:
            return [
                Color(red: 0x1A / 255.0, green: 0x26 / 255.0, blue: 0x21 / 255.0),
                Color(red: 0x24 / 255.0, green: 0x36 / 255.0, blue: 0x2C / 255.0),
                Color(red: 0x2F / 255.0, green: 0x43 / 255.0, blue: 0x36 / 255.0)
            ]
        case 2:
            return [
                Color(red: 0x27 / 255.0, green: 0x38 / 255.0, blue: 0x30 / 255.0),
                Color(red: 0x3A / 255.0, green: 0x4D / 255.0, blue: 0x41 / 255.0),
                Color(red: 0x56 / 255.0, green: 0x63 / 255.0, blue: 0x53 / 255.0)
            ]
        default:
            return [
                TrovePalette.darkCanvas,
                Color(red: 0x12 / 255.0, green: 0x1D / 255.0, blue: 0x17 / 255.0),
                Color(red: 0x1A / 255.0, green: 0x2A / 255.0, blue: 0x21 / 255.0)
            ]
        }
    }

    var body: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Keeper’s Sanctuary · Stage \(stage.rawValue + 1)/5")
                            .font(TroveTypography.caption())
                            .foregroundStyle(TroveColors.sage)
                        Text(stage.title)
                            .font(TroveTypography.sectionTitle())
                            .foregroundStyle(TroveColors.textPrimary(scheme))
                    }
                    Spacer()
                    Picker("Atmosphere", selection: $atmosphereIndex) {
                        ForEach(0..<atmosphereLabels.count, id: \.self) { idx in
                            Text(atmosphereLabels[idx]).tag(idx)
                        }
                    }
                    .pickerStyle(.segmented)
                    .frame(maxWidth: 168)
                }

                // Layered depth atmospheric shelter stage (tap Keeper for encouragement)
                Button {
                    TroveHaptics.softImpact()
                    tapCount += 1
                    withAnimation(TroveMotion.snappy) {
                        showSpeechBubble = true
                        if !reduceMotion {
                            isHopping = true
                        }
                    }
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.42) {
                        withAnimation(TroveMotion.calm) {
                            isHopping = false
                        }
                    }
                } label: {
                    ZStack {
                        RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous)
                            .fill(
                                LinearGradient(
                                    colors: skyGradientColors,
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                            .frame(height: 164)

                        // Subtle twilight stars & moon glow
                        Circle()
                            .fill(TroveColors.amber.opacity(0.16))
                            .frame(width: 84, height: 84)
                            .offset(x: -95, y: -34)
                            .blur(radius: 10)

                        Circle()
                            .fill(TroveColors.amber.opacity(0.85))
                            .frame(width: 18, height: 18)
                            .offset(x: -95, y: -36)

                        // Distant mountain ridge silhouette
                        Ellipse()
                            .fill(Color.black.opacity(0.28))
                            .frame(width: 320, height: 70)
                            .offset(y: 62)

                        if showSpeechBubble {
                            Text(encouragementMessage)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(TrovePalette.darkPrimaryText)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(
                                    TrovePalette.darkSoftCard.opacity(0.95),
                                    in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .strokeBorder(Color.white.opacity(0.14), lineWidth: 0.7)
                                )
                                .frame(maxWidth: 210, alignment: .trailing)
                                .offset(x: 42, y: -44)
                                .transition(.opacity.combined(with: .scale(scale: 0.94)))
                        }

                        // Consistency-driven firefly embers inside Keeper's twilight stage
                        let fireflyCount = min(6, max(1, streak))
                        ForEach(0..<fireflyCount, id: \.self) { idx in
                            Circle()
                                .fill(TroveColors.amber.opacity(0.75))
                                .frame(width: idx.isMultiple(of: 2) ? 4 : 3, height: idx.isMultiple(of: 2) ? 4 : 3)
                                .offset(
                                    x: CGFloat([-110, -56, 36, 98, -24, 72][idx]),
                                    y: CGFloat([-18, 22, -28, 14, -44, -8][idx]) + ((isFloating && !reduceMotion) ? -4 : 4)
                                )
                        }

                        HStack(alignment: .bottom, spacing: 22) {
                            Image(systemName: shelterIcon)
                                .font(.system(size: CGFloat(42 + stage.rawValue * 5), weight: .medium))
                                .foregroundStyle(
                                    LinearGradient(
                                        colors: [TroveColors.amber, Color(red: 0xF3 / 255.0, green: 0xE6 / 255.0, blue: 0xC8 / 255.0)],
                                        startPoint: .top,
                                        endPoint: .bottom
                                    )
                                )
                                .shadow(color: TroveColors.amber.opacity(min(0.45, 0.16 + Double(streak) * 0.04)), radius: 14, y: 2)

                            // Keeper companion with gentle floating idle motion + hop
                            VStack(spacing: 5) {
                                ZStack {
                                    Circle()
                                        .fill(TroveColors.sage)
                                        .frame(width: 38, height: 38)
                                        .overlay(
                                            Circle()
                                                .strokeBorder(Color.white.opacity(0.25), lineWidth: 0.8)
                                        )
                                    HStack(spacing: 6) {
                                        Circle().fill(TrovePalette.darkCanvas).frame(width: 4, height: 4)
                                        Circle().fill(TrovePalette.darkCanvas).frame(width: 4, height: 4)
                                    }
                                    .offset(y: -1)
                                }
                                .offset(y: isHopping ? -14 : ((isFloating && !reduceMotion) ? -6 : 0))

                                Capsule()
                                    .fill(Color.black.opacity(0.35))
                                    .frame(width: (isFloating || isHopping) ? 20 : 28, height: 4)
                            }

                            // Mirrored Sanctuary Jar totem synced to savings progress
                            VStack(spacing: 2) {
                                RoundedRectangle(cornerRadius: 2, style: .continuous)
                                    .fill(TroveColors.amber.opacity(0.85))
                                    .frame(width: 12, height: 4)
                                ZStack(alignment: .bottom) {
                                    RoundedRectangle(cornerRadius: 6, style: .continuous)
                                        .fill(Color.white.opacity(0.08))
                                    RoundedRectangle(cornerRadius: 5, style: .continuous)
                                        .fill(TroveColors.sage.opacity(0.88))
                                        .frame(height: max(5, 28 * CGFloat(min(1.0, goalFraction))))
                                }
                                .frame(width: 22, height: 30)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 6, style: .continuous)
                                        .strokeBorder(Color.white.opacity(0.22), lineWidth: 0.8)
                                )
                            }
                        }
                        .offset(y: 10)
                    }
                    .overlay(
                        RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous)
                            .strokeBorder(Color.white.opacity(0.08), lineWidth: 0.7)
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Tap Keeper companion for encouragement")

                HStack {
                    if let next = stage.nextThresholdUsd {
                        let remaining = max(0, Int((next - totalSavedUsd).rounded()))
                        Text("\(streak)-night streak keeps lantern steady · $\(remaining) to next shelter")
                            .font(.system(size: 12, weight: .medium))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                    } else {
                        Text("\(streak)-night streak · Highest sanctuary reached")
                            .font(.system(size: 12, weight: .medium))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.sage)
                    }
                    Spacer()
                    Text("\(Int((goalFraction * 100).rounded()))% jar")
                        .font(.system(size: 12, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.textTertiary(scheme))
                }
            }
        }
    }

    private var shelterIcon: String {
        switch stage {
        case .lanternCamp: return "flame.fill"
        case .canvasPavilion: return "tent.fill"
        case .timberCabin: return "house.fill"
        case .cedarSanctuary: return "house.lodge.fill"
        case .stoneVilla: return "building.columns.fill"
        }
    }
}

struct ScreenTimeRevokedBanner: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        HStack(spacing: TroveSpacing.sm) {
            ZStack {
                RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                    .fill(TroveColors.amberGlow)
                    .frame(width: 34, height: 34)
                Image(systemName: "exclamationmark.triangle.fill")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(TroveColors.amber)
            }
            VStack(alignment: .leading, spacing: 2) {
                Text("Screen Time Permission Paused")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(TroveColors.textPrimary(scheme))
                Text("Re-enable Screen Time for Trove in iOS Settings to keep apps shielded.")
                    .font(.system(size: 12, weight: .regular))
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textSecondary(scheme))
            }
            Spacer()
        }
        .padding(TroveSpacing.md)
        .background(TroveColors.card(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous)
                .strokeBorder(TroveColors.amber.opacity(0.38), lineWidth: 0.9)
        )
    }
}
