import Foundation

public protocol KeyValueStoring: Sendable {
    func data(forKey defaultName: String) -> Data?
    func set(_ value: Any?, forKey defaultName: String)
    func removeObject(forKey defaultName: String)
}

extension UserDefaults: KeyValueStoring {}

public final class AppGroupStore: @unchecked Sendable {
    public enum Keys {
        public static let profile = "trove.user_savings_profile"
        public static let currentSession = "trove.current_evening_session"
        public static let sessionHistory = "trove.evening_session_history"
        public static let blockWindows = "trove.block_windows"
        public static let cooldownUnlockAt = "trove.cooldown_unlock_at"
        public static let shieldCurrentlyActive = "trove.shield_currently_active"
        public static let familyActivitySelectionData = "trove.family_activity_selection_data"
        public static let includeFoodCategory = "trove.include_food_category"
        public static let includeShoppingCategory = "trove.include_shopping_category"
        public static let customWebDomains = "trove.custom_web_domains"
        public static let pendingOverrideOffer = "trove.pending_override_offer"
        public static let onboardingCompleted = "trove.onboarding_completed"
        public static let activeWindowId = "trove.active_window_id"
    }

    private let storage: KeyValueStoring
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    public init(suiteName: String = TroveConstants.appGroupID) {
        self.storage = UserDefaults(suiteName: suiteName) ?? UserDefaults.standard
    }

    public init(storage: KeyValueStoring) {
        self.storage = storage
    }

    public var profile: UserSavingsProfile {
        get { decode(UserSavingsProfile.self, forKey: Keys.profile) ?? UserSavingsProfile() }
        set { encode(newValue, forKey: Keys.profile) }
    }

    public var currentSession: EveningSessionState? {
        get { decode(EveningSessionState.self, forKey: Keys.currentSession) }
        set {
            if let newValue {
                encode(newValue, forKey: Keys.currentSession)
            } else {
                storage.removeObject(forKey: Keys.currentSession)
            }
        }
    }

    public var sessionHistory: [EveningSessionState] {
        get { decode([EveningSessionState].self, forKey: Keys.sessionHistory) ?? [] }
        set { encode(newValue, forKey: Keys.sessionHistory) }
    }

    public var blockWindows: [BlockWindowConfig] {
        get {
            let stored = decode([BlockWindowConfig].self, forKey: Keys.blockWindows)
            if let stored, !stored.isEmpty {
                return stored
            }
            return [BlockWindowConfig()]
        }
        set { encode(Array(newValue.prefix(TroveConstants.maxUserEditableWindows)), forKey: Keys.blockWindows) }
    }

    public var cooldownUnlockAt: Date? {
        get { decode(Date.self, forKey: Keys.cooldownUnlockAt) }
        set {
            if let newValue {
                encode(newValue, forKey: Keys.cooldownUnlockAt)
            } else {
                storage.removeObject(forKey: Keys.cooldownUnlockAt)
            }
        }
    }

    public var isShieldActive: Bool {
        get { decode(Bool.self, forKey: Keys.shieldCurrentlyActive) ?? false }
        set { encode(newValue, forKey: Keys.shieldCurrentlyActive) }
    }

    public var familyActivitySelectionData: Data? {
        get { storage.data(forKey: Keys.familyActivitySelectionData) }
        set {
            if let newValue {
                storage.set(newValue, forKey: Keys.familyActivitySelectionData)
            } else {
                storage.removeObject(forKey: Keys.familyActivitySelectionData)
            }
        }
    }

    public var includeFoodCategory: Bool {
        get { decode(Bool.self, forKey: Keys.includeFoodCategory) ?? false }
        set { encode(newValue, forKey: Keys.includeFoodCategory) }
    }

    public var includeShoppingCategory: Bool {
        get { decode(Bool.self, forKey: Keys.includeShoppingCategory) ?? false }
        set { encode(newValue, forKey: Keys.includeShoppingCategory) }
    }

    public var customWebDomains: [String] {
        get { decode([String].self, forKey: Keys.customWebDomains) ?? TroveConstants.defaultBlockedWebDomains }
        set { encode(newValue, forKey: Keys.customWebDomains) }
    }

    public var onboardingCompleted: Bool {
        get { decode(Bool.self, forKey: Keys.onboardingCompleted) ?? false }
        set { encode(newValue, forKey: Keys.onboardingCompleted) }
    }

    public func clearAllLocalState() {
        let allKeys = [
            Keys.profile,
            Keys.currentSession,
            Keys.sessionHistory,
            Keys.blockWindows,
            Keys.cooldownUnlockAt,
            Keys.shieldCurrentlyActive,
            Keys.familyActivitySelectionData,
            Keys.includeFoodCategory,
            Keys.includeShoppingCategory,
            Keys.customWebDomains,
            Keys.pendingOverrideOffer,
            Keys.onboardingCompleted,
            Keys.activeWindowId
        ]
        allKeys.forEach { storage.removeObject(forKey: $0) }
    }

    private func encode<T: Encodable>(_ value: T, forKey key: String) {
        if let data = try? encoder.encode(value) {
            storage.set(data, forKey: key)
        }
    }

    private func decode<T: Decodable>(_ type: T.Type, forKey key: String) -> T? {
        guard let data = storage.data(forKey: key) else { return nil }
        return try? decoder.decode(type, from: data)
    }
}
