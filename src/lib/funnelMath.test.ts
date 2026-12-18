import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCleoInsights,
  buildGreetingContext,
  buildInitialEveningHistory,
  buildWeeklyActivitySeries,
  buildWeeklyCadence,
  calculateLossProjection,
  extractAttributionParams,
  getFirstAnnualBillingDate,
  isValidEmail,
  jarMilestonesForProgress,
  keeperMoodForState,
  keeperReactionMessage,
  overrideDelaySeconds,
  sanctuaryEcosystemState,
  sanctuaryUnlocksForSaved,
  shelterStageForSaved,
} from "./funnelMath";

test("calculates annual leak and months to fund goal accurately", () => {
  const result = calculateLossProjection(3, 40, 2000);
  assert.equal(result.weeklyLeakUsd, 120);
  assert.equal(result.annualLeakUsd, 6240);
  assert.equal(result.monthlyLeakUsd, 520);
  assert.equal(result.monthsToGoal, 3.8);
  assert.equal(result.singleOrderGoalSharePct, 2);
});

test("computes first annual billing date 7 days after trial start", () => {
  const start = new Date("2026-12-17T10:00:00.000Z");
  const billing = getFirstAnnualBillingDate(start);
  assert.equal(billing.toISOString(), "2026-12-24T10:00:00.000Z");
});

test("validates emails and extracts utm_source and ref attribution params", () => {
  assert.equal(isValidEmail("alex@usetrove.app"), true);
  assert.equal(isValidEmail("bad-email"), false);

  const attrs = extractAttributionParams("?utm_source=tiktok&ref=creator_maya");
  assert.equal(attrs.utmSource, "tiktok");
  assert.equal(attrs.creatorId, "creator_maya");
});

test("enforces escalating override friction delays (10s -> 30s -> 60s)", () => {
  assert.equal(overrideDelaySeconds(0), 10);
  assert.equal(overrideDelaySeconds(1), 30);
  assert.equal(overrideDelaySeconds(2), 60);
  assert.equal(overrideDelaySeconds(5), 60);
});

test("upgrades Keeper shelter stage as totalSavedUsd crosses thresholds", () => {
  assert.equal(shelterStageForSaved(0).title, "Lantern Camp");
  assert.equal(shelterStageForSaved(150).title, "Canvas Pavilion");
  assert.equal(shelterStageForSaved(400).title, "Timber Cabin");
  assert.equal(shelterStageForSaved(900).title, "Cedar Sanctuary");
  assert.equal(shelterStageForSaved(2000).title, "Stone Villa");
});

test("builds Strava-style 7-day cadence and evening history cleanly", () => {
  const cadence = buildWeeklyCadence(4, 38);
  assert.equal(cadence.length, 7);
  assert.equal(cadence.filter((d) => d.status === "won").length, 4);
  assert.equal(cadence[4].status, "active");
  assert.equal(cadence[5].status, "upcoming");

  const history = buildInitialEveningHistory(38);
  assert.equal(history.length, 4);
  assert.equal(history[0].status, "won");
  assert.equal(history[0].savedUsd, 38);

  const reaction = keeperReactionMessage(1, "Japan Trip", 38);
  assert.ok(reaction.includes("Japan Trip"));
});

test("unlocks sanctuary details and maps Keeper emotional states accurately", () => {
  const unlocksLow = sanctuaryUnlocksForSaved(152);
  assert.equal(unlocksLow.filter((u) => u.unlocked).length, 2);

  const unlocksHigh = sanctuaryUnlocksForSaved(600);
  assert.equal(unlocksHigh.filter((u) => u.unlocked).length, 4);

  assert.equal(
    keeperMoodForState({ justCelebrated: true, cravingActive: false, shieldActive: true }),
    "celebrating",
  );
  assert.equal(
    keeperMoodForState({ justCelebrated: false, cravingActive: true, shieldActive: true }),
    "encouraging",
  );
  assert.equal(
    keeperMoodForState({ justCelebrated: false, cravingActive: false, shieldActive: true, hour: 21 }),
    "calm",
  );
});

test("connects Keeper sanctuary vitality and fireflies to jar progress and streak", () => {
  const ember = sanctuaryEcosystemState(38, 1, 2000, "Japan Trip");
  assert.equal(ember.streakVitality, "ember");
  assert.equal(ember.goalPercent, 2);
  assert.equal(ember.fireflyCount, 2);

  const radiant = sanctuaryEcosystemState(500, 6, 2000, "Japan Trip");
  assert.equal(radiant.streakVitality, "radiant");
  assert.equal(radiant.goalPercent, 25);
  assert.equal(radiant.fireflyCount, 7);
  assert.equal(radiant.shelterStage.title, "Timber Cabin");
  assert.ok(radiant.connectionSummary.includes("6-night streak"));
  assert.ok(radiant.connectionSummary.includes("25% of Japan Trip"));
});

