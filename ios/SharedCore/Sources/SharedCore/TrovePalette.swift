import Foundation

#if canImport(SwiftUI)
import SwiftUI

public enum TrovePalette {
    // Dark Surfaces — Ink Navy (#191C2B)
    public static let darkCanvas = Color(red: 0x19 / 255.0, green: 0x1C / 255.0, blue: 0x2B / 255.0) // #191C2B
    public static let darkElevated = Color(red: 0x23 / 255.0, green: 0x27 / 255.0, blue: 0x3C / 255.0)
    public static let darkSoftCard = Color(red: 0x2D / 255.0, green: 0x32 / 255.0, blue: 0x4C / 255.0)

    // Light Surfaces — Warm White & Pure White
    public static let lightCanvas = Color(red: 0xF7 / 255.0, green: 0xF6 / 255.0, blue: 0xF2 / 255.0) // #F7F6F2
    public static let lightCard = Color.white // #FFFFFF
    public static let lightSoftCard = Color(red: 0xEF / 255.0, green: 0xED / 255.0, blue: 0xE6 / 255.0)

    // Expressive Consumer Palette
    public static let inkNavy = darkCanvas // #191C2B
    public static let electricBlue = Color(red: 0x59 / 255.0, green: 0x6C / 255.0, blue: 0xFF / 255.0) // #596CFF
    public static let vividCoral = Color(red: 0xFF / 255.0, green: 0x70 / 255.0, blue: 0x5F / 255.0) // #FF705F
    public static let acidLime = Color(red: 0xD8 / 255.0, green: 0xF3 / 255.0, blue: 0x6A / 255.0) // #D8F36A
    public static let softLilac = Color(red: 0xB9 / 255.0, green: 0xA7 / 255.0, blue: 0xFF / 255.0) // #B9A7FF
    public static let mint = Color(red: 0x7B / 255.0, green: 0xD8 / 255.0, blue: 0xB5 / 255.0) // #7BD8B5
    public static let secondaryText = Color(red: 0x77 / 255.0, green: 0x79 / 255.0, blue: 0x86 / 255.0) // #777986

    // Semantic Compatibility Aliases for Existing iOS Views
    public static let deepForest = inkNavy
    public static let tangerine = vividCoral
    public static let softCoral = vividCoral
    public static let limeSage = acidLime
    public static let periwinkle = softLilac
    public static let honey = acidLime
    public static let sage = mint
    public static let sageGlow = electricBlue.opacity(0.16)
    public static let amber = acidLime
    public static let amberGlow = acidLime.opacity(0.22)
    public static let warmCoral = vividCoral

    // Text
    public static let darkPrimaryText = Color(red: 0xF7 / 255.0, green: 0xF6 / 255.0, blue: 0xF2 / 255.0)
    public static let lightPrimaryText = inkNavy
}
#endif
