import SharedCore
import SwiftData
import SwiftUI

@main
struct TroveApp: App {
    @StateObject private var viewModel = TroveAppViewModel()

    var body: some Scene {
        WindowGroup {
            RootContainerView(viewModel: viewModel)
                .onOpenURL { url in
                    viewModel.handleDeepLink(url)
                }
        }
        .modelContainer(for: [PersistedEveningSession.self, PersistedBlockWindow.self])
    }
}

private struct RootContainerView: View {
    @Environment(\.modelContext) private var modelContext
    @Environment(\.scenePhase) private var scenePhase
    @ObservedObject var viewModel: TroveAppViewModel

    @State private var selectedTab: TroveTab = .home
    @State private var isTabBarHidden: Bool = false

    var body: some View {
        Group {
            if viewModel.onboardingCompleted {
                ZStack(alignment: .bottom) {
                    Group {
                        switch selectedTab {
                        case .home:
                            SanctuaryView(
                                viewModel: viewModel,
                                isTabBarHidden: $isTabBarHidden,
                                onNavigateToActivity: {
                                    withAnimation(TroveMotion.snappy) {
                                        selectedTab = .activity
                                    }
                                }
                            )
                        case .activity:
                            InsightsView(viewModel: viewModel)
                        case .goals:
                            GoalsView(viewModel: viewModel)
                        case .profile:
                            SettingsView(viewModel: viewModel)
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                    if !isTabBarHidden {
                        FloatingTabBar(selectedTab: $selectedTab)
                            .padding(.bottom, TroveSpacing.xs)
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                }
                .tint(TroveColors.sage)
            } else {
                OnboardingFlowView(viewModel: viewModel)
            }
        }
        .onAppear {
            viewModel.onAppLaunch(modelContext: modelContext)
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active {
                viewModel.onAppLaunch(modelContext: modelContext)
            }
        }
    }
}
