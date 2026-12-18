import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
import SharedCore

@MainActor
final class ScreenTimeCoordinator: ObservableObject {
    @Published private(set) var authorizationStatus: AuthorizationStatus = .notDetermined
    @Published var activitySelection = FamilyActivitySelection()

    private let center = DeviceActivityCenter()
    private let store: AppGroupStore

    init(store: AppGroupStore) {
        self.store = store
        self.authorizationStatus = AuthorizationCenter.shared.authorizationStatus
        if let data = store.familyActivitySelectionData,
           let decoded = try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data) {
            self.activitySelection = decoded
        }
    }

    var isAuthorized: Bool {
        authorizationStatus == .approved
    }

    func refreshAuthorizationStatus() {
        authorizationStatus = AuthorizationCenter.shared.authorizationStatus
    }

    func requestAuthorization() async throws {
        try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        refreshAuthorizationStatus()
    }

    func persistSelection(_ selection: FamilyActivitySelection) {
        self.activitySelection = selection
        if let data = try? PropertyListEncoder().encode(selection) {
            store.familyActivitySelectionData = data
        }
        if store.isShieldActive {
            ShieldStoreAdapter.applyShield(from: store)
        }
    }

    /// Re-registers active schedules on every app launch in case iOS terminated the monitor.
    /// Enforces Apple's max 20 schedules and >= 15-minute interval limits.
    func registerActiveSchedules(_ windows: [BlockWindowConfig]) {
        refreshAuthorizationStatus()
        guard authorizationStatus == .approved else { return }

        // Clear previously registered Trove shield activities while preserving override relock if active
        let existingTroveActivities = center.activities.filter {
            $0.rawValue.hasPrefix(TroveConstants.shieldActivityPrefix)
        }
        center.stopMonitoring(existingTroveActivities)

        let enabledWindows = windows
            .filter { $0.isEnabled }
            .filter {
                SessionEngine.isValidScheduleWindow(
                    startHour: $0.startHour,
                    startMinute: $0.startMinute,
                    endHour: $0.endHour,
                    endMinute: $0.endMinute
                )
            }
            .prefix(TroveConstants.maxDeviceActivitySchedules)

        for window in enabledWindows {
            let start = DateComponents(hour: window.startHour, minute: window.startMinute)
            let end = DateComponents(hour: window.endHour, minute: window.endMinute)
            let schedule = DeviceActivitySchedule(
                intervalStart: start,
                intervalEnd: end,
                repeats: true
            )
            let name = DeviceActivityName("\(TroveConstants.shieldActivityPrefix)\(window.id.uuidString)")
            try? center.startMonitoring(name, during: schedule)
        }

        // If current local time is already inside an enabled window, apply shield immediately
        if isCurrentlyInsideAnyWindow(Array(enabledWindows)) {
            let active = enabledWindows.first
            _ = SessionEngine(store: store).intervalDidStart(windowId: active?.id)
            ShieldStoreAdapter.applyShield(from: store)
        }
    }

    func isCurrentlyInsideAnyWindow(_ windows: [BlockWindowConfig], now: Date = Date()) -> Bool {
        let cal = Calendar.current
        let weekday = cal.component(.weekday, from: now)
        let hour = cal.component(.hour, from: now)
        let minute = cal.component(.minute, from: now)
        let currentTotal = hour * 60 + minute

        for w in windows where w.isEnabled && w.weekdays.contains(weekday) {
            let startTotal = w.startHour * 60 + w.startMinute
            let endTotal = w.endHour * 60 + w.endMinute
            if startTotal <= endTotal {
                if currentTotal >= startTotal && currentTotal < endTotal { return true }
            } else {
                if currentTotal >= startTotal || currentTotal < endTotal { return true }
            }
        }
        return false
    }
}
