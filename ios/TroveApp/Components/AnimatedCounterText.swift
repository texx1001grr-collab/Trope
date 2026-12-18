import SwiftUI

struct AnimatedCurrencyText: View {
    let amount: Double
    var font: Font = TroveTypography.heroCounter()
    var color: Color = .primary
    var prefix: String = "$"

    var body: some View {
        Text("\(prefix)\(Int(amount.rounded()))")
            .font(font)
            .troveNumericStyle(tracking: -1.4)
            .foregroundStyle(color)
            .contentTransition(.numericText(value: amount))
            .animation(TroveMotion.calm, value: amount)
    }
}

struct AnimatedIntegerText: View {
    let value: Int
    var suffix: String = ""
    var font: Font = TroveTypography.metricValue()
    var color: Color = .primary

    var body: some View {
        Text("\(value)\(suffix)")
            .font(font)
            .troveNumericStyle(tracking: -0.4)
            .foregroundStyle(color)
            .contentTransition(.numericText(value: Double(value)))
            .animation(TroveMotion.snappy, value: value)
    }
}
