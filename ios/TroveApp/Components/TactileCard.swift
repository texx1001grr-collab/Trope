import SwiftUI

struct TactileCard<Content: View>: View {
    @Environment(\.colorScheme) private var scheme

    var cornerRadius: CGFloat = TroveRadius.card
    var padding: CGFloat = TroveSpacing.md
    var accentGlow: Color? = nil
    var isSoftSurface: Bool = false
    @ViewBuilder let content: Content

    var body: some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background {
                ZStack(alignment: .topTrailing) {
                    RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                        .fill(isSoftSurface ? TroveColors.softCard(scheme) : TroveColors.card(scheme))

                    if let accentGlow {
                        RadialGradient(
                            colors: [accentGlow, Color.clear],
                            center: .topTrailing,
                            startRadius: 8,
                            endRadius: 220
                        )
                        .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
                    }
                }
            }
            .troveHairlineStroke(scheme, cornerRadius: cornerRadius)
    }
}
