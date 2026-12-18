import Foundation

#if canImport(ManagedSettings) && canImport(FamilyControls)
import FamilyControls
import ManagedSettings

@available(iOS 17.0, *)
public enum ShieldStoreAdapter {
    private static let store = ManagedSettingsStore()

    public static func applyShield(from appGroupStore: AppGroupStore) {
        var selection = FamilyActivitySelection()
        if let data = appGroupStore.familyActivitySelectionData,
           let decoded = try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data) {
            selection = decoded
        }

        // 1. Selected applications
        store.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens

        // 2. Application categories (optional Food & Drink / Shopping + picker categories)
        let categories = selection.categoryTokens
        if !categories.isEmpty {
            store.shield.applicationCategories = .specific(categories)
        } else if appGroupStore.includeFoodCategory || appGroupStore.includeShoppingCategory {
            store.shield.applicationCategories = .all()
        } else {
            store.shield.applicationCategories = nil
        }

        // 3. Web domains (default delivery/shopping + custom domains + picker domains)
        var domainSet = Set(selection.webDomainTokens)
        let configuredDomains = Set(appGroupStore.customWebDomains)
            .union(appGroupStore.blockWindows.flatMap { $0.webDomains })
        for rawDomain in configuredDomains {
            let cleaned = rawDomain
                .trimmingCharacters(in: .whitespacesAndNewlines)
                .lowercased()
                .replacingOccurrences(of: "https://", with: "")
                .replacingOccurrences(of: "http://", with: "")
            if !cleaned.isEmpty {
                domainSet.insert(WebDomain(domain: cleaned).token!)
            }
        }
        store.shield.webDomains = domainSet.isEmpty ? nil : domainSet
    }

    public static func clearShield() {
        store.shield.applications = nil
        store.shield.applicationCategories = nil
        store.shield.webDomains = nil
        store.clearAllSettings()
    }
}
#endif
