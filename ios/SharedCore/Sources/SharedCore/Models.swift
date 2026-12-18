import Foundation

public enum SubscriptionStatus: String, Codable, Sendable {
    case trial
    case active
    case canceled
    case expired
}

public enum SessionStatus: String, Codable, Sendable {
    case active
    case won
    case overridden
    case frozen
}

public enum CooldownOption: Int, Codable, CaseIterable, Identifiable, Sendable {
    case fifteenMinutes = 15
    case oneHour = 60
    case sixHours = 360
    case twentyFourHours = 1440

    public var id: Int { rawValue }

    public var label: String {
        switch self {
        case .fifteenMinutes: return "15m"
        case .oneHour: return "1h"
        case .sixHours: return "6h"
        case .twentyFourHours: return "24h"
        }
    }

    public var seconds: TimeInterval {
        TimeInterval(rawValue * 60)
    }
}

public struct BlockWindowConfig: Codable, Identifiable, Equatable, Sendable {
    public var id: UUID
    public var name: String
    public var startHour: Int
    public var startMinute: Int
    public var endHour: Int
    public var endMinute: Int
    public var weekdays: [Int] // 1 = Sun ... 7 = Sat
    public var isEnabled: Bool
    public var cooldownOption: CooldownOption
    public var webDomains: [String]

    public init(
        id: UUID = UUID(),
        name: String = "Evening Shield",
        startHour: Int = TroveConstants.defaultEveningStartHour,
        startMinute: Int = TroveConstants.defaultEveningStartMinute,
        endHour: Int = TroveConstants.defaultEveningEndHour,
        endMinute: Int = TroveConstants.defaultEveningEndMinute,
        weekdays: [Int] = [1, 2, 3, 4, 5, 6, 7],
        isEnabled: Bool = true,
        cooldownOption: CooldownOption = .oneHour,
        webDomains: [String] = TroveConstants.defaultBlockedWebDomains
    ) {
        self.id = id
        self.name = name
        self.startHour = startHour
        self.startMinute = startMinute
        self.endHour = endHour
        self.endMinute = endMinute
        self.weekdays = weekdays
        self.isEnabled = isEnabled
        self.cooldownOption = cooldownOption
        self.webDomains = webDomains
    }

    public var formattedRange: String {
        String(format: "%02d:%02d–%02d:%02d", startHour, startMinute, endHour, endMinute)
    }

    public var startFormatted: String {
        String(format: "%02d:%02d", startHour, startMinute)
    }

    public var endFormatted: String {
        String(format: "%02d:%02d", endHour, endMinute)
    }
}

public struct EveningSessionState: Codable, Identifiable, Equatable, Sendable {
    public var id: UUID
    public var windowId: UUID?
    public var sessionDateKey: String // yyyy-MM-dd
    public var status: SessionStatus
    public var shieldHits: Int
    public var overrideCount: Int
    public var hadOverride: Bool
    public var savedAmountUsd: Double
    public var lastHitHour: Int?
    public var hitHours: [Int]
    public var temporaryUnlockUntil: Date?
    public var startedAt: Date
    public var settledAt: Date?

    public init(
        id: UUID = UUID(),
        windowId: UUID? = nil,
        sessionDateKey: String,
        status: SessionStatus = .active,
        shieldHits: Int = 0,
        overrideCount: Int = 0,
        hadOverride: Bool = false,
        savedAmountUsd: Double = 0,
        lastHitHour: Int? = nil,
        hitHours: [Int] = [],
        temporaryUnlockUntil: Date? = nil,
        startedAt: Date = Date(),
        settledAt: Date? = nil
    ) {
        self.id = id
        self.windowId = windowId
        self.sessionDateKey = sessionDateKey
        self.status = status
        self.shieldHits = shieldHits
        self.overrideCount = overrideCount
        self.hadOverride = hadOverride
        self.savedAmountUsd = savedAmountUsd
        self.lastHitHour = lastHitHour
        self.hitHours = hitHours
        self.temporaryUnlockUntil = temporaryUnlockUntil
        self.startedAt = startedAt
        self.settledAt = settledAt
    }
}

public struct SavingsGoal: Codable, Identifiable, Equatable, Sendable {
    public var id: UUID
    public var title: String
    public var targetUsd: Double
    public var savedUsd: Double
    public var iconName: String

    public init(
        id: UUID = UUID(),
        title: String = "Japan Trip",
        targetUsd: Double = 2000,
        savedUsd: Double = 0,
        iconName: String = "airplane"
    ) {
        self.id = id
        self.title = title
        self.targetUsd = max(50, targetUsd)
        self.savedUsd = max(0, savedUsd)
        self.iconName = iconName
    }

