import Foundation

public final class SessionEngine: @unchecked Sendable {
    private let store: AppGroupStore
    private let analytics: AnalyticsService?
    private let calendar: Calendar

    public init(
        store: AppGroupStore,
        analytics: AnalyticsService? = nil,
        calendar: Calendar = .current
    ) {
        self.store = store
        self.analytics = analytics
        self.calendar = calendar
    }

    public static func dateKey(for date: Date, calendar: Calendar = .current) -> String {
        let comps = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", comps.year ?? 2026, comps.month ?? 1, comps.day ?? 1)
    }

    /// Called by DeviceActivityMonitorExtension.intervalDidStart
    @discardableResult
    public func intervalDidStart(windowId: UUID?, now: Date = Date()) -> EveningSessionState {
        let key = Self.dateKey(for: now, calendar: calendar)
        if let existing = store.currentSession, existing.sessionDateKey == key, existing.status == .active {
            store.isShieldActive = true
            return existing
        }

        let session = EveningSessionState(
            windowId: windowId,
            sessionDateKey: key,
            status: .active,
            shieldHits: 0,
            overrideCount: 0,
            hadOverride: false,
            savedAmountUsd: 0,
            lastHitHour: nil,
            hitHours: [],
            temporaryUnlockUntil: nil,
            startedAt: now,
            settledAt: nil
        )
        store.currentSession = session
        store.isShieldActive = true
        return session
    }

    /// Called by ShieldActionExtension when user hits a blocked app or domain
    @discardableResult
    public func recordShieldHit(now: Date = Date()) -> EveningSessionState {
        let hour = calendar.component(.hour, from: now)
        var session = store.currentSession ?? intervalDidStart(windowId: nil, now: now)
        session.shieldHits += 1
        session.lastHitHour = hour
        session.hitHours.append(hour)
        store.currentSession = session
        if let analytics {
            Task { await analytics.track(.shieldTriggered, properties: ["hour": String(hour)]) }
        }
        return session
    }

    /// Called when user taps "Close & Save $XX" on the Shield
    public func recordShieldBackedOff() {
        if let analytics {
            Task { await analytics.track(.shieldBackedOff, properties: [:]) }
        }
    }

    /// Escalating delay rule: 0 -> 10s, 1 -> 30s, >=2 -> 60s
    public static func overrideDelaySeconds(forOverrideCount overrideCount: Int) -> Int {
        switch overrideCount {
        case ...0: return 10
        case 1: return 30
        default: return 60
        }
    }

    public func currentOverrideDelaySeconds() -> Int {
        let count = store.currentSession?.overrideCount ?? 0
        return Self.overrideDelaySeconds(forOverrideCount: count)
    }

    /// Called ONLY after user completes the escalating wait delay and confirms 5-min unlock
    @discardableResult
    public func confirmTemporaryOverride(now: Date = Date()) -> Date {
        var session = store.currentSession ?? intervalDidStart(windowId: nil, now: now)
        session.hadOverride = true
        session.overrideCount += 1
        let unlockUntil = now.addingTimeInterval(TroveConstants.temporaryOverrideDurationSeconds)
        session.temporaryUnlockUntil = unlockUntil
        store.currentSession = session
        store.isShieldActive = false

        if let analytics {
            Task {
                await analytics.track(
                    .shieldOverrideConfirmed,
                    properties: ["override_count": String(session.overrideCount)]
                )
            }
        }
        return unlockUntil
    }

    /// Re-arms shield automatically after 5-minute temporary unlock expires
    public func reapplyShieldAfterTemporaryOverride(now: Date = Date()) {
        guard var session = store.currentSession, session.status == .active else { return }
        if let unlockUntil = session.temporaryUnlockUntil, now >= unlockUntil {
            session.temporaryUnlockUntil = nil
            store.currentSession = session
            store.isShieldActive = true
        }
    }

    /// Called by DeviceActivityMonitorExtension.intervalDidEnd
    public func intervalDidEnd() {
        store.isShieldActive = false
        if var session = store.currentSession {
            session.temporaryUnlockUntil = nil
            store.currentSession = session
        }
    }

