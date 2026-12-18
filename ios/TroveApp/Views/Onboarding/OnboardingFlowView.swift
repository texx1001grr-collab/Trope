import FamilyControls
import SharedCore
import SwiftUI

struct OnboardingFlowView: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ObservedObject var viewModel: TroveAppViewModel

    @State private var currentPage = 0
    @State private var emailInput = ""
    @State private var magicLinkSent = false
    @State private var showPicker = false
    @State private var authError: String?
    @State private var goalTitleInput = "Japan Trip"
    @State private var goalTargetInput: Double = 2000
    @State private var ordersPerWeekInput: Double = 3
    @State private var avgOrderUsdInput: Double = 38

    private var transitionStyle: AnyTransition {
        reduceMotion ? TroveMotion.gentleFade : TroveMotion.stepSlide
    }

    var body: some View {
        ZStack {
            TroveColors.canvas(scheme).ignoresSafeArea()

            VStack(spacing: 0) {
                // Horizontal Progress Capsule
                HStack(spacing: TroveSpacing.xs) {
                    ForEach(0..<5, id: \.self) { index in
                        Capsule(style: .continuous)
                            .fill(index <= currentPage ? TroveColors.sage : TroveColors.softCard(scheme))
                            .frame(height: 5)
                            .animation(TroveMotion.snappy, value: currentPage)
                    }
                }
                .padding(.horizontal, TroveSpacing.screenHorizontal)
                .padding(.top, TroveSpacing.md)

                // Single-focus asymmetric animated step container
                ZStack {
                    switch currentPage {
                    case 0:
                        accountSyncStep
                            .transition(transitionStyle)
                    case 1:
                        goalCalculatorStep
                            .transition(transitionStyle)
                    case 2:
                        screenTimePermissionStep
                            .transition(transitionStyle)
                    case 3:
                        pickerAndWindowStep
                            .transition(transitionStyle)
                    default:
                        notificationStep
                            .transition(transitionStyle)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .animation(TroveMotion.calm, value: currentPage)
            }
        }
        .onAppear {
            goalTitleInput = viewModel.profile.goalTitle
            goalTargetInput = viewModel.profile.goalTargetUsd
            avgOrderUsdInput = viewModel.profile.avgOrderUsd
        }
        .familyActivityPicker(
            isPresented: $showPicker,
            selection: Binding(
                get: { viewModel.screenTime.activitySelection },
                set: { viewModel.screenTime.persistSelection($0) }
            )
        )
    }

    private var accountSyncStep: some View {
        VStack(alignment: .leading, spacing: TroveSpacing.lg) {
            Spacer()

            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("STEP 1 OF 5")
                    .font(TroveTypography.micro())
                    .tracking(1.4)
                    .foregroundStyle(TroveColors.sage)

                Text("Welcome to Trove")
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                Text("Pause impulse orders at night and channel that energy into a real savings goal.")
                    .font(TroveTypography.bodyText())
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textSecondary(scheme))
            }

            if !viewModel.profile.email.isEmpty {
                TactileCard(
                    cornerRadius: TroveRadius.card,
                    padding: TroveSpacing.md,
                    accentGlow: TroveColors.sageGlow
                ) {
                    HStack(spacing: TroveSpacing.sm) {
                        ZStack {
                            RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                                .fill(TroveColors.sageGlow)
                                .frame(width: 36, height: 36)
                            Image(systemName: "checkmark.seal.fill")
                                .foregroundStyle(TroveColors.sage)
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Synced Account")
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(TroveColors.sage)
                            Text("\(viewModel.profile.email) · \(viewModel.profile.goalTitle)")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(TroveColors.textPrimary(scheme))
                        }
                    }
                }
            } else {
                TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                    VStack(spacing: TroveSpacing.sm) {
                        TextField("you@example.com", text: $emailInput)
                            .keyboardType(.emailAddress)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .font(TroveTypography.bodyText())
                            .padding(.horizontal, TroveSpacing.md)
                            .frame(minHeight: 48)
                            .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))

                        Button {
                            TroveHaptics.lightTap()
                            Task {
                                try? await viewModel.supabase.sendMagicLink(email: emailInput)
                                magicLinkSent = true
                            }
                        } label: {
                            Text(magicLinkSent ? "Magic Link Sent — Check Inbox" : "Send Magic Sign-In Link")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(TroveColors.sage)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 44)
                                .background(TroveColors.sageGlow, in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
                        }
                        .buttonStyle(TactileButtonStyle())
                    }
                }
            }

            Spacer()

            Button {
                withAnimation(TroveMotion.calm) { currentPage = 1 }
            } label: {
                TactilePrimaryPillLabel(title: "Continue", systemImage: "arrow.right")
            }
            .buttonStyle(TactileButtonStyle())
        }
        .padding(TroveSpacing.lg)
    }

    private var goalCalculatorStep: some View {
        let annualProjection = ordersPerWeekInput * avgOrderUsdInput * 52.0
        let monthsToGoal = max(0.5, (goalTargetInput / max(1, annualProjection / 12.0) * 10).rounded() / 10)

        return VStack(alignment: .leading, spacing: TroveSpacing.md) {
            Spacer()

            VStack(alignment: .leading, spacing: TroveSpacing.xs) {
                Text("STEP 2 OF 5")
                    .font(TroveTypography.micro())
                    .tracking(1.4)
                    .foregroundStyle(TroveColors.sage)

                Text("Your Savings Goal & Pace")
                    .font(.system(size: 30, weight: .bold, design: .rounded))
                    .foregroundStyle(TroveColors.textPrimary(scheme))
            }

            TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md, accentGlow: TroveColors.sageGlow) {
                VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                    TextField("Goal name (e.g. Japan Trip)", text: $goalTitleInput)
                        .font(TroveTypography.bodyMedium())
                        .padding(.horizontal, 12)
                        .frame(minHeight: 44)
                        .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))

                    HStack {
                        Text("Estimated annual savings")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                        Spacer()
                        Text("$\(Int(annualProjection.rounded()))/yr")
                            .font(.system(size: 18, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.sage)
                    }

                    Text("~\(String(format: "%.1f", monthsToGoal)) months to reach $\(Int(goalTargetInput.rounded()))")
                        .font(.system(size: 12, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.textSecondary(scheme))

                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text("Orders / week: \(Int(ordersPerWeekInput))x")
                            Spacer()
                            Text("Avg order: $\(Int(avgOrderUsdInput))")
                        }
                        .font(.system(size: 12, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.textSecondary(scheme))

                        Slider(value: $ordersPerWeekInput, in: 1...14, step: 1)
                            .tint(TroveColors.sage)
                        Slider(value: $avgOrderUsdInput, in: 15...120, step: 1)
                            .tint(TroveColors.sage)
                    }
                }
            }

            Spacer()

            Button {
                viewModel.updateProfileGoals(
                    goalTitle: goalTitleInput,
                    goalTargetUsd: goalTargetInput,
                    avgOrderUsd: avgOrderUsdInput
                )
                withAnimation(TroveMotion.calm) { currentPage = 2 }
            } label: {
                TactilePrimaryPillLabel(title: "Continue", systemImage: "arrow.right")
            }
            .buttonStyle(TactileButtonStyle())
        }
        .padding(TroveSpacing.lg)
    }

    private var screenTimePermissionStep: some View {
        VStack(alignment: .leading, spacing: TroveSpacing.lg) {
            Spacer()

            ZStack {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(TroveColors.sageGlow)
                    .frame(width: 64, height: 64)
                Image(systemName: "hand.raised.shield.fill")
                    .font(.system(size: 28, weight: .semibold))
                    .foregroundStyle(TroveColors.sage)
            }

            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("STEP 3 OF 5")
                    .font(TroveTypography.micro())
                    .tracking(1.4)
                    .foregroundStyle(TroveColors.sage)

                Text("Private, On-Device Screen Time Shield")
                    .font(.system(size: 30, weight: .bold, design: .rounded))
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                Text("Trove uses Apple Family Controls strictly on your iPhone to pause delivery and shopping apps at night. Apple never shares your app activity or browsing data with our servers.")
                    .font(TroveTypography.bodyText())
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textSecondary(scheme))
            }

            if let authError {
                Text(authError)
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(TroveColors.amber)
            }

            Spacer()

            Button {
                Task {
                    do {
                        try await viewModel.screenTime.requestAuthorization()
                        await viewModel.analytics.track(.screentimePermissionGranted)
                        TroveHaptics.success()
                        withAnimation(TroveMotion.calm) { currentPage = 3 }
                    } catch {
                        TroveHaptics.warning()
                        authError = "Screen Time approval is needed to block apps automatically."
                    }
                }
            } label: {
                TactilePrimaryPillLabel(
                    title: viewModel.screenTime.isAuthorized ? "Authorized — Continue" : "Allow Screen Time Access"
                )
            }
            .buttonStyle(TactileButtonStyle())
        }
        .padding(TroveSpacing.lg)
    }

    private var pickerAndWindowStep: some View {
        let selectedCount = viewModel.screenTime.activitySelection.applicationTokens.count

        return VStack(alignment: .leading, spacing: TroveSpacing.lg) {
            Spacer()

            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("STEP 4 OF 5")
                    .font(TroveTypography.micro())
                    .tracking(1.4)
                    .foregroundStyle(TroveColors.sage)

                Text("Pick 2–5 Impulse Apps")
                    .font(.system(size: 30, weight: .bold, design: .rounded))
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                Text("Select DoorDash, Uber Eats, Amazon, or any store that tempts you after dinner. Web checkout domains are already pre-protected.")
                    .font(TroveTypography.bodyText())
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textSecondary(scheme))
            }

            Button {
                showPicker = true
            } label: {
                TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                    HStack {
                        ZStack {
                            RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                                .fill(TroveColors.sageGlow)
                                .frame(width: 36, height: 36)
                            Image(systemName: "apps.iphone")
                                .foregroundStyle(TroveColors.sage)
                        }
                        Text(selectedCount == 0 ? "Choose Apps to Shield" : "\(selectedCount) Apps Selected")
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(TroveColors.textPrimary(scheme))
                        Spacer()
                        Image(systemName: "chevron.right")
                            .foregroundStyle(TroveColors.textTertiary(scheme))
                    }
                }
            }
            .buttonStyle(TactileButtonStyle())

            TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md, isSoftSurface: true) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Evening Protection Window")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(TroveColors.textSecondary(scheme))
                    Text(viewModel.blockWindows.first?.formattedRange ?? "19:30–00:30")
                        .font(.system(size: 22, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                }
            }

            Spacer()

            Button {
                withAnimation(TroveMotion.calm) { currentPage = 4 }
            } label: {
                TactilePrimaryPillLabel(title: "Continue", systemImage: "arrow.right")
            }
            .buttonStyle(TactileButtonStyle())
        }
        .padding(TroveSpacing.lg)
    }

    private var notificationStep: some View {
        VStack(alignment: .leading, spacing: TroveSpacing.lg) {
            Spacer()

            ZStack {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(TroveColors.amberGlow)
                    .frame(width: 64, height: 64)
                Image(systemName: "sun.horizon.fill")
                    .font(.system(size: 28, weight: .semibold))
                    .foregroundStyle(TroveColors.amber)
            }

            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("STEP 5 OF 5")
                    .font(TroveTypography.micro())
                    .tracking(1.4)
                    .foregroundStyle(TroveColors.sage)

                Text("Celebrate Wins at 9:00 AM")
                    .font(.system(size: 30, weight: .bold, design: .rounded))
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                Text("Every morning you resist ordering, Trove credits your virtual savings jar and sends a quiet morning update.")
                    .font(TroveTypography.bodyText())
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textSecondary(scheme))
            }

            Spacer()

            Button {
                Task {
                    _ = await viewModel.notifications.requestAuthorization()
                    TroveHaptics.success()
                    withAnimation(TroveMotion.calm) {
                        viewModel.completeOnboarding()
                    }
                }
            } label: {
                TactilePrimaryPillLabel(
                    title: "Enable Morning Check-Ins & Finish",
                    systemImage: "checkmark"
                )
            }
            .buttonStyle(TactileButtonStyle())
        }
        .padding(TroveSpacing.lg)
    }
}
