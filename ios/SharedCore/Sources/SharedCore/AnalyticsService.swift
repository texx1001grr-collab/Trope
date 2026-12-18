import Foundation

public enum TroveAnalyticsEvent: String, Codable, Sendable {
    case quizStarted = "quiz_started"
    case trialPaid1Usd = "trial_paid_1usd"
    case screentimePermissionGranted = "screentime_permission_granted"
    case shieldTriggered = "shield_triggered"
    case shieldBackedOff = "shield_backed_off"
    case shieldOverrideConfirmed = "shield_override_confirmed"
    case urgeButtonTapped = "urge_button_tapped"
    case morningWinCredited = "morning_win_credited"
    case monthlyCardShared = "monthly_card_shared"
}

public protocol AnalyticsService: Sendable {
    func track(_ event: TroveAnalyticsEvent, properties: [String: String]) async
}

public extension AnalyticsService {
    func track(_ event: TroveAnalyticsEvent) async {
        await track(event, properties: [:])
    }
}

public final class SupabaseAnalyticsService: AnalyticsService, @unchecked Sendable {
    private let supabaseURL: URL?
    private let supabaseAnonKey: String?
    private let session: URLSession
    private let store: AppGroupStore

    public init(
        supabaseURL: URL?,
        supabaseAnonKey: String?,
        store: AppGroupStore,
        session: URLSession = .shared
    ) {
        self.supabaseURL = supabaseURL
        self.supabaseAnonKey = supabaseAnonKey
        self.store = store
        self.session = session
    }

    public func track(_ event: TroveAnalyticsEvent, properties: [String: String] = [:]) async {
        guard let supabaseURL, let supabaseAnonKey else { return }
        let endpoint = supabaseURL.appendingPathComponent("rest/v1/analytics_events")
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(supabaseAnonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(supabaseAnonKey)", forHTTPHeaderField: "Authorization")

        let payload: [String: Any] = [
            "user_id": store.profile.userId as Any,
            "event_name": event.rawValue,
            "properties": properties
        ]
        request.httpBody = try? JSONSerialization.data(withJSONObject: payload)
        _ = try? await session.data(for: request)
    }
}

public final class InMemoryAnalyticsService: AnalyticsService, @unchecked Sendable {
    public private(set) var recordedEvents: [(event: TroveAnalyticsEvent, properties: [String: String])] = []
    private let lock = NSLock()

    public init() {}

    public func track(_ event: TroveAnalyticsEvent, properties: [String: String] = [:]) async {
        lock.lock()
        recordedEvents.append((event, properties))
        lock.unlock()
    }
}
