import SwiftUI
import UIKit

// MARK: - Trove Motion, Physics & Haptics

enum TroveMotion {
    /// Taps, toggles, tab switches, and segmented controls
    static let snappy = Animation.spring(response: 0.32, dampingFraction: 0.82)

    /// Cards, sheets, progress bars, and hero transitions
    static let calm = Animation.spring(response: 0.55, dampingFraction: 0.88)

    /// Smooth sine breathing curve for the craving orb
    static let breathe = Animation.easeInOut(duration: 4.0)

    /// Asymmetric onboarding step slide transition
    static let stepSlide = AnyTransition.asymmetric(
        insertion: .move(edge: .trailing).combined(with: .opacity),
        removal: .opacity
    )

    /// Reduced-motion safe opacity transition
    static let gentleFade = AnyTransition.opacity
}

enum TroveHaptics {
    @MainActor
    static func softImpact() {
        let generator = UIImpactFeedbackGenerator(style: .soft)
        generator.prepare()
        generator.impactOccurred()
    }

    @MainActor
    static func lightTap() {
        let generator = UIImpactFeedbackGenerator(style: .light)
        generator.prepare()
        generator.impactOccurred()
    }

    @MainActor
    static func selectionTick() {
        let generator = UISelectionFeedbackGenerator()
        generator.prepare()
        generator.selectionChanged()
    }

    @MainActor
    static func success() {
        let generator = UINotificationFeedbackGenerator()
        generator.prepare()
        generator.notificationOccurred(.success)
    }

    @MainActor
    static func warning() {
        let generator = UINotificationFeedbackGenerator()
        generator.prepare()
        generator.notificationOccurred(.warning)
    }
}

struct StaggeredEntranceModifier: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let index: Int
    @State private var appeared = false

    func body(content: Content) -> some View {
        content
            .opacity(appeared ? 1 : 0)
            .offset(y: (appeared || reduceMotion) ? 0 : 12)
            .onAppear {
                let delay = reduceMotion ? 0 : Double(min(index, 12)) * 0.04
                withAnimation(TroveMotion.calm.delay(delay)) {
                    appeared = true
                }
            }
    }
}

extension View {
    func staggeredEntrance(index: Int) -> some View {
        modifier(StaggeredEntranceModifier(index: index))
    }
}
