import SwiftUI

// Compatibility bridge routing legacy references to TroveColors
enum TroveTheme {
    static let sage = TroveColors.sage
    static let amber = TroveColors.amber

    static func canvasBackground(_ scheme: ColorScheme) -> Color {
        TroveColors.canvas(scheme)
    }

    static func surfaceBackground(_ scheme: ColorScheme) -> Color {
        TroveColors.card(scheme)
    }

    static func secondarySurface(_ scheme: ColorScheme) -> Color {
        TroveColors.softCard(scheme)
    }

    static func primaryText(_ scheme: ColorScheme) -> Color {
        TroveColors.textPrimary(scheme)
    }

    static func mutedText(_ scheme: ColorScheme) -> Color {
        TroveColors.textSecondary(scheme)
    }
}
