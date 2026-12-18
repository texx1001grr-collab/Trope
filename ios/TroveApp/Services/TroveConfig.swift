import Foundation

struct TroveConfig {
    let supabaseURL: URL?
    let supabaseAnonKey: String?
    let privacyPolicyURL: URL

    static let current: TroveConfig = {
        guard let url = Bundle.main.url(forResource: "Config", withExtension: "plist"),
              let data = try? Data(contentsOf: url),
              let dict = try? PropertyListSerialization.propertyList(from: data, format: nil) as? [String: String]
        else {
            return TroveConfig(
                supabaseURL: nil,
                supabaseAnonKey: nil,
                privacyPolicyURL: URL(string: "https://usetrove.app/privacy")!
            )
        }
        return TroveConfig(
            supabaseURL: dict["SUPABASE_URL"].flatMap { URL(string: $0) },
            supabaseAnonKey: dict["SUPABASE_ANON_KEY"],
            privacyPolicyURL: URL(string: dict["PRIVACY_POLICY_URL"] ?? "https://usetrove.app/privacy")!
        )
    }()
}
