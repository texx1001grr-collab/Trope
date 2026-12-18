export type ImpulseCategory = "food_delivery" | "late_night_shopping" | "both";

export interface QuizAnswers {
  impulseCategory: ImpulseCategory;
  ordersPerWeek: number;
  avgOrderUsd: number;
  windowStart: string;
  windowEnd: string;
  goalTitle: string;
  goalTargetUsd: number;
  email: string;
  utmSource: string | null;
  creatorId: string | null;
}

export interface LossProjection {
  weeklyLeakUsd: number;
  monthlyLeakUsd: number;
  annualLeakUsd: number;
  monthsToGoal: number;
  singleOrderGoalSharePct: number;
}

export function calculateLossProjection(
  ordersPerWeek: number,
  avgOrderUsd: number,
  goalTargetUsd: number,
): LossProjection {
  const safeOrders = Math.max(1, Math.min(21, ordersPerWeek));
  const safeAvg = Math.max(5, Math.min(1000, avgOrderUsd));
  const safeGoal = Math.max(50, Math.min(250000, goalTargetUsd));

  const weeklyLeakUsd = Math.round(safeOrders * safeAvg * 100) / 100;
  const annualLeakUsd = Math.round(safeOrders * safeAvg * 52 * 100) / 100;
  const monthlyLeakUsd = Math.round((annualLeakUsd / 12) * 100) / 100;
  const monthsToGoal = Math.max(0.5, Math.round((safeGoal / monthlyLeakUsd) * 10) / 10);
  const singleOrderGoalSharePct = Math.round((safeAvg / safeGoal) * 100 * 10) / 10;

  return {
    weeklyLeakUsd,
    monthlyLeakUsd,
    annualLeakUsd,
    monthsToGoal,
    singleOrderGoalSharePct,
  };
}

export function getFirstAnnualBillingDate(fromDate = new Date()): Date {
  return new Date(fromDate.getTime() + 7 * 24 * 60 * 60 * 1000);
}

