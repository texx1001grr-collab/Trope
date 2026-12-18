import Combine
import FamilyControls
import SharedCore
import SwiftUI

struct ShieldSettingsView: View {
    @Environment(\.colorScheme) private var scheme
    @ObservedObject var viewModel: TroveAppViewModel

    @Namespace private var cooldownNamespace
    @State private var showPicker = false
    @State private var newDomainText = ""
    @State private var cooldownNotice: String?
    @State private var now = Date()
    @State private var cooldownWarningTick = 0

    private let ticker = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            ZStack {
                TroveColors.canvas(scheme).ignoresSafeArea()

                ScrollView(showsIndicators: false) {
                    VStack(spacing: TroveSpacing.md) {
                        // Instant Emotional Status Header with Live Countdown Ring
                        statusHeaderCard

                        // Bento Card: Blocked Apps & Categories
                        blockedTargetsCard

                        // Bento Card: Active Schedule Windows (up to 3)
                        scheduleWindowsCard

                        // Bento Card: Web Domains Editor
                        webDomainsCard

                        // Turn-off Cooldown Animated Selector & Ring
                        cooldownSelectorCard

                        if let cooldownNotice {
                            HStack(spacing: TroveSpacing.xs) {
                                Image(systemName: "hourglass")
                                    .foregroundStyle(TroveColors.amber)
                                Text(cooldownNotice)
                                    .font(.system(size: 13, weight: .medium))
                                    .foregroundStyle(TroveColors.amber)
                            }
                            .padding(TroveSpacing.sm)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(TroveColors.amberGlow, in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
                        }
                    }
                    .padding(.horizontal, TroveSpacing.screenHorizontal)
                    .padding(.top, TroveSpacing.xs)
                    .padding(.bottom, 112)
                }
            }
            .navigationTitle("Shield")
            .navigationBarTitleDisplayMode(.large)
            .familyActivityPicker(
                isPresented: $showPicker,
                selection: Binding(
                    get: { viewModel.screenTime.activitySelection },
                    set: { viewModel.screenTime.persistSelection($0) }
                )
            )
            .sensoryFeedback(.warning, trigger: cooldownWarningTick)
            .onReceive(ticker) { date in
                now = date
                viewModel.engine.clearCooldownIfElapsed(now: date)
                viewModel.cooldownUnlockAt = viewModel.store.cooldownUnlockAt
            }
        }
    }

    private var statusHeaderCard: some View {
        let primary = viewModel.blockWindows.first
        let countdownInfo = nextWindowCountdownInfo(for: primary, now: now)

        return TactileCard(
            cornerRadius: TroveRadius.card,
            padding: TroveSpacing.lg,
            accentGlow: viewModel.isShieldActive ? TroveColors.sageGlow : TroveColors.amberGlow
        ) {
            HStack(spacing: TroveSpacing.md) {
                // Live Ring Indicator
                ZStack {
                    Circle()
                        .stroke(TroveColors.softCard(scheme), lineWidth: 5)
                        .frame(width: 68, height: 68)

                    Circle()
                        .trim(from: 0, to: countdownInfo.progress)
                        .stroke(
                            viewModel.isShieldActive ? TroveColors.sage : TroveColors.amber,
                            style: StrokeStyle(lineWidth: 5, lineCap: .round)
                        )
                        .frame(width: 68, height: 68)
                        .rotationEffect(.degrees(-90))
                        .animation(TroveMotion.calm, value: countdownInfo.progress)

                    Image(systemName: viewModel.isShieldActive ? "lock.shield.fill" : "shield.lefthalf.filled")
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(viewModel.isShieldActive ? TroveColors.sage : TroveColors.amber)
                }

                VStack(alignment: .leading, spacing: 4) {
                    Text(viewModel.isShieldActive ? "ACTIVE PROTECTION" : "SCHEDULED TONIGHT")
                        .font(TroveTypography.micro())
                        .tracking(1.0)
                        .foregroundStyle(viewModel.isShieldActive ? TroveColors.sage : TroveColors.amber)

                    Text(
                        viewModel.isShieldActive
                            ? "Protected until \(formatted12h(hour: primary?.endHour ?? 0, minute: primary?.endMinute ?? 30))"
                            : "Armed for \(formatted12h(hour: primary?.startHour ?? 19, minute: primary?.startMinute ?? 30))"
                    )
                    .font(.system(size: 20, weight: .semibold, design: .rounded))
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                    Text(countdownInfo.caption)
                        .font(.system(size: 13, weight: .medium))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.textSecondary(scheme))
                }
                Spacer(minLength: 0)
            }
        }
    }

    private var blockedTargetsCard: some View {
        let appCount = viewModel.screenTime.activitySelection.applicationTokens.count
        let domainCount = viewModel.customWebDomains.count

        return TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.md) {
                HStack {
                    Text("Blocked Apps & Categories")
                        .font(TroveTypography.sectionTitle())
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                    Spacer()
                    Text("\(appCount) apps · \(domainCount) sites")
                        .font(.system(size: 12, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(TroveColors.sage)
                }

                Button {
                    if viewModel.requestCooldownIfNeeded(
                        duration: viewModel.blockWindows.first?.cooldownOption ?? .oneHour
                    ) {
                        showPicker = true
                    } else {
                        cooldownWarningTick += 1
                        cooldownNotice = "Active shield locked during Turn-off Cooldown."
                    }
                } label: {
                    HStack(spacing: TroveSpacing.sm) {
                        // Overlapping tactile icon stack
                        HStack(spacing: -8) {
                            overlappingAppGlyph("bag.fill", bg: TroveColors.sage)
                            overlappingAppGlyph("fork.knife", bg: TroveColors.amber)
                            overlappingAppGlyph("cart.fill", bg: TroveColors.softCard(scheme), fg: TroveColors.textPrimary(scheme))
                        }

                        VStack(alignment: .leading, spacing: 2) {
                            Text(appCount == 0 ? "Choose Delivery & Shopping Apps" : "Edit Shielded Apps")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(TroveColors.textPrimary(scheme))
                            Text(appCount == 0 ? "Tap to pick 2–5 impulse apps" : "\(appCount) apps selected in Family Controls")
                                .font(.system(size: 12, weight: .regular))
                                .foregroundStyle(TroveColors.textSecondary(scheme))
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(TroveColors.textTertiary(scheme))
                    }
                    .padding(TroveSpacing.sm)
                    .frame(minHeight: 54)
                    .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
                }
                .buttonStyle(TactileButtonStyle())

                Toggle(isOn: Binding(
                    get: { viewModel.includeFoodCategory },
                    set: {
                        TroveHaptics.lightTap()
                        viewModel.updateCategoryToggles(food: $0, shopping: viewModel.includeShoppingCategory)
                    }
                )) {
                    Text("Shield Food & Drink Category")
                        .font(TroveTypography.bodyMedium())
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                }
                .tint(TroveColors.sage)

                Toggle(isOn: Binding(
                    get: { viewModel.includeShoppingCategory },
                    set: {
                        TroveHaptics.lightTap()
                        viewModel.updateCategoryToggles(food: viewModel.includeFoodCategory, shopping: $0)
                    }
                )) {
                    Text("Shield Shopping Category")
                        .font(TroveTypography.bodyMedium())
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                }
                .tint(TroveColors.sage)

                Text("App and Safari shielding runs locally on your iPhone using Apple’s FamilyControls, ManagedSettings, and DeviceActivity entitlements.")
                    .font(TroveTypography.caption())
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textTertiary(scheme))
            }
        }
    }

    private var scheduleWindowsCard: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                HStack {
                    Text("Protection Windows")
                        .font(TroveTypography.sectionTitle())
                        .foregroundStyle(TroveColors.textPrimary(scheme))
                    Spacer()
                    if viewModel.blockWindows.count < TroveConstants.maxUserEditableWindows {
                        Button {
                            TroveHaptics.lightTap()
                            var updated = viewModel.blockWindows
                            updated.append(
                                BlockWindowConfig(
                                    name: "Window \(updated.count + 1)",
                                    startHour: 20,
                                    startMinute: 0,
                                    endHour: 23,
                                    endMinute: 30
                                )
                            )
                            withAnimation(TroveMotion.snappy) {
                                viewModel.saveBlockWindows(updated)
                            }
                        } label: {
                            Label("Add", systemImage: "plus")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundStyle(TroveColors.sage)
                                .padding(.horizontal, 10)
                                .frame(minHeight: 34)
                                .background(TroveColors.sageGlow, in: Capsule(style: .continuous))
                        }
                        .buttonStyle(TactileButtonStyle())
                    }
                }

                ForEach(Array(viewModel.blockWindows.enumerated()), id: \.element.id) { index, window in
                    VStack(alignment: .leading, spacing: TroveSpacing.xs) {
                        Toggle(isOn: Binding(
                            get: { window.isEnabled },
                            set: { newVal in
                                if !newVal && !viewModel.requestCooldownIfNeeded(duration: window.cooldownOption) {
                                    cooldownWarningTick += 1
                                    cooldownNotice = "Protection cannot be turned off immediately. Cooldown started."
                                    return
                                }
                                TroveHaptics.lightTap()
                                var updated = viewModel.blockWindows
                                updated[index].isEnabled = newVal
                                viewModel.saveBlockWindows(updated)
                            }
                        )) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(window.name)
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundStyle(TroveColors.textPrimary(scheme))
                                Text(window.formattedRange)
                                    .font(.system(size: 13, weight: .medium, design: .rounded))
                                    .monospacedDigit()
                                    .foregroundStyle(TroveColors.textSecondary(scheme))
                            }
                        }
                        .tint(TroveColors.sage)

                        HStack(spacing: TroveSpacing.sm) {
                            DatePicker(
                                "Start",
                                selection: timeBinding(index: index, isStart: true),
                                displayedComponents: .hourAndMinute
                            )
                            .labelsHidden()

                            Text("to")
                                .font(TroveTypography.caption())
                                .foregroundStyle(TroveColors.textSecondary(scheme))

                            DatePicker(
                                "End",
                                selection: timeBinding(index: index, isStart: false),
                                displayedComponents: .hourAndMinute
                            )
                            .labelsHidden()
                        }
                    }
                    .padding(TroveSpacing.sm)
                    .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
                }
            }
        }
    }

    private var webDomainsCard: some View {
        TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("Protected Web Domains")
                    .font(TroveTypography.sectionTitle())
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                HStack(spacing: TroveSpacing.xs) {
                    TextField("Add domain (e.g. instacart.com)", text: $newDomainText)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .font(TroveTypography.bodyText())
                        .padding(.horizontal, TroveSpacing.sm)
                        .frame(minHeight: 44)
                        .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))

                    Button {
                        TroveHaptics.lightTap()
                        viewModel.addCustomDomain(newDomainText)
                        newDomainText = ""
                    } label: {
                        Text("Add")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(.white)
                            .padding(.horizontal, TroveSpacing.md)
                            .frame(minHeight: 44)
                            .background(TroveColors.sage, in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
                    }
                    .buttonStyle(TactileButtonStyle())
                }

                VStack(spacing: 0) {
                    ForEach(Array(viewModel.customWebDomains.enumerated()), id: \.element) { idx, domain in
                        HStack {
                            Text(domain)
                                .font(.system(size: 14, weight: .medium, design: .monospaced))
                                .foregroundStyle(TroveColors.textPrimary(scheme))
                            Spacer()
                            Button {
                                if viewModel.requestCooldownIfNeeded(
                                    duration: viewModel.blockWindows.first?.cooldownOption ?? .oneHour
                                ) {
                                    TroveHaptics.lightTap()
                                    viewModel.removeCustomDomain(domain)
                                } else {
                                    cooldownWarningTick += 1
                                    cooldownNotice = "Wait for cooldown before removing domains."
                                }
                            } label: {
                                Image(systemName: "minus.circle.fill")
                                    .font(.system(size: 18))
                                    .foregroundStyle(TroveColors.textTertiary(scheme))
                                    .frame(minWidth: 44, minHeight: 44)
                            }
                            .accessibilityLabel("Remove \(domain)")
                        }

                        if idx < viewModel.customWebDomains.count - 1 {
                            Rectangle()
                                .fill(TroveColors.hairline(scheme))
                                .frame(height: 0.6)
                        }
                    }
                }
            }
        }
    }

    private var cooldownSelectorCard: some View {
        let selectedCooldown = viewModel.blockWindows.first?.cooldownOption ?? .oneHour

        return TactileCard(cornerRadius: TroveRadius.card, padding: TroveSpacing.md) {
            VStack(alignment: .leading, spacing: TroveSpacing.sm) {
                Text("Turn-off Cooldown")
                    .font(TroveTypography.sectionTitle())
                    .foregroundStyle(TroveColors.textPrimary(scheme))

                Text("Prevents impulsive disabling while your evening shield is active.")
                    .font(TroveTypography.caption())
                    .troveBodyLineSpacing()
                    .foregroundStyle(TroveColors.textSecondary(scheme))

                // Custom matchedGeometryEffect segmented pill
                HStack(spacing: 4) {
                    ForEach(CooldownOption.allCases) { option in
                        let isSelected = selectedCooldown == option
                        Button {
                            TroveHaptics.selectionTick()
                            var updated = viewModel.blockWindows
                            if !updated.isEmpty {
                                updated[0].cooldownOption = option
                                withAnimation(TroveMotion.snappy) {
                                    viewModel.saveBlockWindows(updated)
                                }
                            }
                        } label: {
                            Text(option.label)
                                .font(.system(size: 14, weight: isSelected ? .semibold : .medium, design: .rounded))
                                .foregroundStyle(
                                    isSelected
                                        ? TroveColors.textPrimary(scheme)
                                        : TroveColors.textSecondary(scheme)
                                )
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 44)
                                .background {
                                    if isSelected {
                                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                                            .fill(TroveColors.card(scheme))
                                            .troveHairlineStroke(scheme, cornerRadius: 12)
                                            .matchedGeometryEffect(id: "COOLDOWN_PILL", in: cooldownNamespace)
                                    }
                                }
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(4)
                .background(TroveColors.softCard(scheme), in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))

                if let unlockAt = viewModel.cooldownUnlockAt, unlockAt > now {
                    let remaining = max(0, unlockAt.timeIntervalSince(now))
                    let total = selectedCooldown.seconds
                    let progress = max(0, min(1, 1.0 - (remaining / max(1, total))))

                    HStack(spacing: TroveSpacing.md) {
                        ZStack {
                            Circle()
                                .stroke(TroveColors.softCard(scheme), lineWidth: 4)
                                .frame(width: 44, height: 44)
                            Circle()
                                .trim(from: 0, to: progress)
                                .stroke(TroveColors.amber, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                                .frame(width: 44, height: 44)
                                .rotationEffect(.degrees(-90))
                        }

                        VStack(alignment: .leading, spacing: 2) {
                            Text("Cooldown active")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundStyle(TroveColors.amber)
                            Text("Unlocks in \(formatDuration(Int(remaining)))")
                                .font(.system(size: 15, weight: .semibold, design: .rounded))
                                .troveNumericStyle(tracking: -0.3)
                                .foregroundStyle(TroveColors.textPrimary(scheme))
                                .contentTransition(.numericText(value: remaining))
                        }
                        Spacer()
                    }
                    .padding(TroveSpacing.sm)
                    .background(TroveColors.amberGlow, in: RoundedRectangle(cornerRadius: TroveRadius.inner, style: .continuous))
                }
            }
        }
    }

    private func overlappingAppGlyph(_ symbol: String, bg: Color, fg: Color = .white) -> some View {
        ZStack {
            Circle()
                .fill(bg)
                .frame(width: 30, height: 30)
            Circle()
                .strokeBorder(TroveColors.card(scheme), lineWidth: 2)
                .frame(width: 30, height: 30)
            Image(systemName: symbol)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(fg)
        }
    }

    private func nextWindowCountdownInfo(
        for window: BlockWindowConfig?,
        now: Date
    ) -> (progress: CGFloat, caption: String) {
        let startH = window?.startHour ?? 19
        let startM = window?.startMinute ?? 30
        let endH = window?.endHour ?? 0
        let endM = window?.endMinute ?? 30

        let cal = Calendar.current
        let curH = cal.component(.hour, from: now)
        let curM = cal.component(.minute, from: now)
        let curTotal = curH * 60 + curM
        let startTotal = startH * 60 + startM
        let endTotal = endH * 60 + endM

        let windowDuration = SessionEngine.scheduleDurationMinutes(
            startHour: startH,
            startMinute: startM,
            endHour: endH,
            endMinute: endM
        )

        if viewModel.isShieldActive {
            let elapsed = (curTotal >= startTotal) ? (curTotal - startTotal) : ((24 * 60 - startTotal) + curTotal)
            let remaining = max(0, windowDuration - elapsed)
            let hrs = remaining / 60
            let mins = remaining % 60
            let progress = CGFloat(min(1.0, Double(elapsed) / Double(max(1, windowDuration))))
            return (progress, "\(hrs)h \(mins)m remaining in tonight’s window")
        } else {
            let untilStart = (startTotal >= curTotal) ? (startTotal - curTotal) : ((24 * 60 - curTotal) + startTotal)
            let hrs = untilStart / 60
            let mins = untilStart % 60
            return (0.18, "Starts in \(hrs)h \(mins)m · Window \(formatted12h(hour: startH, minute: startM))–\(formatted12h(hour: endH, minute: endM))")
        }
    }

    private func formatted12h(hour: Int, minute: Int) -> String {
        let period = hour >= 12 ? "PM" : "AM"
        let displayH = hour % 12 == 0 ? 12 : hour % 12
        return String(format: "%d:%02d %@", displayH, minute, period)
    }

    private func timeBinding(index: Int, isStart: Bool) -> Binding<Date> {
        Binding(
            get: {
                let w = viewModel.blockWindows[index]
                var comps = DateComponents()
                comps.hour = isStart ? w.startHour : w.endHour
                comps.minute = isStart ? w.startMinute : w.endMinute
                return Calendar.current.date(from: comps) ?? Date()
            },
            set: { newDate in
                let comps = Calendar.current.dateComponents([.hour, .minute], from: newDate)
                var updated = viewModel.blockWindows
                let candidateStartH = isStart ? (comps.hour ?? 19) : updated[index].startHour
                let candidateStartM = isStart ? (comps.minute ?? 30) : updated[index].startMinute
                let candidateEndH = isStart ? updated[index].endHour : (comps.hour ?? 0)
                let candidateEndM = isStart ? updated[index].endMinute : (comps.minute ?? 30)

                guard SessionEngine.isValidScheduleWindow(
                    startHour: candidateStartH,
                    startMinute: candidateStartM,
                    endHour: candidateEndH,
                    endMinute: candidateEndM
                ) else { return }

                updated[index].startHour = candidateStartH
                updated[index].startMinute = candidateStartM
                updated[index].endHour = candidateEndH
                updated[index].endMinute = candidateEndM
                viewModel.saveBlockWindows(updated)
            }
        )
    }

    private func formatDuration(_ seconds: Int) -> String {
        let hrs = seconds / 3600
        let mins = (seconds % 3600) / 60
        let secs = seconds % 60
        if hrs > 0 {
            return String(format: "%02d:%02d:%02d", hrs, mins, secs)
        }
        return String(format: "%02d:%02d", mins, secs)
    }
}
