import Foundation
import SharedCore

final class SupabaseClientService {
    private let config: TroveConfig
    private let session: URLSession
    private var accessToken: String?

    init(config: TroveConfig = .current, session: URLSession = .shared) {
        self.config = config
        self.session = session
    }

    struct TokenExchangeResponse: Decodable {
        struct RemoteProfile: Decodable {
            let id: String
            let email: String
            let subscription_status: String
            let goal_title: String
            let goal_target_usd: Double
            let avg_order_usd: Double
            let total_saved_usd: Double
            let current_streak: Int
            let longest_streak: Int
            let streak_freezes_available: Int
        }
        let profile: RemoteProfile
        let supabaseHashedToken: String?
    }

    func exchangeDeepLinkToken(_ token: String) async throws -> UserSavingsProfile? {
        guard let baseURL = config.supabaseURL, let anonKey = config.supabaseAnonKey else {
            return nil
        }

        let url = baseURL.appendingPathComponent("functions/v1/auth-token")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(anonKey)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONEncoder().encode(["action": "exchange", "token": token])

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.userAuthenticationRequired)
        }

        let decoded = try JSONDecoder().decode(TokenExchangeResponse.self, from: data)
        if let hashed = decoded.supabaseHashedToken {
            try? await verifyMagicLinkHash(hashed)
        }

        let r = decoded.profile
        return UserSavingsProfile(
            userId: r.id,
            email: r.email,
            subscriptionStatus: SubscriptionStatus(rawValue: r.subscription_status) ?? .trial,
            goalTitle: r.goal_title,
            goalTargetUsd: r.goal_target_usd,
            avgOrderUsd: r.avg_order_usd,
            totalSavedUsd: r.total_saved_usd,
            currentStreak: r.current_streak,
            longestStreak: r.longest_streak,
            streakFreezesAvailable: r.streak_freezes_available
        )
    }

    func sendMagicLink(email: String) async throws {
        guard let baseURL = config.supabaseURL, let anonKey = config.supabaseAnonKey else { return }
        let url = baseURL.appendingPathComponent("functions/v1/auth-token")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(anonKey)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONEncoder().encode(["action": "issue_magic_link", "email": email])
        _ = try await session.data(for: request)
    }

    func syncProfile(_ profile: UserSavingsProfile) async {
        guard let baseURL = config.supabaseURL,
              let anonKey = config.supabaseAnonKey,
              let userId = profile.userId,
              let token = accessToken else { return }

        let url = baseURL.appendingPathComponent("rest/v1/user_profiles")
        var components = URLComponents(url: url, resolvingAgainstBaseURL: false)
        components?.queryItems = [URLQueryItem(name: "id", value: "eq.\(userId)")]
        guard let finalURL = components?.url else { return }

        var request = URLRequest(url: finalURL)
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")

        let payload: [String: Any] = [
            "goal_title": profile.goalTitle,
            "goal_target_usd": profile.goalTargetUsd,
            "avg_order_usd": profile.avgOrderUsd,
            "total_saved_usd": profile.totalSavedUsd,
            "current_streak": profile.currentStreak,
            "longest_streak": profile.longestStreak,
            "streak_freezes_available": profile.streakFreezesAvailable
        ]
        request.httpBody = try? JSONSerialization.data(withJSONObject: payload)
        _ = try? await session.data(for: request)
    }

    func deleteAccountAndData() async throws {
        guard let baseURL = config.supabaseURL,
              let anonKey = config.supabaseAnonKey,
              let token = accessToken else { return }

        let url = baseURL.appendingPathComponent("functions/v1/delete-account")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        let (_, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.cannotRemoveFile)
        }
        accessToken = nil
    }

    private func verifyMagicLinkHash(_ hashedToken: String) async throws {
        guard let baseURL = config.supabaseURL, let anonKey = config.supabaseAnonKey else { return }
        let url = baseURL.appendingPathComponent("auth/v1/verify")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.httpBody = try JSONEncoder().encode([
            "type": "magiclink",
            "token_hash": hashedToken
        ])
        let (data, _) = try await session.data(for: request)
        if let dict = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let jwt = dict["access_token"] as? String {
            accessToken = jwt
        }
    }
}
