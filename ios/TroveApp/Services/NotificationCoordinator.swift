import Foundation
import SharedCore
import UserNotifications

@MainActor
final class NotificationCoordinator: ObservableObject {
    @Published private(set) var notificationsAuthorized = false

    func refreshPermissionStatus() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        notificationsAuthorized = settings.authorizationStatus == .authorized
    }

    func requestAuthorization() async -> Bool {
        let granted = (try? await UNUserNotificationCenter.current().requestAuthorization(
            options: [.alert, .sound, .badge]
        )) ?? false
        notificationsAuthorized = granted
        return granted
    }

    func scheduleMorningSettlementReminder(avgOrderUsd: Double, currentStreak: Int) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["trove.morning.settlement"])

        let content = UNMutableNotificationContent()
        content.title = "Morning Check-In Ready"
        content.body = "Open Trove to claim last night's $\(Int(avgOrderUsd.rounded())) win. Streak: \(currentStreak) days."
        content.sound = .default

        var comps = DateComponents()
        comps.hour = TroveConstants.morningSettlementHour
        comps.minute = TroveConstants.morningSettlementMinute

        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: true)
        let request = UNNotificationRequest(
            identifier: "trove.morning.settlement",
            content: content,
            trigger: trigger
        )
        center.add(request)
    }

    func sendImmediateMorningWinNotification(savedUsd: Double, streak: Int) {
        let content = UNMutableNotificationContent()
        content.title = "Last night saved $\(Int(savedUsd.rounded()))"
        content.body = "Last night saved $\(Int(savedUsd.rounded())). Streak: \(streak) days"
        content.sound = .default

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 1, repeats: false)
        let request = UNNotificationRequest(
            identifier: "trove.morning.win.\(UUID().uuidString)",
            content: content,
            trigger: trigger
        )
        UNUserNotificationCenter.current().add(request)
    }

    func scheduleWeeklySavingsTransferPush(weeklySavedUsd: Double, enabled: Bool) {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["trove.weekly.transfer"])
        guard enabled else { return }

        let content = UNMutableNotificationContent()
        content.title = "Weekly Savings Milestone"
        content.body = "You saved $\(Int(weeklySavedUsd.rounded())) this week — move it to your savings account"
        content.sound = .default

        var comps = DateComponents()
        comps.weekday = 1 // Sunday
        comps.hour = 10
        comps.minute = 0

        let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: true)
        let request = UNNotificationRequest(
            identifier: "trove.weekly.transfer",
            content: content,
            trigger: trigger
        )
        center.add(request)
    }
}
