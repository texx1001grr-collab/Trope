import DeviceActivity
import Foundation
import ManagedSettings
import SharedCore

final class TroveDeviceActivityMonitor: DeviceActivityMonitor {
    private let store = AppGroupStore(suiteName: TroveConstants.appGroupID)
    private lazy var engine = SessionEngine(store: store)

    override func intervalDidStart(for activity: DeviceActivityName) {
        super.intervalDidStart(for: activity)

        if activity.rawValue == TroveConstants.overrideRelockActivityName {
            engine.reapplyShieldAfterTemporaryOverride()
            ShieldStoreAdapter.applyShield(from: store)
            return
        }

        let uuidString = activity.rawValue.replacingOccurrences(of: TroveConstants.shieldActivityPrefix, with: "")
        let windowId = UUID(uuidString: uuidString)
        engine.intervalDidStart(windowId: windowId)
        ShieldStoreAdapter.applyShield(from: store)
    }

    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)

        if activity.rawValue == TroveConstants.overrideRelockActivityName {
            // 5-minute unlock period ended -> re-arm if evening session is still active
            if let session = store.currentSession, session.status == .active {
                engine.reapplyShieldAfterTemporaryOverride(now: Date().addingTimeInterval(1))
                ShieldStoreAdapter.applyShield(from: store)
            }
            return
        }

        engine.intervalDidEnd()
        ShieldStoreAdapter.clearShield()
    }
}