test("builds weekly activity series, insights, greeting, and jar milestones", () => {
  const history = buildInitialEveningHistory(40);
  const weekly = buildWeeklyActivitySeries(history, 40, 4);
  assert.equal(weekly.days.length, 7);
  assert.equal(weekly.avoidedOrdersCount, 4);
  assert.ok(weekly.totalWeekSavedUsd >= 120);

  const cleo = buildCleoInsights({
    totalSavedUsd: 500,
    avgOrderUsd: 40,
    goalTitle: "Japan Trip",
    goalTargetUsd: 2000,
    winsCount: 12,
    streak: 5,
    scenarioSkipsPerWeek: 3,
  });
  assert.ok(cleo.avoidedEstimateLabel.includes("12 orders"));
  assert.ok(cleo.virtualJarLabel.includes("$500 saved"));
  assert.equal(cleo.scenarioYearlyGainUsd, 6240);

  const morning = buildGreetingContext(9, 4, 152, "Japan Trip");
  assert.equal(morning.headline, "Good morning");

  const milestones = jarMilestonesForProgress(1000, 2000);
  assert.equal(milestones.filter((m) => m.reached).length, 2);
});

test("computes goal pace, monthly bars, and story rings", async () => {
  const { calculateGoalPace, buildMonthlyActivitySeries, buildGoalStoryRings } = await import("./funnelMath");
  const pace = calculateGoalPace(
    { id: "g1", title: "Japan Trip", targetUsd: 2000, savedUsd: 400, accent: "electric" },
    4,
    40,
  );
  assert.equal(pace.progressPct, 20);
  assert.equal(pace.remainingUsd, 1600);
  assert.equal(pace.weeksLeft, 10);

  const monthly = buildMonthlyActivitySeries(152, 4, 38);
  assert.equal(monthly.length, 4);
  assert.equal(monthly[3].current, true);
  assert.equal(monthly[3].savedUsd, 152);

  const rings = buildGoalStoryRings(160, 7, 10, 50);
  assert.equal(rings.filter((r) => r.unlocked).length, 4);
});

test("infers goal icons and builds 28-day visual calendar cells", async () => {
  const { inferGoalIcon, buildCalendarMonthGrid } = await import("./funnelMath");
  assert.equal(inferGoalIcon("Japan Trip"), "travel");
  assert.equal(inferGoalIcon("Emergency Cushion"), "shield");
  assert.equal(inferGoalIcon("Camera lens"), "camera");
  assert.equal(inferGoalIcon("New MacBook"), "laptop");

  const populated = buildCalendarMonthGrid(buildInitialEveningHistory(38), 4, 38);
  assert.equal(populated.length, 28);
  assert.equal(populated[21].status, "won");
  assert.equal(populated[25].status, "today");

  const empty = buildCalendarMonthGrid([], 0, 38);
  assert.equal(empty.filter((d) => d.status === "won").length, 0);
});

test("validates web domains, schedule labels, and truthful protection status", async () => {
  const {
    normalizeAndValidateDomain,
    computeProtectionStatus,
    formatWindowRangeLabel,
  } = await import("./funnelMath");

  assert.deepEqual(normalizeAndValidateDomain("https://www.Instacart.com/checkout"), {
    valid: true,
    domain: "instacart.com",
  });
  assert.equal(normalizeAndValidateDomain("not a domain").valid, false);
  assert.equal(normalizeAndValidateDomain("   ").valid, false);

  assert.equal(formatWindowRangeLabel("19:30:00", "00:30:00"), "7:30 PM – 12:30 AM");

  const revoked = computeProtectionStatus({
    shieldEnabled: true,
    foodCategoryOn: true,
    shoppingCategoryOn: true,
    domainsCount: 3,
    permissionMode: "needed",
    windowLabel: "7:30 PM – 12:30 AM",
  });
  assert.equal(revoked.isActive, false);
  assert.equal(revoked.tone, "warning");

  const noTargets = computeProtectionStatus({
    shieldEnabled: true,
    foodCategoryOn: false,
    shoppingCategoryOn: false,
    domainsCount: 0,
    permissionMode: "authorized",
    windowLabel: "7:30 PM – 12:30 AM",
  });
  assert.equal(noTargets.isActive, false);

  const active = computeProtectionStatus({
    shieldEnabled: true,
    foodCategoryOn: true,
    shoppingCategoryOn: false,
    domainsCount: 2,
    permissionMode: "authorized",
    windowLabel: "7:30 PM – 12:30 AM",
  });
  assert.equal(active.isActive, true);
  assert.equal(active.tone, "protected");
});

