import SharedCore
import SwiftData
import SwiftUI

struct SettingsView: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.modelContext) private var modelContext
    @ObservedObject var viewModel: TroveAppViewModel

    @State private var goalTitle: String = ""
    @State private var goalTargetText: String = ""
    @State private var avgOrderText: String = ""
    @State private var showDeleteConfirmation = false
    @State private var savedBanner = false
    @State private var deletionError: String?

    var body: some View {
        NavigationStack {
            ZStack {
                TroveColors.canvas(scheme).ignoresSafeArea()

                ScrollView(showsIndicators: false) {
                    VStack(spacing: TroveSpacing.md) {
                        if !viewModel.screenTime.isAuthorized {
                            ScreenTimeRevokedBanner()
                                .transition(.opacity.combined(with: .move(edge: .top)))
                        }

                        // Goal & Baseline Card
                        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                                sectionHeader(
                                    icon: "target",
                                    tint: TroveColors.amber,
                                    bg: TroveColors.amberGlow,
                                    title: "Savings Goal & Order Baseline"
                                )

                                VStack(spacing: TroveSpacing.xs) {
                                    fieldRow(label: "Goal Name") {
                                        TextField("Japan Trip", text: $goalTitle)
                                            .multilineTextAlignment(.trailing)
                                            .font(TroveTypography.bodyMedium())
                                    }

                                    hairlineDivider

                                    fieldRow(label: "Goal Target ($)") {
                                        TextField("2000", text: $goalTargetText)
                                            .keyboardType(.decimalPad)
                                            .multilineTextAlignment(.trailing)
                                            .font(.system(size: 15, weight: .semibold, design: .rounded))
                                            .monospacedDigit()
                                    }

                                    hairlineDivider

                                    fieldRow(label: "Average Order ($)") {
                                        TextField("38", text: $avgOrderText)
                                            .keyboardType(.decimalPad)
                                            .multilineTextAlignment(.trailing)
                                            .font(.system(size: 15, weight: .semibold, design: .rounded))
                                            .monospacedDigit()
                                    }
                                }

                                Button {
                                    TroveHaptics.success()
                                    viewModel.updateProfileGoals(
                                        goalTitle: goalTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                                            ? "Japan Trip"
                                            : goalTitle,
                                        goalTargetUsd: Double(goalTargetText) ?? viewModel.profile.goalTargetUsd,
                                        avgOrderUsd: Double(avgOrderText) ?? viewModel.profile.avgOrderUsd
                                    )
                                    withAnimation(TroveMotion.snappy) {
                                        savedBanner = true
                                    }
                                } label: {
                                    TactilePrimaryPillLabel(title: "Save Goal Settings")
                                }
                                .buttonStyle(TactileButtonStyle())
                                .padding(.top, 4)

                                if savedBanner {
                                    Text("Saved and updated widgets.")
                                        .font(.system(size: 12, weight: .medium))
                                        .foregroundStyle(TroveColors.sage)
                                }
                            }
                        }

                        // Notifications Card
                        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                                sectionHeader(
                                    icon: "bell.badge.fill",
                                    tint: TroveColors.sage,
                                    bg: TroveColors.sageGlow,
                                    title: "Notifications"
                                )

                                Toggle(isOn: Binding(
                                    get: { viewModel.profile.morningWinPushEnabled },
                                    set: {
                                        TroveHaptics.lightTap()
                                        viewModel.updateNotificationPreferences(
                                            morningWin: $0,
                                            weeklyTransfer: viewModel.profile.weeklySavingsPushEnabled
                                        )
                                    }
                                )) {
                                    Text("09:00 Morning Win Summary")
                                        .font(TroveTypography.bodyMedium())
                                        .foregroundStyle(TroveColors.textPrimary(scheme))
                                }
                                .tint(TroveColors.sage)
                                .frame(minHeight: 44)

                                hairlineDivider

                                Toggle(isOn: Binding(
                                    get: { viewModel.profile.weeklySavingsPushEnabled },
                                    set: {
                                        TroveHaptics.lightTap()
                                        viewModel.updateNotificationPreferences(
                                            morningWin: viewModel.profile.morningWinPushEnabled,
                                            weeklyTransfer: $0
                                        )
                                    }
                                )) {
                                    Text("Weekly Savings Transfer Reminder")
                                        .font(TroveTypography.bodyMedium())
                                        .foregroundStyle(TroveColors.textPrimary(scheme))
                                }
                                .tint(TroveColors.sage)
                                .frame(minHeight: 44)
                            }
                        }

                        // Membership Card (App Store Guideline 3.1.1 compliant — no external payment links)
                        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                                sectionHeader(
                                    icon: "person.crop.circle.fill",
                                    tint: TroveColors.sage,
                                    bg: TroveColors.sageGlow,
                                    title: "Membership"
                                )

                                HStack {
                                    Text("Subscription Status")
                                        .font(TroveTypography.bodyText())
                                        .foregroundStyle(TroveColors.textPrimary(scheme))
                                    Spacer()
                                    Text("Active via existing account")
                                        .font(.system(size: 13, weight: .medium))
                                        .foregroundStyle(TroveColors.sage)
                                }
                                .frame(minHeight: 44)

                                hairlineDivider

                                HStack {
                                    Text("Support Email")
                                        .font(TroveTypography.bodyText())
                                        .foregroundStyle(TroveColors.textPrimary(scheme))
                                    Spacer()
                                    Text(TroveConstants.supportEmail)
                                        .font(.system(size: 13, weight: .medium))
                                        .foregroundStyle(TroveColors.textSecondary(scheme))
                                }
                                .frame(minHeight: 44)
                            }
                        }

                        // Privacy & Account Card
                        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                                sectionHeader(
                                    icon: "lock.shield.fill",
                                    tint: TroveColors.amber,
                                    bg: TroveColors.amberGlow,
                                    title: "Privacy & On-Device Trust"
                                )

                                VStack(alignment: .leading, spacing: 6) {
                                    Text("On-device only: Apple Family Controls app tokens, Safari domain rules, and shield timestamps never leave your iPhone.")
                                        .font(.system(size: 12, weight: .regular))
                                        .troveBodyLineSpacing()
                                        .foregroundStyle(TroveColors.textSecondary(scheme))
                                    Text("Never accessed: No bank logins, no Plaid connections, no real money transfers, and no browsing history.")
                                        .font(.system(size: 12, weight: .regular))
                                        .troveBodyLineSpacing()
                                        .foregroundStyle(TroveColors.textSecondary(scheme))
                                }

                                hairlineDivider

                                Link(destination: TroveConfig.current.privacyPolicyURL) {
                                    HStack {
                                        Text("Privacy Policy")
                                            .font(TroveTypography.bodyMedium())
                                            .foregroundStyle(TroveColors.textPrimary(scheme))
                                        Spacer()
                                        Image(systemName: "arrow.up.right")
                                            .font(.system(size: 13, weight: .semibold))
                                            .foregroundStyle(TroveColors.textTertiary(scheme))
                                    }
                                    .frame(minHeight: 44)
                                }

                                hairlineDivider

                                Button {
                                    TroveHaptics.warning()
                                    showDeleteConfirmation = true
                                } label: {
                                    HStack {
                                        Text("Delete Account & Data")
                                            .font(.system(size: 15, weight: .semibold))
                                            .foregroundStyle(TroveColors.warmCoral)
                                        Spacer()
                                        Image(systemName: "trash")
                                            .font(.system(size: 14, weight: .semibold))
                                            .foregroundStyle(TroveColors.warmCoral)
                                    }
                                    .frame(minHeight: 44)
                                }
                                .buttonStyle(TactileButtonStyle())

                                if let deletionError {
                                    Text(deletionError)
                                        .font(.system(size: 12, weight: .medium))
                                        .foregroundStyle(TroveColors.warmCoral)
                                }
                            }
                        }
                        // Protection & Setup Navigation Card
                        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
                            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                                NavigationLink {
                                    ShieldSettingsView(viewModel: viewModel)
                                } label: {
                                    HStack {
                                        Label("Evening Protection", systemImage: "shield.lefthalf.filled")
                                            .font(TroveTypography.bodyMedium())
                                            .foregroundStyle(TroveColors.textPrimary(scheme))
                                        Spacer()
                                        Text(viewModel.blockWindows.first?.formattedRange ?? "19:30–00:30")
                                            .font(.system(size: 12, weight: .medium))
                                            .monospacedDigit()
                                            .foregroundStyle(TroveColors.textSecondary(scheme))
                                        Image(systemName: "chevron.right")
                                            .font(.system(size: 12, weight: .semibold))
                                            .foregroundStyle(TroveColors.textTertiary(scheme))
                                    }
                                    .frame(minHeight: 44)
                                }

                                hairlineDivider

                                Button {
                                    TroveHaptics.lightTap()
                                    viewModel.relaunchOnboarding()
                                } label: {
                                    HStack {
                                        Label("Habit Setup & Calculator", systemImage: "slider.horizontal.3")
                                            .font(TroveTypography.bodyMedium())
                                            .foregroundStyle(TroveColors.textPrimary(scheme))
                                        Spacer()
                                        Image(systemName: "chevron.right")
                                            .font(.system(size: 12, weight: .semibold))
                                            .foregroundStyle(TroveColors.textTertiary(scheme))
                                    }
                                    .frame(minHeight: 44)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .padding(.horizontal, TroveSpacing.screenHorizontal)
                    .padding(.top, TroveSpacing.xs)
                    .padding(.bottom, 112)
                }
            }
            .navigationTitle("Profile")
            .navigationBarTitleDisplayMode(.large)
            .onAppear {
                goalTitle = viewModel.profile.goalTitle
                goalTargetText = String(Int(viewModel.profile.goalTargetUsd.rounded()))
                avgOrderText = String(Int(viewModel.profile.avgOrderUsd.rounded()))
            }
            .confirmationDialog(
                "Delete Account & All Data?",
                isPresented: $showDeleteConfirmation,
                titleVisibility: .visible
            ) {
                Button("Permanently Delete Account & Data", role: .destructive) {
                    Task {
                        do {
                            try await viewModel.deleteAccountAndAllData(modelContext: modelContext)
                        } catch {
                            deletionError = "Unable to reach server right now. Check connection and try again."
                        }
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This permanently deletes your Trove account, server profile, and local SwiftData history.")
            }
        }
    }

    private func sectionHeader(icon: String, tint: Color, bg: Color, title: String) -> some View {
        HStack(spacing: TroveSpacing.sm) {
            ZStack {
                RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                    .fill(bg)
                    .frame(width: 32, height: 32)
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(tint)
            }
            Text(title)
                .font(TroveTypography.sectionTitle())
                .foregroundStyle(TroveColors.textPrimary(scheme))
        }
    }

    private func fieldRow<Field: View>(label: String, @ViewBuilder field: () -> Field) -> some View {
        HStack {
            Text(label)
                .font(TroveTypography.bodyText())
                .foregroundStyle(TroveColors.textSecondary(scheme))
            Spacer()
            field()
        }
        .frame(minHeight: 44)
    }

    private var hairlineDivider: some View {
        Rectangle()
            .fill(TroveColors.hairline(scheme))
            .frame(height: 0.6)
    }
}