    public var progressFraction: Double {
        guard targetUsd > 0 else { return 0 }
        return min(1.0, max(0.0, savedUsd / targetUsd))
    }

    public var progressPercent: Int {
        Int((progressFraction * 100.0).rounded())
    }
}

public struct UserSavingsProfile: Codable, Equatable, Sendable {
    public var userId: String?
    public var email: String
    public var subscriptionStatus: SubscriptionStatus
    public var goalTitle: String
    public var goalTargetUsd: Double
    public var avgOrderUsd: Double
    public var totalSavedUsd: Double
    public var currentStreak: Int
    public var longestStreak: Int
    public var streakFreezesAvailable: Int
    public var weeklySavingsPushEnabled: Bool
    public var morningWinPushEnabled: Bool
    public var goals: [SavingsGoal]
    public var activeGoalId: UUID

    public init(
        userId: String? = nil,
        email: String = "",
        subscriptionStatus: SubscriptionStatus = .trial,
        goalTitle: String = "Japan Trip",
        goalTargetUsd: Double = 2000,
        avgOrderUsd: Double = 38,
        totalSavedUsd: Double = 0,
        currentStreak: Int = 0,
        longestStreak: Int = 0,
        streakFreezesAvailable: Int = 1,
        weeklySavingsPushEnabled: Bool = true,
        morningWinPushEnabled: Bool = true,
        goals: [SavingsGoal]? = nil,
        activeGoalId: UUID? = nil
    ) {
        let initialGoal = SavingsGoal(
            title: goalTitle,
            targetUsd: goalTargetUsd,
            savedUsd: totalSavedUsd,
            iconName: "airplane"
        )
        let resolvedGoals = (goals?.isEmpty == false) ? goals! : [initialGoal]
        let resolvedActiveId = activeGoalId ?? resolvedGoals[0].id

        self.userId = userId
        self.email = email
        self.subscriptionStatus = subscriptionStatus
        self.goalTitle = goalTitle
        self.goalTargetUsd = goalTargetUsd
        self.avgOrderUsd = avgOrderUsd
        self.totalSavedUsd = totalSavedUsd
        self.currentStreak = currentStreak
        self.longestStreak = longestStreak
        self.streakFreezesAvailable = streakFreezesAvailable
        self.weeklySavingsPushEnabled = weeklySavingsPushEnabled
        self.morningWinPushEnabled = morningWinPushEnabled
        self.goals = resolvedGoals
        self.activeGoalId = resolvedActiveId
    }

    public var activeGoal: SavingsGoal {
        goals.first(where: { $0.id == activeGoalId }) ?? goals.first ?? SavingsGoal(
            title: goalTitle,
            targetUsd: goalTargetUsd,
            savedUsd: totalSavedUsd
        )
    }

    public var goalProgressFraction: Double {
        guard goalTargetUsd > 0 else { return 0 }
        return min(1.0, max(0.0, totalSavedUsd / goalTargetUsd))
    }

    public var goalProgressPercent: Int {
        Int((goalProgressFraction * 100.0).rounded())
    }

    public var singleOrderGoalImpactPercent: Double {
        guard goalTargetUsd > 0 else { return 0 }
        return (avgOrderUsd / goalTargetUsd) * 100.0
    }
}

public enum KeeperShelterStage: Int, Codable, CaseIterable, Sendable {
    case lanternCamp = 0
    case canvasPavilion = 1
    case timberCabin = 2
    case cedarSanctuary = 3
    case stoneVilla = 4

    public var title: String {
        switch self {
        case .lanternCamp: return "Lantern Camp"
        case .canvasPavilion: return "Canvas Pavilion"
        case .timberCabin: return "Timber Cabin"
        case .cedarSanctuary: return "Cedar Sanctuary"
        case .stoneVilla: return "Stone Villa"
        }
    }

    public var nextThresholdUsd: Double? {
        switch self {
        case .lanternCamp: return 100
        case .canvasPavilion: return 300
        case .timberCabin: return 750
        case .cedarSanctuary: return 1500
        case .stoneVilla: return nil
        }
    }
}

public enum SettlementOutcome: Equatable, Sendable {
    case nonePending
    case won(savedUsd: Double, newStreak: Int)
    case overriddenFreezeAvailable(freezesAvailable: Int, priorStreak: Int)
    case overriddenStreakReset
}