    /// Morning Settlement (09:00 local notification or next app launch)
    public func settleMorning(now: Date = Date()) -> SettlementOutcome {
        guard var session = store.currentSession, session.status == .active else {
            return .nonePending
        }

        var profile = store.profile

        if !session.hadOverride {
            session.status = .won
            session.savedAmountUsd = profile.avgOrderUsd
            session.settledAt = now

            profile.totalSavedUsd += profile.avgOrderUsd
            if let idx = profile.goals.firstIndex(where: { $0.id == profile.activeGoalId }) {
                profile.goals[idx].savedUsd += profile.avgOrderUsd
            }
            profile.currentStreak += 1
            if profile.currentStreak > profile.longestStreak {
                profile.longestStreak = profile.currentStreak
            }

            store.profile = profile
            store.currentSession = nil
            store.isShieldActive = false
            appendToHistory(session)

            if let analytics {
                Task {
                    await analytics.track(
                        .morningWinCredited,
                        properties: [
                            "saved_usd": String(format: "%.2f", profile.avgOrderUsd),
                            "streak": String(profile.currentStreak)
                        ]
                    )
                }
            }
            return .won(savedUsd: profile.avgOrderUsd, newStreak: profile.currentStreak)
        } else {
            session.status = .overridden
            session.savedAmountUsd = 0
            session.settledAt = now
            store.currentSession = nil
            store.isShieldActive = false
            appendToHistory(session)

            if profile.streakFreezesAvailable > 0 && profile.currentStreak > 0 {
                return .overriddenFreezeAvailable(
                    freezesAvailable: profile.streakFreezesAvailable,
                    priorStreak: profile.currentStreak
                )
            } else {
                profile.currentStreak = 0
                store.profile = profile
                return .overriddenStreakReset
            }
        }
    }

    /// Consumes 1 streak freeze to preserve currentStreak after an overridden evening
    @discardableResult
    public func applyStreakFreeze() -> Bool {
        var profile = store.profile
        guard profile.streakFreezesAvailable > 0 else { return false }
        profile.streakFreezesAvailable -= 1
        store.profile = profile

        var history = store.sessionHistory
        if let idx = history.indices.last, history[idx].status == .overridden {
            history[idx].status = .frozen
            store.sessionHistory = history
        }
        return true
    }

    /// Guilt-free decline of streak freeze
    public func declineStreakFreezeAndReset() {
        var profile = store.profile
        profile.currentStreak = 0
        store.profile = profile
    }

    // MARK: - Turn-off Cooldown

    public func canModifyActiveProtection(now: Date = Date()) -> Bool {
        guard store.isShieldActive else { return true }
        guard let unlockAt = store.cooldownUnlockAt else { return false }
        return now >= unlockAt
    }

    @discardableResult
    public func requestTurnOffCooldown(duration: CooldownOption, now: Date = Date()) -> Date {
        if let existing = store.cooldownUnlockAt, existing > now {
            return existing
        }
        let target = now.addingTimeInterval(duration.seconds)
        store.cooldownUnlockAt = target
        return target
    }

    public func clearCooldownIfElapsed(now: Date = Date()) {
        if let unlockAt = store.cooldownUnlockAt, now >= unlockAt {
            store.cooldownUnlockAt = nil
        }
    }

    // MARK: - Schedule & Shelter Helpers

    public static func scheduleDurationMinutes(
        startHour: Int,
        startMinute: Int,
        endHour: Int,
        endMinute: Int
    ) -> Int {
        let startTotal = startHour * 60 + startMinute
        let endTotal = endHour * 60 + endMinute
        if endTotal >= startTotal {
            return endTotal - startTotal
        } else {
            return (24 * 60 - startTotal) + endTotal
        }
    }

    public static func isValidScheduleWindow(
        startHour: Int,
        startMinute: Int,
        endHour: Int,
        endMinute: Int
    ) -> Bool {
        let duration = scheduleDurationMinutes(
            startHour: startHour,
            startMinute: startMinute,
            endHour: endHour,
            endMinute: endMinute
        )
        return duration >= TroveConstants.minimumScheduleMinutes
    }

    public static func shelterStage(forTotalSaved totalSavedUsd: Double) -> KeeperShelterStage {
        switch totalSavedUsd {
        case ..<100: return .lanternCamp
        case 100..<300: return .canvasPavilion
        case 300..<750: return .timberCabin
        case 750..<1500: return .cedarSanctuary
        default: return .stoneVilla
        }
    }

    public func savedThisMonth(now: Date = Date()) -> Double {
        let currentComps = calendar.dateComponents([.year, .month], from: now)
        return store.sessionHistory
            .filter { session in
                guard session.status == .won else { return false }
                let comps = calendar.dateComponents([.year, .month], from: session.startedAt)
                return comps.year == currentComps.year && comps.month == currentComps.month
            }
            .reduce(0) { $0 + $1.savedAmountUsd }
    }

    private func appendToHistory(_ session: EveningSessionState) {
        var history = store.sessionHistory
        if let idx = history.firstIndex(where: { $0.sessionDateKey == session.sessionDateKey }) {
            history[idx] = session
        } else {
            history.append(session)
        }
        store.sessionHistory = history
    }
}
