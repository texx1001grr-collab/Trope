import SwiftUI

enum BreathPhase: Equatable {
    case inhale
    case hold
    case exhale

    var title: String {
        switch self {
        case .inhale: return "Inhale slowly"
        case .hold: return "Hold softly"
        case .exhale: return "Let go"
        }
    }

    var instruction: String {
        switch self {
        case .inhale: return "4 seconds in through your nose"
        case .hold: return "4 seconds resting in stillness"
        case .exhale: return "4 seconds out through your mouth"
        }
    }

    var targetScale: CGFloat {
        switch self {
        case .inhale: return 1.06
        case .hold: return 1.06
        case .exhale: return 0.72
        }
    }
}

struct BreathingOrbView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let phase: BreathPhase
    let secondsRemaining: Int

    var body: some View {
        ZStack {
            // Outer atmospheric aura
            Circle()
                .fill(
                    RadialGradient(
                        colors: [
                            TroveColors.sage.opacity(phase == .exhale ? 0.14 : 0.28),
                            Color.clear
                        ],
                        center: .center,
                        startRadius: 20,
                        endRadius: 155
                    )
                )
                .frame(width: 280, height: 280)
                .scaleEffect(reduceMotion ? 1.0 : (phase == .exhale ? 0.88 : 1.08))
                .animation(TroveMotion.breathe, value: phase)

            // Specular ring guide
            Circle()
                .strokeBorder(
                    LinearGradient(
                        colors: [
                            TroveColors.sage.opacity(0.45),
                            TroveColors.amber.opacity(0.22)
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.2
                )
                .frame(width: 216, height: 216)

            // Core tactile breathing orb
            Circle()
                .fill(
                    RadialGradient(
                        colors: [
                            TroveColors.sage.opacity(0.55),
                            TroveColors.sage.opacity(0.22),
                            TroveColors.amber.opacity(0.10)
                        ],
                        center: .topLeading,
                        startRadius: 12,
                        endRadius: 130
                    )
                )
                .frame(width: 196, height: 196)
                .overlay(
                    Circle()
                        .strokeBorder(Color.white.opacity(0.14), lineWidth: 0.8)
                )
                .scaleEffect(reduceMotion ? 1.0 : phase.targetScale)
                .opacity(reduceMotion ? (phase == .exhale ? 0.72 : 1.0) : 1.0)
                .animation(TroveMotion.breathe, value: phase)

            VStack(spacing: 6) {
                Text(phase.title)
                    .font(.system(size: 18, weight: .semibold, design: .rounded))
                    .foregroundStyle(TrovePalette.darkPrimaryText)
                    .id(phase.title)
                    .transition(.opacity)
                    .animation(.easeInOut(duration: 0.45), value: phase)

                Text("\(secondsRemaining)s")
                    .font(.system(size: 38, weight: .bold, design: .rounded))
                    .troveNumericStyle(tracking: -1.0)
                    .foregroundStyle(TrovePalette.darkPrimaryText)
                    .contentTransition(.numericText(value: Double(secondsRemaining)))
                    .animation(TroveMotion.snappy, value: secondsRemaining)

                Text(phase.instruction)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.65))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 24)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(phase.title), \(secondsRemaining) seconds remaining")
    }
}
