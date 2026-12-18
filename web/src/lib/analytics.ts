export type TroveAnalyticsEventName =
  | "quiz_started"
  | "trial_paid_1usd"
  | "screime_fallback"
  | "screentime_permission_granted"
  | "shield_triggered"
  | "shield_backed_off"
  | "shield_override_confirmed"
  | "urge_button_tapped"
  | "morning_win_credited"
  | "monthly_card_shared";

export interface AnalyticsService {
  track(eventName: string, properties?: Record<string, unknown>): Promise<void>;
}

export class WebAnalyticsService implements AnalyticsService {
  async track(eventName: string, properties: Record<string, unknown> = {}): Promise<void> {
    try {
      await fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventName, properties }),
      });
    } catch {
      // Analytics never blocks conversion flow
    }
  }
}

export const analytics = new WebAnalyticsService();
