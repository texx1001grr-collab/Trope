import XCTest
@testable import SharedCore

final class InMemoryKeyValueStorage: KeyValueStoring, @unchecked Sendable {
    private var map: [String: Any] = [:]
    private let lock = NSLock()

    func data(forKey defaultName: String) -> Data? {
        lock.lock()
        defer { lock.unlock() }
        return map[defaultName] as? Data
    }

    func set(_ value: Any?, forKey defaultName: String) {
        lock.lock()
        defer { lock.unlock() }
        map[defaultName] = value
    }

    func removeObject(forKey defaultName: String) {
        lock.lock()
        defer { lock.unlock() }
        map.removeValue(forKey: defaultName)
    }
}

final class SessionEngineTests: XCTestCase {
    private var store: AppGroupStore!
    private var analytics: InMemoryAnalyticsService!
    private var engine: SessionEngine!

    override func setUp() {
        super.setUp()
        store = AppGroupStore(storage: InMemoryKeyValueStorage())
        analytics = InMemoryAnalyticsService()
        engine = SessionEngine(store: store, analytics: analytics)
        store.profile = UserSavingsProfile(
            email: "alex@usetrove.app",
            goalTitle: "Japan Trip",
            goalTargetUsd: 2000,
            avgOrderUsd: 40,
            totalSavedUsd: 0,
            currentStreak: 2,
            longestStreak: 2,
            streakFreezesAvailable: 1
        )
    }

    func testEscalatingOverrideDelays() {
        XCTAssertEqual(SessionEngine.overrideDelaySeconds(forOverrideCount: 0), 10)
        XCTAssertEqual(SessionEngine.overrideDelaySeconds(forOverrideCount: 1), 30)
        XCTAssertEqual(SessionEngine.overrideDelaySeconds(forOverrideCount: 2), 60)
        XCTAssertEqual(SessionEngine.overrideDelaySeconds(forOverrideCount: 5), 60)
    }

    func testWinByInterceptMorningSettlement() {
        let night = Date(timeIntervalSince1970: 1_797_540_000)
        let session = engine.intervalDidStart(windowId: UUID(), now: night)
        XCTAssertTrue(store.isShieldActive)
        XCTAssertFalse(session.hadOverride)

        let hitSession = engine.recordShieldHit(now: night.addingTimeInterval(600))
        XCTAssertEqual(hitSession.shieldHits, 1)
        XCTAssertNotNil(hitSession.lastHitHour)

        engine.intervalDidEnd()
        XCTAssertFalse(store.isShieldActive)

        let outcome = engine.settleMorning(now: night.addingTimeInterval(43_200))
        XCTAssertEqual(outcome, .won(savedUsd: 40, newStreak: 3))
        XCTAssertEqual(store.profile.totalSavedUsd, 40)
        XCTAssertEqual(store.profile.currentStreak, 3)
        XCTAssertEqual(store.profile.longestStreak, 3)
        XCTAssertEqual(store.sessionHistory.last?.status, .won)
    }

    func testOverrideCreditsZeroAndOffersStreakFreeze() {
        let night = Date(timeIntervalSince1970: 1_797_540_000)
        engine.intervalDidStart(windowId: UUID(), now: night)
        XCTAssertEqual(engine.currentOverrideDelaySeconds(), 10)

        let relockAt = engine.confirmTemporaryOverride(now: night)
        XCTAssertFalse(store.isShieldActive)
        XCTAssertEqual(relockAt.timeIntervalSince(night), 300, accuracy: 0.1)
        XCTAssertEqual(engine.currentOverrideDelaySeconds(), 30)

        // Simulate 5-minute relock
        engine.reapplyShieldAfterTemporaryOverride(now: relockAt.addingTimeInterval(1))
        XCTAssertTrue(store.isShieldActive)

        engine.intervalDidEnd()
        let outcome = engine.settleMorning(now: night.addingTimeInterval(40_000))
        XCTAssertEqual(outcome, .overriddenFreezeAvailable(freezesAvailable: 1, priorStreak: 2))
        XCTAssertEqual(store.profile.totalSavedUsd, 0)

        // Spend freeze to preserve streak
        let applied = engine.applyStreakFreeze()
        XCTAssertTrue(applied)
        XCTAssertEqual(store.profile.streakFreezesAvailable, 0)
        XCTAssertEqual(store.profile.currentStreak, 2)
        XCTAssertEqual(store.sessionHistory.last?.status, .frozen)
    }

    func testTurnOffCooldownBlocksEarlyModification() {
        let now = Date(timeIntervalSince1970: 1_797_540_000)
        engine.intervalDidStart(windowId: UUID(), now: now)
        XCTAssertFalse(engine.canModifyActiveProtection(now: now))

        let unlockAt = engine.requestTurnOffCooldown(duration: .oneHour, now: now)
        XCTAssertFalse(engine.canModifyActiveProtection(now: now.addingTimeInterval(1800)))
        XCTAssertTrue(engine.canModifyActiveProtection(now: unlockAt))
    }

    func testScheduleMinimumFifteenMinutesAndShelterProgression() {
        XCTAssertFalse(SessionEngine.isValidScheduleWindow(startHour: 19, startMinute: 30, endHour: 19, endMinute: 40))
        XCTAssertTrue(SessionEngine.isValidScheduleWindow(startHour: 19, startMinute: 30, endHour: 0, endMinute: 30))
        XCTAssertEqual(SessionEngine.shelterStage(forTotalSaved: 0), .lanternCamp)
        XCTAssertEqual(SessionEngine.shelterStage(forTotalSaved: 120), .canvasPavilion)
        XCTAssertEqual(SessionEngine.shelterStage(forTotalSaved: 450), .timberCabin)
        XCTAssertEqual(SessionEngine.shelterStage(forTotalSaved: 900), .cedarSanctuary)
        XCTAssertEqual(SessionEngine.shelterStage(forTotalSaved: 2000), .stoneVilla)
    }
}
