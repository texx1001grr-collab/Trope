import Foundation

public enum TroveConstants {
    public static let appGroupID = "group.com.trove.app"
    public static let maxDeviceActivitySchedules = 20
    public static let maxUserEditableWindows = 3
    public static let minimumScheduleMinutes = 15
    public static let temporaryOverrideDurationSeconds: TimeInterval = 300 // 5 minutes
    public static let defaultEveningStartHour = 19
    public static let defaultEveningStartMinute = 30
    public static let defaultEveningEndHour = 0
    public static let defaultEveningEndMinute = 30
    public static let morningSettlementHour = 9
    public static let morningSettlementMinute = 0
    public static let supportEmail = "care@usetrove.app"
    public static let privacyPolicyURLString = "https://usetrove.app/privacy"

    public static let defaultBlockedWebDomains: [String] = [
        "doordash.com",
        "ubereats.com",
        "grubhub.com",
        "postmates.com",
        "amazon.com",
        "shein.com",
        "temu.com"
    ]

    public static let shieldActivityPrefix = "com.trove.shield.window."
    public static let overrideRelockActivityName = "com.trove.shield.override_relock"
}
