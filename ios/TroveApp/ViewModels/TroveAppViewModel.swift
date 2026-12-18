import Foundation
import SharedCore
import SwiftData
import SwiftUI
import WidgetKit

@MainActor
final class TroveAppViewModel: ObservableObject {
    @Published var profile: UserSavingsProfile
    @Published var blockWindows: [BlockWindowConfig]
    @Published var sessionHistory: [EveningSessionState]
    @Published var isShieldActive: Bool
    @Published var cooldownUnlockAt: Date?
    @Published var onboardingCompleted: Bool
    @Published var pendingSettlementOutcome: SettlementOutcome = .nonePending
    @Published var customWebDomains: [String]
    @Published var includeFoodCategory: Bool
    @Published var includeShoppingCategory: Bool
    @Published var syncErrorMessage: String?

    let store: AppGroupStore
    let engine: SessionEngine
    let screenTime: ScreenTimeCoordinator
    let notifications: NotificationCoordinator
    let analytics: SupabaseAnalyticsService
    let supabase = SupabaseClientService()

    init() {
        let store = AppGroupStore(suiteName: TroveConstants.appGroupID)
        let config = TroveConfig.current
        let analytics = SupabaseAnalyticsService(
            supabaseURL: config.supabaseURL,
            supabaseAnonKey: config.supabaseAnonKey,
            store: store
        )

        self.store = store
        self.analytics = analytics
        self.engine = SessionEngine(store: store, analytics: analytics)
        self.screenTime = ScreenTimeCoordinator(store: store)
        self.notifications = NotificationCoordinator()

        self.profile = store.profile
        self.blockWindows = store.blockWindows
        self.sessionHistory = store.sessionHistory
        self.isShieldActive = store.isShieldActive
        self.cooldownUnlockAt = store.cooldownUnlockAt
        self.onboardingCompleted = store.onboardingCompleted
        self.customWebDomains = store.customWebDomains
        self.includeFoodCategory = store.includeFoodCategory
        self.includeShoppingCategory = store.includeShoppingCategory
    }

    func onAppLaunch(modelContext: ModelContext) {
        screenTime.refreshAuthorizationStatus()
        engine.clearCooldownIfElapsed()
        cooldownUnlockAt = store.cooldownUnlockAt

        // Re-register active DeviceActivity schedules on every launch
        screenTime.registerActiveSchedules(blockWindows)

        // Check if an overnight session should settle (e.g., after window end or >= 09:00)
        settleIfReady(modelContext: modelContext)
        refreshFromStore()
    }

    func settleIfReady(modelContext: ModelContext) {
        guard let active = store.currentSession else { return }
        let cal = Calendar.current
        let now = Date()
        let isPastMorning = cal.component(.hour, from: now) >= TroveConstants.morningSettlementHour
        let isDifferentDay = SessionEngine.dateKey(for: now) != active.sessionDateKey

        if !store.isShieldActive && (isDifferentDay || isPastMorning) {
            let outcome = engine.settleMorning(now: now)
            pendingSettlementOutcome = outcome
            refreshFromStore()
            persistLatestHistoryToSwiftData(modelContext: modelContext)
            WidgetCenter.shared.reloadAllTimelines()

            if case let .won(savedUsd, streak) = outcome, profile.morningWinPushEnabled {
                notifications.sendImmediateMorningWinNotification(savedUsd: savedUsd, streak: streak)
            }
            Task { await supabase.syncProfile(profile) }
        }
    }

    func handleDeepLink(_ url: URL) {
        guard url.scheme == "trove",
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              let token = components.queryItems?.first(where: { $0.name == "token" })?.value else {
            return
        }

        Task {
            do {
                if let synced = try await supabase.exchangeDeepLinkToken(token) {
                    store.profile = synced
                    self.profile = synced
                    WidgetCenter.shared.reloadAllTimelines()
                }
            } catch {
                self.syncErrorMessage = "Could not verify sign-in link. Try requesting a new Magic Link."
            }
        }
    }

    func applyStreakFreeze() {
        if engine.applyStreakFreeze() {
            pendingSettlementOutcome = .nonePending
            refreshFromStore()
            WidgetCenter.shared.reloadAllTimelines()
            Task { await supabase.syncProfile(profile) }
        }
    }

    func declineFreezeAndReset() {
        engine.declineStreakFreezeAndReset()
        pendingSettlementOutcome = .nonePending
        refreshFromStore()
        WidgetCenter.shared.reloadAllTimelines()
        Task { await supabase.syncProfile(profile) }
    }

    var isEffectiveShieldActive: Bool {
        screenTime.isAuthorized && isShieldActive && (includeFoodCategory || includeShoppingCategory || !customWebDomains.isEmpty)
    }

    func updateProfileGoals(goalTitle: String, goalTargetUsd: Double, avgOrderUsd: Double) {
        var updated = store.profile
        let safeTitle = goalTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Japan Trip" : goalTitle
        let safeTarget = max(50, goalTargetUsd)
        updated.goalTitle = safeTitle
        updated.goalTargetUsd = safeTarget
        updated.avgOrderUsd = max(5, avgOrderUsd)
        if let idx = updated.goals.firstIndex(where: { $0.id == updated.activeGoalId }) {
            updated.goals[idx].title = safeTitle
            updated.goals[idx].targetUsd = safeTarget
        }
        store.profile = updated
        profile = updated
        WidgetCenter.shared.reloadAllTimelines()
        Task { await supabase.syncProfile(updated) }
    }

