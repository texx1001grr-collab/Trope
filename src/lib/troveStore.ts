import {
  buildInitialEveningHistory,
  inferGoalIcon,
  type KeeperSeason,
  type PermissionMode,
  type QuizAnswers,
  type SavingsGoalItem,
  type SimulatedEveningRecord,
} from "./funnelMath";

export type CooldownOption = "15m" | "1h" | "6h" | "24h";

export interface SubscriptionState {
  status: "preview" | "trial" | "active" | "canceled";
  email: string;
  portalToken: string | null;
  deepLinkUrl: string | null;
  firstAnnualBillingDate: string | null;
}

export interface ProtectionSettings {
  shieldEnabled: boolean;
  permissionMode: PermissionMode;
  cooldown: CooldownOption;
  foodCategoryOn: boolean;
  shoppingCategoryOn: boolean;
  domains: string[];
  morningPush: boolean;
  weeklyPush: boolean;
}

export interface TroveAppState {
  version: 1;
  onboardingCompleted: boolean;
  answers: QuizAnswers;
  goals: SavingsGoalItem[];
  activeGoalId: string;
  streak: number;
  bestStreak: number;
  season: KeeperSeason;
  history: SimulatedEveningRecord[];
  protection: ProtectionSettings;
  subscription: SubscriptionState;
}

export const STORAGE_KEY = "trove.app_state.v1";

export function createDefaultAppState(overrides?: Partial<QuizAnswers>): TroveAppState {
  const answers: QuizAnswers = {
    impulseCategory: "both",
    ordersPerWeek: 3,
    avgOrderUsd: 38,
    windowStart: "19:30:00",
    windowEnd: "00:30:00",
    goalTitle: "Japan Trip",
    goalTargetUsd: 2000,
    email: "",
    utmSource: null,
    creatorId: null,
    ...overrides,
  };

  return {
    version: 1,
    onboardingCompleted: false,
    answers,
    goals: [
      {
        id: "goal-primary",
        title: answers.goalTitle || "Japan Trip",
        targetUsd: answers.goalTargetUsd || 2000,
        savedUsd: 152,
        accent: "electric",
        icon: inferGoalIcon(answers.goalTitle || "Japan Trip"),
      },
      {
        id: "goal-cushion",
        title: "Emergency Cushion",
        targetUsd: 1500,
        savedUsd: 240,
        accent: "mint",
        icon: "shield",
      },
    ],
    activeGoalId: "goal-primary",
    streak: 4,
    bestStreak: 6,
    season: "winter",
    history: buildInitialEveningHistory(answers.avgOrderUsd || 38),
    protection: {
      shieldEnabled: true,
      permissionMode: "authorized",
      cooldown: "1h",
      foodCategoryOn: answers.impulseCategory !== "late_night_shopping",
      shoppingCategoryOn: answers.impulseCategory !== "food_delivery",
      domains: ["doordash.com", "ubereats.com", "amazon.com", "temu.com"],
      morningPush: true,
      weeklyPush: true,
    },
    subscription: {
      status: "preview",
      email: answers.email,
      portalToken: null,
      deepLinkUrl: null,
      firstAnnualBillingDate: null,
    },
  };
}

export function loadPersistedAppState(): TroveAppState {
  const fallback = createDefaultAppState();
  if (typeof window === "undefined" || !window.localStorage) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TroveAppState>;
    if (!parsed || parsed.version !== 1) return fallback;

    const goals =
      Array.isArray(parsed.goals) && parsed.goals.length > 0
        ? parsed.goals
        : fallback.goals;
    const activeGoalId =
      typeof parsed.activeGoalId === "string" &&
      goals.some((g) => g.id === parsed.activeGoalId)
        ? parsed.activeGoalId
        : goals[0].id;

    return {
      version: 1,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      answers: { ...fallback.answers, ...(parsed.answers ?? {}) },
      goals,
      activeGoalId,
      streak: typeof parsed.streak === "number" ? Math.max(0, parsed.streak) : fallback.streak,
      bestStreak:
        typeof parsed.bestStreak === "number"
          ? Math.max(0, parsed.bestStreak)
          : fallback.bestStreak,
      season: parsed.season ?? fallback.season,
      history: Array.isArray(parsed.history) ? parsed.history : fallback.history,
      protection: { ...fallback.protection, ...(parsed.protection ?? {}) },
      subscription: { ...fallback.subscription, ...(parsed.subscription ?? {}) },
    };
  } catch {
    return fallback;
  }
}

export function savePersistedAppState(state: TroveAppState): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / privacy mode errors cleanly
  }
}

export function resetPersistedAppState(): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}
