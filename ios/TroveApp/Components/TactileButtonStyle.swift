import SwiftUI

struct TactileButtonStyle: ButtonStyle {
    var scale: CGFloat = 0.97
    var pressedOpacity: Double = 0.90

    func makeBody(configuration: Configuration) -> some View {
        TactilePressedContent(
            configuration: configuration,
            scale: scale,
            pressedOpacity: pressedOpacity
        )
    }
}

private struct TactilePressedContent: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let configuration: ButtonStyleConfiguration
    let scale: CGFloat
    let pressedOpacity: Double

    var body: some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? scale : 1.0)
            .opacity(configuration.isPressed ? pressedOpacity : 1.0)
            .animation(TroveMotion.snappy, value: configuration.isPressed)
            .sensoryFeedback(.impact(flexibility: .soft), trigger: configuration.isPressed) { _, newValue in
                newValue == true
            }
    }
}

struct TactilePrimaryPillLabel: View {
    let title: String
    var systemImage: String? = nil
    var background: Color = TroveColors.sage
    var foreground: Color = .white
    var borderSheen: Color? = nil

    var body: some View {
        HStack(spacing: TroveSpacing.xs) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: 16, weight: .semibold))
            }
            Text(title)
                .font(.system(size: 16, weight: .semibold, design: .rounded))
                .lineLimit(1)
                .minimumScaleFactor(0.85)
        }
        .foregroundStyle(foreground)
        .frame(maxWidth: .infinity)
        .frame(minHeight: 54)
        .padding(.horizontal, TroveSpacing.lg)
        .background(
            Capsule(style: .continuous)
                .fill(background)
        )
        .overlay(
            Capsule(style: .continuous)
                .strokeBorder(
                    borderSheen ?? Color.white.opacity(0.16),
                    lineWidth: 0.9
                )
        )
    }
}