    func selectGoal(_ goalId: UUID) {
        var updated = store.profile
        guard let target = updated.goals.first(where: { $0.id == goalId }) else { return }
        updated.activeGoalId = target.id
        updated.goalTitle = target.title
        updated.goalTargetUsd = target.targetUsd
        updated.totalSavedUsd = target.savedUsd
        store.profile = updated
        profile = updated
        WidgetCenter.shared.reloadAllTimelines()
    }

    func addGoal(title: String, targetUsd: Double, iconName: String) {
        var updated = store.profile
        let newGoal = SavingsGoal(
            title: title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "New Goal" : title,
            targetUsd: max(50, targetUsd),
            savedUsd: 0,
            iconName: iconName
        )
        updated.goals.append(newGoal)
        updated.activeGoalId = newGoal.id
        updated.goalTitle = newGoal.title
        updated.goalTargetUsd = newGoal.targetUsd
        updated.totalSavedUsd = newGoal.savedUsd
        store.profile = updated
        profile = updated
        WidgetCenter.shared.reloadAllTimelines()
    }

    func deleteGoal(_ goalId: UUID) {
        var updated = store.profile
        guard updated.goals.count > 1 else { return }
        updated.goals.removeAll { $0.id == goalId }
        if updated.activeGoalId == goalId, let first = updated.goals.first {
            updated.activeGoalId = first.id
            updated.goalTitle = first.title
            updated.goalTargetUsd = first.targetUsd
            updated.totalSavedUsd = first.savedUsd
        }
        store.profile = updated
        profile = updated
        WidgetCenter.shared.reloadAllTimelines()
    }

    func relaunchOnboarding() {
        store.onboardingCompleted = false
        onboardingCompleted = false
    }

    func updateNotificationPreferences(morningWin: Bool, weeklyTransfer: Bool) {
        var updated = store.profile
        updated.morningWinPushEnabled = morningWin
        updated.weeklySavingsPushEnabled = weeklyTransfer
        store.profile = updated
        profile = updated
        notifications.scheduleWeeklySavingsTransferPush(
            weeklySavedUsd: savedLastSevenDays(),
            enabled: weeklyTransfer
        )
    }

    func requestCooldownIfNeeded(duration: CooldownOption) -> Bool {
        if engine.canModifyActiveProtection() {
            return true
        }
        cooldownUnlockAt = engine.requestTurnOffCooldown(duration: duration)
        return false
    }

    func saveBlockWindows(_ updatedWindows: [BlockWindowConfig]) {
        let clamped = Array(updatedWindows.prefix(TroveConstants.maxUserEditableWindows))
        store.blockWindows = clamped
        blockWindows = clamped
        screenTime.registerActiveSchedules(clamped)
        refreshFromStore()
    }

    func addCustomDomain(_ domain: String) {
        let cleaned = domain
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .replacingOccurrences(of: "https://", with: "")
            .replacingOccurrences(of: "http://", with: "")
        guard !cleaned.isEmpty, !customWebDomains.contains(cleaned) else { return }
        customWebDomains.append(cleaned)
        store.customWebDomains = customWebDomains
        if store.isShieldActive {
            ShieldStoreAdapter.applyShield(from: store)
        }
    }

    func removeCustomDomain(_ domain: String) {
        guard engine.canModifyActiveProtection() else { return }
        customWebDomains.removeAll { $0 == domain }
        store.customWebDomains = customWebDomains
        if store.isShieldActive {
            ShieldStoreAdapter.applyShield(from: store)
        }
    }

    func updateCategoryToggles(food: Bool, shopping: Bool) {
        store.includeFoodCategory = food
        store.includeShoppingCategory = shopping
        includeFoodCategory = food
        includeShoppingCategory = shopping
        if store.isShieldActive {
            ShieldStoreAdapter.applyShield(from: store)
        }
    }

    func completeOnboarding() {
        store.onboardingCompleted = true
        onboardingCompleted = true
        screenTime.registerActiveSchedules(blockWindows)
        notifications.scheduleMorningSettlementReminder(
            avgOrderUsd: profile.avgOrderUsd,
            currentStreak: profile.currentStreak
        )
        notifications.scheduleWeeklySavingsTransferPush(
            weeklySavedUsd: savedLastSevenDays(),
            enabled: profile.weeklySavingsPushEnabled
        )
    }

    func deleteAccountAndAllData(modelContext: ModelContext) async throws {
        try await supabase.deleteAccountAndData()
        ShieldStoreAdapter.clearShield()
        store.clearAllLocalState()

        try? modelContext.delete(model: PersistedEveningSession.self)
        try? modelContext.delete(model: PersistedBlockWindow.self)
        try? modelContext.save()

        profile = UserSavingsProfile()
        blockWindows = [BlockWindowConfig()]
        sessionHistory = []
        isShieldActive = false
        cooldownUnlockAt = nil
        onboardingCompleted = false
        WidgetCenter.shared.reloadAllTimelines()
    }

    func savedThisMonth() -> Double {
        engine.savedThisMonth()
    }

    func savedLastSevenDays() -> Double {
        let weekAgo = Date().addingTimeInterval(-7 * 24 * 60 * 60)
        return sessionHistory
            .filter { $0.status == .won && $0.startedAt >= weekAgo }
            .reduce(0) { $0 + $1.savedAmountUsd }
    }

    func refreshFromStore() {
        profile = store.profile
        blockWindows = store.blockWindows
        sessionHistory = store.sessionHistory
        isShieldActive = store.isShieldActive
        cooldownUnlockAt = store.cooldownUnlockAt
    }

    private func persistLatestHistoryToSwiftData(modelContext: ModelContext) {
        guard let latest = store.sessionHistory.last else { return }
        modelContext.insert(PersistedEveningSession(from: latest))
        try? modelContext.save()
    }
}
