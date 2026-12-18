import Foundation
import ManagedSettings
import ManagedSettingsUI
import SharedCore
import UIKit

final class TroveShieldConfigurationDataSource: ShieldConfigurationDataSource {
    private let store = AppGroupStore(suiteName: TroveConstants.appGroupID)

    override func configuration(shielding application: Application) -> ShieldConfiguration {
        buildConfiguration(targetName: application.localizedDisplayName ?? "this app")
    }

    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
        buildConfiguration(targetName: application.localizedDisplayName ?? category.localizedDisplayName ?? "this app")
    }

    override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
        buildConfiguration(targetName: webDomain.domain ?? "this site")
    }

    override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
        buildConfiguration(targetName: webDomain.domain ?? "this site")
    }

    private func buildConfiguration(targetName: String) -> ShieldConfiguration {
        let profile = store.profile
        let avgOrder = Int(profile.avgOrderUsd.rounded())
        let pctString = String(format: "%.1f%%", profile.singleOrderGoalImpactPercent)
        let pendingReadyAt = UserDefaults(suiteName: TroveConstants.appGroupID)?
            .object(forKey: AppGroupStore.Keys.pendingOverrideOffer) as? Date

        let subtitleText: String
        let secondaryTitle: String

        if let readyAt = pendingReadyAt {
            let remaining = Int(ceil(readyAt.timeIntervalSinceNow))
            if remaining > 0 {
                subtitleText = "Take a calm \(remaining)s breath before unlocking \(targetName). Keeping $\(avgOrder) moves \(profile.goalTitle) forward by \(pctString)."
                secondaryTitle = "Pause (\(remaining)s) — Tap again after"
            } else {
                subtitleText = "Reflection complete. Unlock \(targetName) only if it is worth \(pctString) of \(profile.goalTitle) tonight."
                secondaryTitle = "Confirm 5-min unlock"
            }
        } else {
            subtitleText = "Does \(targetName) bring \(profile.goalTitle) ($\(Int(profile.goalTargetUsd.rounded()))) closer, or pause it by $\(avgOrder) (\(pctString))?"
            let delay = SessionEngine.overrideDelaySeconds(forOverrideCount: store.currentSession?.overrideCount ?? 0)
            secondaryTitle = "Unlock for 5 mins (\(delay)s pause)"
        }

        // Pine-Night palette (#0D110F / #6D9D81 / #D8A964 / #F6F3EC)
        return ShieldConfiguration(
            backgroundBlurStyle: .systemUltraThinMaterialDark,
            backgroundColor: UIColor(red: 0x0D / 255.0, green: 0x11 / 255.0, blue: 0x0F / 255.0, alpha: 0.96),
            icon: UIImage(systemName: "leaf.fill")?.withTintColor(
                UIColor(red: 0x6D / 255.0, green: 0x9D / 255.0, blue: 0x81 / 255.0, alpha: 1.0),
                renderingMode: .alwaysOriginal
            ),
            title: ShieldConfiguration.Label(
                text: "Calm Evening Check-In",
                color: UIColor(red: 0xF6 / 255.0, green: 0xF3 / 255.0, blue: 0xEC / 255.0, alpha: 1.0)
            ),
            subtitle: ShieldConfiguration.Label(
                text: subtitleText,
                color: UIColor(red: 0xD8 / 255.0, green: 0xA9 / 255.0, blue: 0x64 / 255.0, alpha: 0.92)
            ),
            primaryButtonLabel: ShieldConfiguration.Label(
                text: "Keep $\(avgOrder) in My Jar",
                color: UIColor(red: 0x0D / 255.0, green: 0x11 / 255.0, blue: 0x0F / 255.0, alpha: 1.0)
            ),
            primaryButtonBackgroundColor: UIColor(red: 0x6D / 255.0, green: 0x9D / 255.0, blue: 0x81 / 255.0, alpha: 1.0),
            secondaryButtonLabel: ShieldConfiguration.Label(
                text: secondaryTitle,
                color: UIColor(red: 0xF6 / 255.0, green: 0xF3 / 255.0, blue: 0xEC / 255.0, alpha: 0.68)
            )
        )
    }
}
