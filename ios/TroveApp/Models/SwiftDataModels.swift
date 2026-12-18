import Foundation
import SharedCore
import SwiftData

@Model
final class PersistedEveningSession {
    @Attribute(.unique) var id: UUID
    var windowId: UUID?
    var sessionDateKey: String
    var statusRaw: String
    var shieldHits: Int
    var overrideCount: Int
    var savedAmountUsd: Double
    var lastHitHour: Int?
    var hitHours: [Int]
    var startedAt: Date
    var settledAt: Date?

    init(from state: EveningSessionState) {
        self.id = state.id
        self.windowId = state.windowId
        self.sessionDateKey = state.sessionDateKey
        self.statusRaw = state.status.rawValue
        self.shieldHits = state.shieldHits
        self.overrideCount = state.overrideCount
        self.savedAmountUsd = state.savedAmountUsd
        self.lastHitHour = state.lastHitHour
        self.hitHours = state.hitHours
        self.startedAt = state.startedAt
        self.settledAt = state.settledAt
    }

    var asState: EveningSessionState {
        EveningSessionState(
            id: id,
            windowId: windowId,
            sessionDateKey: sessionDateKey,
            status: SessionStatus(rawValue: statusRaw) ?? .won,
            shieldHits: shieldHits,
            overrideCount: overrideCount,
            hadOverride: statusRaw == SessionStatus.overridden.rawValue || statusRaw == SessionStatus.frozen.rawValue,
            savedAmountUsd: savedAmountUsd,
            lastHitHour: lastHitHour,
            hitHours: hitHours,
            startedAt: startedAt,
            settledAt: settledAt
        )
    }
}

@Model
final class PersistedBlockWindow {
    @Attribute(.unique) var id: UUID
    var name: String
    var startHour: Int
    var startMinute: Int
    var endHour: Int
    var endMinute: Int
    var weekdays: [Int]
    var isEnabled: Bool
    var cooldownMinutes: Int
    var webDomains: [String]

    init(from config: BlockWindowConfig) {
        self.id = config.id
        self.name = config.name
        self.startHour = config.startHour
        self.startMinute = config.startMinute
        self.endHour = config.endHour
        self.endMinute = config.endMinute
        self.weekdays = config.weekdays
        self.isEnabled = config.isEnabled
        self.cooldownMinutes = config.cooldownOption.rawValue
        self.webDomains = config.webDomains
    }
}
