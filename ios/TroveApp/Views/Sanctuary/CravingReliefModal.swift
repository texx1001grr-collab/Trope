import Combine
import SharedCore
import SwiftUI

private struct DistractionResetCard: Identifiable {
    let id = UUID()
    let symbol: String
    let tint: Color
    let title: String
    let detail: String
}

struct CravingReliefModal: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let avgOrderUsd: Double
    let goalTitle: String

    @State private var secondsRemaining = 60
    @State private var phase: BreathPhase = .inhale
    @State private var phaseHapticTrigger = 0
    @State private var completedHapticTrigger = 0
    @State private var activeCardIndex = 0

    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    private let distractions: [DistractionResetCard] = [
        DistractionResetCard(
            symbol: "drop.fill",
            tint: TrovePalette.sage,
            title: "Drink a full glass of water",
            detail: "Give your body three quiet minutes to separate thirst from routine."
        ),
        DistractionResetCard(
            symbol: "cup.and.saucer.fill",
            tint: TrovePalette.amber,
            title: "Make warm tea or simple toast",
            detail: "Something warm in your hands breaks the delivery scroll loop gently."
        ),
        DistractionResetCard(
            symbol: "sparkles",
            tint: TrovePalette.sage,
            title: "Brush your teeth now",
            detail: "A crisp reset cue that lets your brain close the kitchen for tonight."
        )
    ]

    var body: some View {
        ZStack {
            // Full-bleed atmospheric dark canvas
            TrovePalette.darkCanvas.ignoresSafeArea()

            RadialGradient(
                colors: [
                    TrovePalette.sage.opacity(0.16),
                    Color.clear
                ],
                center: .top,
                startRadius: 20,
                endRadius: 420
            )
            .ignoresSafeArea()

            VStack(spacing: TroveSpacing.lg) {
                // Top Dismiss Row
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("EVENING RESET")
                            .font(TroveTypography.micro())
                            .tracking(1.4)
                            .foregroundStyle(TrovePalette.sage)
                        Text("Keep $\(Int(avgOrderUsd.rounded())) toward \(goalTitle)")
                            .font(.system(size: 14, weight: .medium))
                            .monospacedDigit()
                            .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.70))
                    }
                    Spacer()
                    Button {
                        TroveHaptics.lightTap()
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(TrovePalette.darkPrimaryText)
                            .frame(width: 44, height: 44)
                            .background(TrovePalette.darkSoftCard, in: Circle())
                            .overlay(
                                Circle()
                                    .strokeBorder(Color.white.opacity(0.10), lineWidth: 0.7)
                            )
                    }
                    .buttonStyle(TactileButtonStyle())
                    .accessibilityLabel("Close breathing reset")
                }
                .padding(.horizontal, TroveSpacing.screenHorizontal)
                .padding(.top, TroveSpacing.xs)

                Spacer(minLength: 4)

                // Layered Radial Breathing Orb
                BreathingOrbView(phase: phase, secondsRemaining: secondsRemaining)

                Spacer(minLength: 4)

                // Swipeable Quick Distraction Cards
                VStack(alignment: .leading, spacing: TroveSpacing.xs) {
                    Text("Swipe for gentle resets")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.54))
                        .padding(.horizontal, TroveSpacing.screenHorizontal)

                    TabView(selection: $activeCardIndex) {
                        ForEach(Array(distractions.enumerated()), id: \.element.id) { idx, card in
                            HStack(spacing: TroveSpacing.md) {
                                ZStack {
                                    RoundedRectangle(cornerRadius: TroveRadius.squircleIcon, style: .continuous)
                                        .fill(card.tint.opacity(0.18))
                                        .frame(width: 44, height: 44)
                                    Image(systemName: card.symbol)
                                        .font(.system(size: 18, weight: .semibold))
                                        .foregroundStyle(card.tint)
                                }

                                VStack(alignment: .leading, spacing: 4) {
                                    Text(card.title)
                                        .font(.system(size: 15, weight: .semibold))
                                        .foregroundStyle(TrovePalette.darkPrimaryText)
                                    Text(card.detail)
                                        .font(.system(size: 13, weight: .regular))
                                        .lineSpacing(3)
                                        .foregroundStyle(TrovePalette.darkPrimaryText.opacity(0.65))
                                }
                                Spacer(minLength: 0)
                            }
                            .padding(TroveSpacing.md)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                TrovePalette.darkElevated,
                                in: RoundedRectangle(cornerRadius: TroveRadius.card, style: .continuous)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: TroveRadius.card, style: .continuous)
                                    .strokeBorder(Color.white.opacity(0.08), lineWidth: 0.8)
                            )
                            .padding(.horizontal, TroveSpacing.screenHorizontal)
                            .staggeredEntrance(index: idx)
                            .tag(idx)
                        }
                    }
                    .tabViewStyle(.page(indexDisplayMode: .automatic))
                    .frame(height: 122)
                }

                // Bottom Exit CTA
                Button {
                    dismiss()
                } label: {
                    TactilePrimaryPillLabel(
                        title: secondsRemaining == 0 ? "Craving Passed — Return" : "I’m Good Now — Return",
                        systemImage: secondsRemaining == 0 ? "checkmark" : nil,
                        background: secondsRemaining == 0 ? TrovePalette.sage : TrovePalette.darkSoftCard,
                        foreground: TrovePalette.darkPrimaryText,
                        borderSheen: Color.white.opacity(0.14)
                    )
                }
                .buttonStyle(TactileButtonStyle())
                .padding(.horizontal, TroveSpacing.screenHorizontal)
                .padding(.bottom, TroveSpacing.md)
            }
        }
        .preferredColorScheme(.dark)
        .sensoryFeedback(.impact(flexibility: .soft), trigger: phaseHapticTrigger)
        .sensoryFeedback(.success, trigger: completedHapticTrigger)
        .onReceive(timer) { _ in
            guard secondsRemaining > 0 else { return }
            secondsRemaining -= 1
            if secondsRemaining == 0 {
                completedHapticTrigger += 1
                return
            }

            let cycleSecond = (60 - secondsRemaining) % 12
            let nextPhase: BreathPhase
            if cycleSecond < 4 {
                nextPhase = .inhale
            } else if cycleSecond < 8 {
                nextPhase = .hold
            } else {
                nextPhase = .exhale
            }

            if nextPhase != phase {
                phase = nextPhase
                if !reduceMotion {
                    phaseHapticTrigger += 1
                }
            }
        }
    }
}
