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
  daysPerGoalPercent: number;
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
  const singleOrderGoalSharePct = Math.round(((safeAvg / safeGoal) * 100) * 10) / 10;
  const daysPerGoalPercent = Math.max(1, Math.round((safeGoal * 0.01) / (weeklyLeakUsd / 7)));

  return {
    weeklyLeakUsd,
    monthlyLeakUsd,
    annualLeakUsd,
    monthsToGoal,
    daysPerGoalPercent,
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
