import DeviceActivity
import Foundation
import ManagedSettings
import SharedCore

final class TroveShieldActionDelegate: ShieldActionDelegate {
    private let store = AppGroupStore(suiteName: TroveConstants.appGroupID)
    private lazy var engine = SessionEngine(store: store)
    private let sharedDefaults = UserDefaults(suiteName: TroveConstants.appGroupID)

    override func handle(
        action: ShieldAction,
        for application: ApplicationToken,
        completionHandler: @escaping (ShieldActionResponse) -> Void
    ) {
        processAction(action, completionHandler: completionHandler)
    }

    override func handle(
        action: ShieldAction,
        for webDomain: WebDomainToken,
        completionHandler: @escaping (ShieldActionResponse) -> Void
    ) {
        processAction(action, completionHandler: completionHandler)
    }

    override func handle(
        action: ShieldAction,
        for category: ActivityCategoryToken,
        completionHandler: @escaping (ShieldActionResponse) -> Void
    ) {
        processAction(action, completionHandler: completionHandler)
    }

    private func processAction(
        _ action: ShieldAction,
        completionHandler: @escaping (ShieldActionResponse) -> Void
    ) {
        let now = Date()
        engine.recordShieldHit(now: now)

        switch action {
        case .primaryButtonPressed:
            sharedDefaults?.removeObject(forKey: AppGroupStore.Keys.pendingOverrideOffer)
            engine.recordShieldBackedOff()
            completionHandler(.close)

        case .secondaryButtonPressed:
            // Escalating delay: 10s (first override), 30s (second), 60s (third+)
            if let readyAt = sharedDefaults?.object(forKey: AppGroupStore.Keys.pendingOverrideOffer) as? Date {
                if now >= readyAt {
                    sharedDefaults?.removeObject(forKey: AppGroupStore.Keys.pendingOverrideOffer)
                    let relockAt = engine.confirmTemporaryOverride(now: now)
                    ShieldStoreAdapter.clearShield()
                    scheduleFiveMinuteRelock(until: relockAt)
                    completionHandler(.none)
                } else {
                    completionHandler(.defer)
                }
            } else {
                let delay = engine.currentOverrideDelaySeconds()
                let readyAt = now.addingTimeInterval(TimeInterval(delay))
                sharedDefaults?.set(readyAt, forKey: AppGroupStore.Keys.pendingOverrideOffer)
                completionHandler(.defer)
            }

        @unknown default:
            completionHandler(.close)
        }
    }

    private func scheduleFiveMinuteRelock(until relockDate: Date) {
        let center = DeviceActivityCenter()
        let cal = Calendar.current
        let startComps = cal.dateComponents([.hour, .minute, .second], from: Date())
        let endComps = cal.dateComponents([.hour, .minute, .second], from: relockDate.addingTimeInterval(900))
        // Note: DeviceActivitySchedule requires >= 15 min window; intervalDidEnd fires at relock or monitor check
        let schedule = DeviceActivitySchedule(
            intervalStart: startComps,
            intervalEnd: endComps,
            repeats: false
        )
        try? center.startMonitoring(
            DeviceActivityName(TroveConstants.overrideRelockActivityName),
            during: schedule
        )
    }
}