export function formatUsd(amount: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function extractAttributionParams(search: string): {
  utmSource: string | null;
  creatorId: string | null;
} {
  const params = new URLSearchParams(search);
  const utm = params.get("utm_source")?.trim() || null;
  const ref = params.get("ref")?.trim() || null;
  return { utmSource: utm, creatorId: ref };
}

export function overrideDelaySeconds(overrideCount: number): number {
  if (overrideCount <= 0) return 10;
  if (overrideCount === 1) return 30;
  return 60;
}

export function shelterStageForSaved(totalSavedUsd: number): {
  stage: number;
  title: string;
  nextThresholdUsd: number | null;
} {
  if (totalSavedUsd < 100) return { stage: 0, title: "Lantern Camp", nextThresholdUsd: 100 };
  if (totalSavedUsd < 300) return { stage: 1, title: "Canvas Pavilion", nextThresholdUsd: 300 };
  if (totalSavedUsd < 750) return { stage: 2, title: "Timber Cabin", nextThresholdUsd: 750 };
  if (totalSavedUsd < 1500) return { stage: 3, title: "Cedar Sanctuary", nextThresholdUsd: 1500 };
  return { stage: 4, title: "Stone Villa", nextThresholdUsd: null };
}

export interface CadenceDay {
  day: string;
  status: "won" | "active" | "upcoming";
  savedUsd: number;
}

export function buildWeeklyCadence(streak: number, avgOrderUsd: number): CadenceDay[] {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const clampedStreak = Math.max(0, Math.min(6, streak));
  return days.map((day, idx) => {
    if (idx < clampedStreak) {
      return { day, status: "won", savedUsd: avgOrderUsd };
    }
    if (idx === clampedStreak) {
      return { day, status: "active", savedUsd: 0 };
    }
    return { day, status: "upcoming", savedUsd: 0 };
  });
}

export interface SimulatedEveningRecord {
  id: string;
  dateLabel: string;
  weekdayIndex: number; // 0 = Sun .. 6 = Sat
  status: "won" | "overridden";
  shieldHits: number;
  savedUsd: number;
  hitHours: number[];
}

export function buildInitialEveningHistory(avgOrderUsd: number): SimulatedEveningRecord[] {
  return [
    {
      id: "ev-4",
      dateLabel: "Last night",
      weekdayIndex: 3,
      status: "won",
      shieldHits: 2,
      savedUsd: avgOrderUsd,
      hitHours: [21, 22],
    },
    {
      id: "ev-3",
      dateLabel: "2 nights ago",
      weekdayIndex: 2,
      status: "won",
      shieldHits: 1,
      savedUsd: avgOrderUsd,
      hitHours: [22],
    },
    {
      id: "ev-2",
      dateLabel: "3 nights ago",
      weekdayIndex: 1,
      status: "won",
      shieldHits: 3,
      savedUsd: avgOrderUsd,
      hitHours: [20, 21, 23],
    },
    {
      id: "ev-1",
      dateLabel: "4 nights ago",
      weekdayIndex: 0,
      status: "overridden",
      shieldHits: 2,
      savedUsd: 0,
      hitHours: [23, 0],
    },
  ];
}

export function keeperReactionMessage(
  tapCount: number,
  goalTitle: string,
  avgOrderUsd: number,
): string {
  const safeGoal = goalTitle.trim() || "your goal";
  const messages = [
    `Kitchen's closed after dark — saving ${formatUsd(avgOrderUsd)} tonight.`,
    `Every quiet evening brings ${safeGoal} closer.`,
    `Deep breath. Cravings pass in under three minutes.`,
    `Your lantern shelter is glowing steady tonight.`,
  ];
  return messages[Math.abs(tapCount) % messages.length];
}

export type KeeperMood = "calm" | "encouraging" | "celebrating" | "resting";

export interface SanctuaryUnlock {
  id: string;
  label: string;
  thresholdUsd: number;
  unlocked: boolean;
}

export function sanctuaryUnlocksForSaved(totalSavedUsd: number): SanctuaryUnlock[] {
  const definitions = [
    { id: "lantern", label: "Warm Brass Lantern", thresholdUsd: 0 },
    { id: "pines", label: "Twilight Pine Grove", thresholdUsd: 100 },
    { id: "hearth", label: "Stone Tea Hearth", thresholdUsd: 250 },
    { id: "terrace", label: "Starlit Cedar Deck", thresholdUsd: 500 },
  ];
  return definitions.map((d) => ({
    ...d,
    unlocked: totalSavedUsd >= d.thresholdUsd,
  }));
}

export function keeperMoodForState(opts: {
  justCelebrated: boolean;
  cravingActive: boolean;
  shieldActive: boolean;
  hour?: number;
}): KeeperMood {
  if (opts.justCelebrated) return "celebrating";
  if (opts.cravingActive) return "encouraging";
  if (typeof opts.hour === "number" && (opts.hour >= 1 && opts.hour < 6)) {
    return "resting";
  }
  return opts.shieldActive ? "calm" : "resting";
}

export type StreakVitality = "ember" | "steady" | "radiant";

export interface SanctuaryEcosystemState {
  jarFillFraction: number;
  goalPercent: number;
  streakVitality: StreakVitality;
  fireflyCount: number;
  bloomCount: number;
  shelterStage: {
    stage: number;
    title: string;
    nextThresholdUsd: number | null;
  };
  unlocks: SanctuaryUnlock[];
  connectionSummary: string;
}

export function sanctuaryEcosystemState(
  totalSavedUsd: number,
  streak: number,
  goalTargetUsd: number,
  goalTitle = "your goal",
): SanctuaryEcosystemState {
  const safeSaved = Math.max(0, totalSavedUsd);
  const safeGoal = Math.max(50, goalTargetUsd);
  const safeStreak = Math.max(0, Math.round(streak));

  const jarFillFraction = Math.min(1, safeSaved / safeGoal);
  const goalPercent = Math.min(100, Math.round((safeSaved / safeGoal) * 100));

  const streakVitality: StreakVitality =
    safeStreak >= 5 ? "radiant" : safeStreak >= 2 ? "steady" : "ember";

  // Consistency feeds living fireflies & evening botanicals; savings unlocks shelter architecture
  const fireflyCount = Math.min(8, safeStreak === 0 ? 1 : safeStreak + 1);
  const bloomCount = Math.min(5, Math.floor(safeStreak / 2) + (safeSaved >= 100 ? 1 : 0));
  const shelterStage = shelterStageForSaved(safeSaved);
  const unlocks = sanctuaryUnlocksForSaved(safeSaved);

  const safeTitle = goalTitle.trim() || "your goal";
  const connectionSummary =
    safeStreak >= 5
      ? `${safeStreak}-night streak radiates ${shelterStage.title} · ${goalPercent}% of ${safeTitle} filled`
      : safeStreak >= 2
      ? `${safeStreak}-night streak keeps lantern warm · ${goalPercent}% of ${safeTitle} filled`
      : `Resisted nights grow your jar & awaken ${shelterStage.title}`;

  return {
    jarFillFraction,
    goalPercent,
    streakVitality,
    fireflyCount,
    bloomCount,
    shelterStage,
    unlocks,
    connectionSummary,
  };
}

export type KeeperSeason = "spring" | "summer" | "autumn" | "winter";

export interface GreetingContext {
  headline: string;
  subline: string;
  phaseLabel: string;
}

export function buildGreetingContext(
  hour: number,
  streak: number,
  totalSavedUsd: number,
  goalTitle: string,
): GreetingContext {
  const safeGoal = goalTitle.trim() || "your goal";
  if (hour >= 5 && hour < 12) {
    return {
      headline: "Good morning",
      subline:
        streak > 0
          ? `${streak}-day streak · ${formatUsd(totalSavedUsd)} saved toward ${safeGoal}`
          : `Shield arms at 7:30 PM`,
      phaseLabel: "Shield ready",
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      headline: "Good afternoon",
      subline: `Shield arms tonight for ${safeGoal}`,
      phaseLabel: "Armed at 7:30 PM",
    };
  }
  return {
    headline: "Good evening",
    subline:
      streak > 0
        ? `Shield active · ${streak}-day streak`
        : `Shield active until 12:30 AM`,
    phaseLabel: "Shield active",
  };
}

export interface WeeklyChartDay {
  day: string;
  weekdayIndex: number;
  savedUsd: number;
  intercepts: number;
  status: "won" | "active" | "upcoming" | "overridden";
}

export interface WeeklyActivitySummary {
  days: WeeklyChartDay[];
  totalWeekSavedUsd: number;
  previousWeekSavedUsd: number;
  deltaPct: number;
  consistencyPct: number;
  avoidedOrdersCount: number;
  totalIntercepts: number;
}

export function buildWeeklyActivitySeries(
  history: SimulatedEveningRecord[],
  avgOrderUsd: number,
  streak: number,
): WeeklyActivitySummary {
  const orderedWeek: Array<{ day: string; weekdayIndex: number }> = [
    { day: "Mon", weekdayIndex: 1 },
    { day: "Tue", weekdayIndex: 2 },
    { day: "Wed", weekdayIndex: 3 },
    { day: "Thu", weekdayIndex: 4 },
    { day: "Fri", weekdayIndex: 5 },
    { day: "Sat", weekdayIndex: 6 },
    { day: "Sun", weekdayIndex: 0 },
  ];
  const clampedStreak = Math.max(0, Math.min(7, streak));

  const days: WeeklyChartDay[] = orderedWeek.map(({ day, weekdayIndex }, slotIdx) => {
    const matching = history.find((h) => h.weekdayIndex === weekdayIndex);
    if (matching) {
      return {
        day,
        weekdayIndex,
        savedUsd: matching.savedUsd,
        intercepts: matching.shieldHits,
        status: matching.status === "won" ? "won" : "overridden",
      };
    }
    if (slotIdx < clampedStreak) {
      return {
        day,
        weekdayIndex,
        savedUsd: avgOrderUsd,
        intercepts: 1,
        status: "won",
      };
    }
    if (slotIdx === clampedStreak && clampedStreak < 7 && (history.length > 0 || clampedStreak > 0)) {
      return {
        day,
        weekdayIndex,
        savedUsd: 0,
        intercepts: 0,
        status: "active",
      };
    }
    return {
      day,
      weekdayIndex,
      savedUsd: 0,
      intercepts: 0,
      status: "upcoming",
    };
  });

  const totalWeekSavedUsd = days.reduce((sum, d) => sum + d.savedUsd, 0);
  const avoidedOrdersCount = days.filter((d) => d.status === "won").length;
  const totalIntercepts = days.reduce((sum, d) => sum + d.intercepts, 0);
  const consistencyPct = Math.round((avoidedOrdersCount / 7) * 100);
  const previousWeekSavedUsd = Math.max(0, Math.round(avgOrderUsd * Math.max(1, avoidedOrdersCount - 1)));
  const deltaPct =
    previousWeekSavedUsd === 0
      ? totalWeekSavedUsd > 0
        ? 100
        : 0
      : Math.round(((totalWeekSavedUsd - previousWeekSavedUsd) / previousWeekSavedUsd) * 100);

  return {
    days,
    totalWeekSavedUsd,
    previousWeekSavedUsd,
    deltaPct,
    consistencyPct,
    avoidedOrdersCount,
    totalIntercepts,
  };
}

export interface CleoInsightBundle {
  headline: string;
  body: string;
  avoidedEstimateLabel: string;
  virtualJarLabel: string;
  scenarioYearlyGainUsd: number;
  scenarioSummary: string;
}

export function buildCleoInsights(opts: {
  totalSavedUsd: number;
  avgOrderUsd: number;
  goalTitle: string;
  goalTargetUsd: number;
  winsCount: number;
  streak: number;
  scenarioSkipsPerWeek: number;
}): CleoInsightBundle {
  const safeGoal = opts.goalTitle.trim() || "your goal";
  const safeTarget = Math.max(50, opts.goalTargetUsd);
  const pct = Math.min(100, Math.round((opts.totalSavedUsd / safeTarget) * 100));
  const remainingUsd = Math.max(0, safeTarget - opts.totalSavedUsd);
  const nightsRemaining = Math.max(
    0,
    Math.ceil(remainingUsd / Math.max(5, opts.avgOrderUsd)),
  );

  const safeSkips = Math.max(1, Math.min(7, opts.scenarioSkipsPerWeek));
  const scenarioYearlyGainUsd = Math.round(safeSkips * opts.avgOrderUsd * 52);
  const monthsForScenario = Math.max(
    0.5,
    Math.round((safeTarget / (scenarioYearlyGainUsd / 12)) * 10) / 10,
  );

  const headline =
    opts.totalSavedUsd === 0
      ? "Ready for night one"
      : opts.streak >= 4
      ? `${opts.streak}-day streak active`
      : `${formatUsd(opts.totalSavedUsd)} recorded`;

  const body =
    opts.totalSavedUsd === 0
      ? `One skipped order credits ${formatUsd(opts.avgOrderUsd)} to ${safeGoal}.`
      : `${pct}% of ${safeGoal} funded · ${nightsRemaining} evenings remaining`;

  return {
    headline,
    body,
    avoidedEstimateLabel: `${opts.winsCount} orders (~${formatUsd(opts.avgOrderUsd)})`,
    virtualJarLabel: `${formatUsd(opts.totalSavedUsd)} saved`,
    scenarioYearlyGainUsd,
    scenarioSummary: `${safeSkips}x/week = ${formatUsd(scenarioYearlyGainUsd)}/yr (~${monthsForScenario} mo)`,
  };
}

export interface JarMilestone {
  percent: number;
  label: string;
  targetUsd: number;
  reached: boolean;
}

export function jarMilestonesForProgress(
  totalSavedUsd: number,
  goalTargetUsd: number,
): JarMilestone[] {
  const safeTarget = Math.max(50, goalTargetUsd);
  const pct = (totalSavedUsd / safeTarget) * 100;
  return [
    { percent: 25, label: "Quarter Jar", targetUsd: Math.round(safeTarget * 0.25), reached: pct >= 25 },
    { percent: 50, label: "Halfway", targetUsd: Math.round(safeTarget * 0.5), reached: pct >= 50 },
    { percent: 75, label: "Home Stretch", targetUsd: Math.round(safeTarget * 0.75), reached: pct >= 75 },
    { percent: 100, label: "Goal Funded", targetUsd: Math.round(safeTarget), reached: pct >= 100 },
  ];
}

export type GoalAccentToken = "electric" | "lime" | "coral" | "lilac" | "mint";
export type GoalIconKind = "travel" | "shield" | "camera" | "laptop" | "home" | "target";

export interface SavingsGoalItem {
  id: string;
  title: string;
  targetUsd: number;
  savedUsd: number;
  accent: GoalAccentToken;
  icon?: GoalIconKind;
}

export function inferGoalIcon(title: string): GoalIconKind {
  const t = title.toLowerCase();
  if (/(japan|trip|flight|vacation|travel|paris|europe|tokyo|airline)/.test(t)) return "travel";
  if (/(emergency|cushion|safety|buffer|rainy|shield|fund)/.test(t)) return "shield";
  if (/(camera|lens|photo|sony|fuji|video)/.test(t)) return "camera";
  if (/(macbook|laptop|computer|pc|ipad|tech|phone)/.test(t)) return "laptop";
  if (/(cabin|home|house|rent|apartment|furniture|room)/.test(t)) return "home";
  return "target";
}

export function calculateGoalPace(
  goal: SavingsGoalItem,
  ordersPerWeek: number,
  avgOrderUsd: number,
): {
  progressPct: number;
  remainingUsd: number;
  weeksLeft: number;
} {
  const safeTarget = Math.max(50, goal.targetUsd);
  const progressPct = Math.min(100, Math.round((goal.savedUsd / safeTarget) * 100));
  const remainingUsd = Math.max(0, safeTarget - goal.savedUsd);
  const weeklyPace = Math.max(10, ordersPerWeek * avgOrderUsd);
  const weeksLeft = remainingUsd === 0 ? 0 : Math.ceil(remainingUsd / weeklyPace);
  return { progressPct, remainingUsd, weeksLeft };
}

export interface MonthlyChartBar {
  label: string;
  savedUsd: number;
  eveningsWon: number;
  current: boolean;
}

export function buildMonthlyActivitySeries(
  currentWeekSavedUsd: number,
  avoidedOrdersThisWeek: number,
  avgOrderUsd: number,
): MonthlyChartBar[] {
  const base = Math.max(0, Math.round(avgOrderUsd));
  const w1 = currentWeekSavedUsd === 0 && avoidedOrdersThisWeek === 0 ? 0 : Math.round(base * 2);
  const w2 = currentWeekSavedUsd === 0 && avoidedOrdersThisWeek === 0 ? 0 : Math.round(base * 3);
  const w3 =
    currentWeekSavedUsd === 0 && avoidedOrdersThisWeek === 0
      ? 0
      : Math.max(base * 2, Math.round(currentWeekSavedUsd * 0.85));

  return [
    { label: "Wk 1", savedUsd: w1, eveningsWon: w1 > 0 ? 2 : 0, current: false },
    { label: "Wk 2", savedUsd: w2, eveningsWon: w2 > 0 ? 3 : 0, current: false },
    { label: "Wk 3", savedUsd: w3, eveningsWon: w3 > 0 ? 3 : 0, current: false },
    {
      label: "This wk",
      savedUsd: currentWeekSavedUsd,
      eveningsWon: avoidedOrdersThisWeek,
      current: true,
    },
  ];
}

export interface StoryMilestoneRing {
  id: string;
  title: string;
  valueLabel: string;
  progressFraction: number;
  accent: "blue" | "coral" | "lime" | "lilac" | "mint";
  unlocked: boolean;
}

export function buildGoalStoryRings(
  totalSavedUsd: number,
  streak: number,
  winsCount: number,
  goalPct: number,
): StoryMilestoneRing[] {
  return [
    {
      id: "streak",
      title: "7d Streak",
      valueLabel: `${streak}/7d`,
      progressFraction: Math.min(1, streak / 7),
      accent: "coral",
      unlocked: streak >= 7,
    },
    {
      id: "saved",
      title: "$150 Jar",
      valueLabel: formatUsd(Math.min(150, totalSavedUsd)),
      progressFraction: Math.min(1, totalSavedUsd / 150),
      accent: "lime",
      unlocked: totalSavedUsd >= 150,
    },
    {
      id: "evenings",
      title: "10 Nights",
      valueLabel: `${winsCount}/10`,
      progressFraction: Math.min(1, winsCount / 10),
      accent: "blue",
      unlocked: winsCount >= 10,
    },
    {
      id: "halfway",
      title: "50% Goal",
      valueLabel: `${Math.min(100, goalPct)}%`,
      progressFraction: Math.min(1, goalPct / 50),
      accent: "lilac",
      unlocked: goalPct >= 50,
    },
  ];
}

export interface CalendarDayCell {
  id: string;
  dayShort: string;
  dayNumber: number;
  status: "won" | "today" | "overridden" | "upcoming";
  savedUsd: number;
}

export function buildCalendarMonthGrid(
  history: SimulatedEveningRecord[],
  streak: number,
  avgOrderUsd: number,
): CalendarDayCell[] {
  const weekDays = ["M", "T", "W", "T", "F", "S", "S"];
  const isEmpty = history.length === 0 && streak === 0;
  const clampedStreak = Math.max(0, Math.min(7, streak));

  // 28-day visual calendar (4 weeks × 7 days), ending with current week
  return Array.from({ length: 28 }, (_, idx) => {
    const weekIdx = Math.floor(idx / 7); // 0..3 (3 = current week)
    const dayOfWeek = idx % 7;
    const dayNumber = idx + 1;

    if (isEmpty) {
      return {
        id: `cal-${idx}`,
        dayShort: weekDays[dayOfWeek],
        dayNumber,
        status: idx === 27 ? "today" : "upcoming",
        savedUsd: 0,
      };
    }

    if (weekIdx === 3) {
      if (dayOfWeek < clampedStreak) {
        return {
          id: `cal-${idx}`,
          dayShort: weekDays[dayOfWeek],
          dayNumber,
          status: "won",
          savedUsd: avgOrderUsd,
        };
      }
      if (dayOfWeek === clampedStreak && clampedStreak < 7) {
        return {
          id: `cal-${idx}`,
          dayShort: weekDays[dayOfWeek],
          dayNumber,
          status: "today",
          savedUsd: 0,
        };
      }
      return {
        id: `cal-${idx}`,
        dayShort: weekDays[dayOfWeek],
        dayNumber,
        status: "upcoming",
        savedUsd: 0,
      };
    }

    // Prior weeks reflected from history/consistency
    const hasOverridden = history.some((h) => h.status === "overridden");
    if (weekIdx === 2 && dayOfWeek === 5 && hasOverridden) {
      return {
        id: `cal-${idx}`,
        dayShort: weekDays[dayOfWeek],
        dayNumber,
        status: "overridden",
        savedUsd: 0,
      };
    }
    const isWonPrior = (weekIdx === 2 && dayOfWeek < 4) || (weekIdx === 1 && dayOfWeek < 3) || (weekIdx === 0 && dayOfWeek % 3 === 0);
    return {
      id: `cal-${idx}`,
      dayShort: weekDays[dayOfWeek],
      dayNumber,
      status: isWonPrior ? "won" : "upcoming",
      savedUsd: isWonPrior ? avgOrderUsd : 0,
    };
  });
}

export interface DomainValidationResult {
  valid: boolean;
  domain: string;
  error?: string;
}

export function normalizeAndValidateDomain(raw: string): DomainValidationResult {
  const trimmed = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split("?")[0]
    .split("#")[0];

  if (!trimmed) {
    return { valid: false, domain: "", error: "Enter a website domain (e.g. instacart.com)." };
  }

  if (/\s/.test(trimmed) || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(trimmed) || trimmed.includes("..")) {
    return {
      valid: false,
      domain: trimmed,
      error: "Enter a valid domain like instacart.com.",
    };
  }

  return { valid: true, domain: trimmed };
}

export type PermissionMode = "authorized" | "needed";

export interface ProtectionStatusSummary {
  isActive: boolean;
  badgeLabel: string;
  detailLabel: string;
  tone: "protected" | "paused" | "warning";
}

export function computeProtectionStatus(opts: {
  shieldEnabled: boolean;
  foodCategoryOn: boolean;
  shoppingCategoryOn: boolean;
  domainsCount: number;
  permissionMode: PermissionMode;
  windowLabel: string;
}): ProtectionStatusSummary {
  const hasCoverage = opts.foodCategoryOn || opts.shoppingCategoryOn || opts.domainsCount > 0;

  if (opts.permissionMode === "needed") {
    return {
      isActive: false,
      badgeLabel: "Screen Time needed",
      detailLabel: "Requires iPhone Screen Time approval",
      tone: "warning",
    };
  }

  if (!opts.shieldEnabled) {
    return {
      isActive: false,
      badgeLabel: "Shield paused",
      detailLabel: "Paused manually",
      tone: "paused",
    };
  }

  if (!hasCoverage) {
    return {
      isActive: false,
      badgeLabel: "No targets active",
      detailLabel: "Enable a category or website",
      tone: "warning",
    };
  }

  return {
    isActive: true,
    badgeLabel: `Protected · ${opts.windowLabel}`,
    detailLabel: "Preview active on schedule",
    tone: "protected",
  };
}

export function formatWindowRangeLabel(windowStart: string, windowEnd: string): string {
  const formatPart = (hhmmss: string) => {
    const [hStr, mStr] = hhmmss.split(":");
    const hour = Number(hStr);
    const min = Number(mStr) || 0;
    if (!Number.isFinite(hour)) return "7:30 PM";
    const suffix = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${hour12}:${String(min).padStart(2, "0")} ${suffix}`;
  };
  return `${formatPart(windowStart)} – ${formatPart(windowEnd)}`;
}


