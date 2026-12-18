import SwiftUI

enum TroveTab: Int, CaseIterable, Identifiable {
    case home = 0
    case activity = 1
    case goals = 2
    case profile = 3

    var id: Int { rawValue }

    var title: String {
        switch self {
        case .home: return "Home"
        case .activity: return "Activity"
        case .goals: return "Goals"
        case .profile: return "Profile"
        }
    }

    var activeSymbol: String {
        switch self {
        case .home: return "house.fill"
        case .activity: return "chart.bar.fill"
        case .goals: return "target"
        case .profile: return "person.crop.circle.fill"
        }
    }

    var inactiveSymbol: String {
        switch self {
        case .home: return "house"
        case .activity: return "chart.bar"
        case .goals: return "target"
        case .profile: return "person.crop.circle"
        }
    }
}

struct FloatingTabBar: View {
    @Environment(\.colorScheme) private var scheme
    @Binding var selectedTab: TroveTab
    @Namespace private var tabNamespace

    var body: some View {
        HStack(spacing: 4) {
            ForEach(TroveTab.allCases) { tab in
                let isSelected = selectedTab == tab
                Button {
                    guard selectedTab != tab else { return }
                    withAnimation(TroveMotion.snappy) {
                        selectedTab = tab
                    }
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: isSelected ? tab.activeSymbol : tab.inactiveSymbol)
                            .font(.system(size: 18, weight: isSelected ? .semibold : .regular))
                            .symbolEffect(.bounce, value: isSelected)
                        Text(tab.title)
                            .font(.system(size: 10, weight: isSelected ? .semibold : .medium))
                            .lineLimit(1)
                    }
                    .foregroundStyle(
                        isSelected
                            ? TroveColors.textPrimary(scheme)
                            : TroveColors.textSecondary(scheme)
                    )
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: 48)
                    .padding(.vertical, 6)
                    .background {
                        if isSelected {
                            Capsule(style: .continuous)
                                .fill(TroveColors.sage.opacity(scheme == .dark ? 0.22 : 0.16))
                                .overlay(
                                    Capsule(style: .continuous)
                                        .strokeBorder(TroveColors.sage.opacity(0.35), lineWidth: 0.7)
                                )
                                .matchedGeometryEffect(id: "ACTIVE_TAB_PILL", in: tabNamespace)
                        }
                    }
                }
                .buttonStyle(TactileButtonStyle(scale: 0.96, pressedOpacity: 0.85))
                .accessibilityLabel(tab.title)
                .accessibilityAddTraits(isSelected ? .isSelected : [])
            }
        }
        .padding(6)
        .background(.ultraThinMaterial, in: Capsule(style: .continuous))
        .overlay(
            Capsule(style: .continuous)
                .strokeBorder(TroveColors.hairline(scheme), lineWidth: 0.8)
        )
        .shadow(
            color: Color.black.opacity(scheme == .dark ? 0.35 : 0.08),
            radius: 18,
            y: 8
        )
        .padding(.horizontal, TroveSpacing.screenHorizontal)
    }
}
