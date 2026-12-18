import SharedCore
import SwiftUI

struct GoalsView: View {
    @Environment(\.colorScheme) private var scheme
    @ObservedObject var viewModel: TroveAppViewModel

    @State private var showCreateSheet = false
    @State private var newGoalTitle = ""
    @State private var newGoalTargetText = "1500"
    @State private var newGoalIcon = "airplane"
    @State private var calcOrdersPerWeek: Double = 3
    @State private var calcAvgOrderUsd: Double = 38

    private let iconOptions = ["airplane", "shield.fill", "laptopcomputer", "camera.fill", "house.fill", "target"]

    private var annualProjectionUsd: Double {
        calcOrdersPerWeek * calcAvgOrderUsd * 52.0
    }

    private var monthsToGoal: Double {
        let monthly = max(1, annualProjectionUsd / 12.0)
        return max(0.5, (viewModel.profile.goalTargetUsd / monthly * 10).rounded() / 10)
    }

    var body: some View {
        NavigationStack {
            ZStack {
                TroveColors.canvas(scheme).ignoresSafeArea()

                ScrollView(showsIndicators: false) {
                    VStack(spacing: TroveSpacing.md) {
                        activeGoalSpotlightCard
                        goalsListCard
                        savingsCalculatorCard
                    }
                    .padding(.horizontal, TroveSpacing.screenHorizontal)
                    .padding(.top, TroveSpacing.xs)
                    .padding(.bottom, 112)
                }
            }
            .navigationTitle("Goals")
            .navigationBarTitleDisplayMode(.large)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showCreateSheet = true
                    } label: {
                        Image(systemName: "plus.circle.fill")
                            .font(.system(size: 20, weight: .semibold))
                            .foregroundStyle(TroveColors.sage)
                    }
                    .accessibilityLabel("New goal")
                }
            }
            .onAppear {
                calcAvgOrderUsd = viewModel.profile.avgOrderUsd
            }
            .sheet(isPresented: $showCreateSheet) {
                createGoalSheet
            }
        }
    }

    private var activeGoalSpotlightCard: some View {
        let active = viewModel.profile.activeGoal
        return TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.lg, accentGlow: TroveColors.sageGlow) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                HStack {
                    Image(systemName: active.iconName)
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(TroveColors.amber)
                    Text(active.title)
                        .font(TroveTypography.sectionTitle())
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                    Spacer()
                    Text("\(active.progressPercent)%")
                        .font(.system(size: 16, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.sage)
                }

                Text("$\(Int(active.savedUsd.rounded())) of $\(Int(active.targetUsd.rounded()))")
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Capsule(style: .continuous)
                            .fill(TroveColors.softCard(scheme))
                        Capsule(style: .continuous)
                            .fill(LinearGradient(colors: [TroveColors.sage, TroveColors.amber.opacity(0.85)], startPoint: .leading, endPoint: .trailing))
                            .frame(width: max(10, geo.size.width * CGFloat(active.progressFraction)))
                            .animation(TroveMotion.calm, value: active.progressFraction)
                    }
                }
                .frame(height: 8)
            }
        }
    }

    private var goalsListCard: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("Savings Goals")
                    .font(TroveTypography.sectionTitle())
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                ForEach(viewModel.profile.goals) { goal in
                    let isSelected = goal.id == viewModel.profile.activeGoalId
                    HStack(spacing: TroveSpacing.sm) {
                        Button {
                            TroveHaptics.selectionTick()
                            viewModel.selectGoal(goal.id)
                        } label: {
                            HStack(spacing: TroveSpacing.sm) {
                                ZStack {
                                    RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                                        .fill(isSelected ? TroveColors.sageGlow : TroveColors.softCard(scheme))
                                        .frame(width: 36, height: 36)
                                    Image(systemName: goal.iconName)
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundStyle(isSelected ? TroveColors.sage : TroveColors.textSecondary(scheme))
                                }
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(goal.title)
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundStyle(TroveColors.textPrimary(scheme))
                                    Text("$\(Int(goal.savedUsd.rounded())) / $\(Int(goal.targetUsd.rounded()))")
                                        .font(.system(size: 12, weight: .medium))
                                        .monospacedDigit()
                                        .foregroundStyle(TroveColors.textSecondary(scheme))
                                }
                                Spacer()
                                Text("\(goal.progressPercent)%")
                                    .font(.system(size: 14, weight: .bold, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(isSelected ? TroveColors.sage : TroveColors.textSecondary(scheme))
                            }
                        }
                        .buttonStyle(.plain)

                        if viewModel.profile.goals.count > 1 {
                            Button(role: .destructive) {
                                viewModel.deleteGoal(goal.id)
                            } label: {
                                Image(systemName: "trash")
                                    .font(.system(size: 13))
                                    .foregroundStyle(TroveColors.textTertiary(scheme))
                                    .frame(width: 32, height: 32)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.vertical, 4)
                }
            }
        }
    }

    private var savingsCalculatorCard: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("Savings Pace Calculator")
                    .font(TroveTypography.sectionTitle())
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("$\(Int(annualProjectionUsd.rounded())) / year")
                            .font(.system(size: 24, weight: .bold, design: .rounded))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.sage)
                        Text("~\(String(format: "%.1f", monthsToGoal)) months to fund \(viewModel.profile.goalTitle)")
                            .font(.system(size: 12, weight: .medium))
                            .monospacedDigit()
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                    }
                    Spacer()
                }

                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("Skipped orders / week")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                        Spacer()
                        Text("\(Int(calcOrdersPerWeek))x")
                            .font(.system(size: 13, weight: .semibold, design: .rounded))
                            .monospacedDigit()
                    }
                    Slider(value: $calcOrdersPerWeek, in: 1...14, step: 1)
                        .tint(TroveColors.sage)
                }

                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("Average order baseline")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(TroveColors.textSecondary(scheme))
                        Spacer()
                        Text("$\(Int(calcAvgOrderUsd))")
                            .font(.system(size: 13, weight: .semibold, design: .rounded))
                            .monospacedDigit()
                    }
                    Slider(value: $calcAvgOrderUsd, in: 15...120, step: 1) { editing in
                        if !editing {
                            viewModel.updateProfileGoals(
                                goalTitle: viewModel.profile.goalTitle,
                                goalTargetUsd: viewModel.profile.goalTargetUsd,
                                avgOrderUsd: calcAvgOrderUsd
                            )
                        }
                    }
                    .tint(TroveColors.sage)
                }

                Text("Projection = weekly orders × avg order × 52 weeks. Virtual jar tracking only.")
                    .font(.system(size: 11))
                    .foregroundStyle(TroveColors.textTertiary(scheme))
            }
        }
    }

    private var createGoalSheet: some View {
        NavigationStack {
            Form {
                Section("Goal") {
                    TextField("Goal name (e.g. Tokyo Flight)", text: $newGoalTitle)
                    TextField("Target ($)", text: $newGoalTargetText)
                        .keyboardType(.decimalPad)
                }

                Section("Icon") {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 12) {
                            ForEach(iconOptions, id: \.self) { icon in
                                Button {
                                    newGoalIcon = icon
                                } label: {
                                    Image(systemName: icon)
                                        .font(.system(size: 18, weight: .semibold))
                                        .frame(width: 44, height: 44)
                                        .background(
                                            newGoalIcon == icon ? TroveColors.sageGlow : TroveColors.softCard(scheme),
                                            in: RoundedRectangle(cornerRadius: 12)
                                        )
                                        .foregroundStyle(newGoalIcon == icon ? TroveColors.sage : TroveColors.textPrimary(scheme))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
            }
            .navigationTitle("New Goal")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { showCreateSheet = false }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        let target = max(50, Double(newGoalTargetText) ?? 1500)
                        viewModel.addGoal(title: newGoalTitle, targetUsd: target, iconName: newGoalIcon)
                        newGoalTitle = ""
                        showCreateSheet = false
                    }
                    .disabled(newGoalTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}
