import SharedCore
import SwiftUI

// MARK: - Trove Design System (Warm Evening Minimalism)

enum TroveColors {
    static func canvas(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? TrovePalette.darkCanvas : TrovePalette.lightCanvas
    }

    static func card(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? TrovePalette.darkElevated : TrovePalette.lightCard
    }

    static func softCard(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? TrovePalette.darkSoftCard : TrovePalette.lightSoftCard
    }

    static func hairline(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? Color.white.opacity(0.08) : Color.black.opacity(0.06)
    }

    static func textPrimary(_ scheme: ColorScheme) -> Color {
        scheme == .dark ? TrovePalette.darkPrimaryText : TrovePalette.lightPrimaryText
    }

    static func textSecondary(_ scheme: ColorScheme) -> Color {
        textPrimary(scheme).opacity(0.62)
    }

    static func textTertiary(_ scheme: ColorScheme) -> Color {
        textPrimary(scheme).opacity(0.42)
    }

    static let inkNavy = TrovePalette.inkNavy
    static let electricBlue = TrovePalette.electricBlue
    static let vividCoral = TrovePalette.vividCoral
    static let acidLime = TrovePalette.acidLime
    static let softLilac = TrovePalette.softLilac
    static let mint = TrovePalette.mint
    static let mutedText = TrovePalette.secondaryText

    static let deepForest = TrovePalette.deepForest
    static let tangerine = TrovePalette.tangerine
    static let softCoral = TrovePalette.softCoral
    static let limeSage = TrovePalette.limeSage
    static let periwinkle = TrovePalette.periwinkle
    static let honey = TrovePalette.honey

    static let sage = TrovePalette.sage
    static let sageGlow = TrovePalette.sageGlow
    static let amber = TrovePalette.amber
    static let amberGlow = TrovePalette.amberGlow
    static let warmCoral = TrovePalette.warmCoral
}

enum TroveSpacing {
    static let xs: CGFloat = 8
    static let sm: CGFloat = 12
    static let md: CGFloat = 16
    static let lg: CGFloat = 24
    static let xl: CGFloat = 32
    static let screenHorizontal: CGFloat = 20
}

enum TroveRadius {
    static let card: CGFloat = 24
    static let inner: CGFloat = 16
    static let control: CGFloat = 14
    static let squircleIcon: CGFloat = 10
}

enum TroveTypography {
    static func heroCounter(size: CGFloat = 46) -> Font {
        .system(size: size, weight: .semibold, design: .default)
    }

    static func metricValue(size: CGFloat = 22) -> Font {
        .system(size: size, weight: .semibold, design: .default)
    }

    static func displayTitle(size: CGFloat = 28) -> Font {
        .system(size: size, weight: .semibold, design: .default)
    }

    static func sectionTitle() -> Font {
        .system(size: 18, weight: .semibold, design: .default)
    }

    static func bodyText() -> Font {
        .system(size: 15, weight: .regular, design: .default)
    }

    static func bodyMedium() -> Font {
        .system(size: 15, weight: .medium, design: .default)
    }

    static func caption() -> Font {
        .system(size: 13, weight: .medium, design: .default)
    }

    static func micro() -> Font {
        .system(size: 11, weight: .semibold, design: .default)
    }
}

extension View {
    func troveNumericStyle(tracking: CGFloat = -0.3) -> some View {
        self
            .monospacedDigit()
            .tracking(tracking)
    }

    func troveBodyLineSpacing() -> some View {
        self.lineSpacing(4)
    }

    func troveHairlineStroke(
        _ scheme: ColorScheme,
        cornerRadius: CGFloat = TroveRadius.card,
        opacityMultiplier: Double = 1.0
    ) -> some View {
        self.overlay(
            RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                .strokeBorder(
                    TroveColors.hairline(scheme).opacity(opacityMultiplier),
                    lineWidth: scheme == .dark ? 0.8 : 0.6
                )
        )
    }
}
