import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Award,
  Bell,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  DollarSign,
  Home,
  Lock,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  User,
  Wind,
} from "lucide-react";
import {
  buildGreetingContext,
  computeProtectionStatus,
  formatUsd,
  formatWindowRangeLabel,
  jarMilestonesForProgress,
  keeperMoodForState,
  overrideDelaySeconds,
  sanctuaryEcosystemState,
  type GoalAccentToken,
  type GoalIconKind,
  type KeeperSeason,
  type SavingsGoalItem,
} from "../lib/funnelMath";
import type { ProtectionSettings, TroveAppState } from "../lib/troveStore";
import { FinchKeeperScene } from "./FinchKeeperScene";
import { GoalsStudio } from "./GoalsStudio";
import { ManagePortal } from "./ManagePortal";
import {
  BottomSheet,
  CircularProgressRing,
  MagneticButton,
  RevealOnScroll,
  SavingsJarVisual,
  ToggleSwitch,
  TROVE_SPRING,
} from "./MotionPrimitives";
import { ProtectionManager } from "./ProtectionManager";
import { SavingsCalculatorCard } from "./SavingsCalculatorCard";
import { StravaActivityPanel } from "./StravaActivityPanel";

export type AppTab = "home" | "activity" | "goals" | "profile";
type ShieldStage = "closed" | "intercept" | "reflect";
type HistoryFilter = "all" | "won" | "intercepted";

interface TroveAppShellProps {
  state: TroveAppState;
  initialProfilePortalToken?: string | null;
  initialTab?: AppTab;
  initialProfilePortalOpen?: boolean;
  onUpdateState: (updater: (prev: TroveAppState) => TroveAppState) => void;
  onRetakeQuiz: () => void;
  onResetApp: () => void;
}

export const TroveAppShell: React.FC<TroveAppShellProps> = ({
  state,
  initialProfilePortalToken = null,
  initialTab = "home",
  initialProfilePortalOpen = false,
  onUpdateState,
  onRetakeQuiz,
  onResetApp,
}) => {
  const prefersReduced = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AppTab>(initialTab);
  const [protectionViewOpen, setProtectionViewOpen] = useState(false);
  const [subscriptionSheetOpen, setSubscriptionSheetOpen] = useState(
    initialProfilePortalOpen,
  );

  // Sync external deep-link /manage navigation
  useEffect(() => {
    if (initialProfilePortalOpen) {
      setActiveTab("profile");
      setSubscriptionSheetOpen(true);
    }
  }, [initialProfilePortalOpen]);

  // Transient UI states
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [lastContributionUsd, setLastContributionUsd] = useState(0);
  const [manualMood, setManualMood] = useState<"resting" | null>(null);
  const [jarSheetOpen, setJarSheetOpen] = useState(false);
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedRecap, setCopiedRecap] = useState(false);
  const [isDemoEmpty, setIsDemoEmpty] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");

  // Signature Interruption & 60s Calm Reset Sheets (no permanent right sidebar!)
  const [shieldStage, setShieldStage] = useState<ShieldStage>("closed");
  const [reflectSeconds, setReflectSeconds] = useState(10);
  const [overrideCount, setOverrideCount] = useState(0);
  const [waitingSeconds, setWaitingSeconds] = useState<number | null>(null);
  const [cravingOpen, setCravingOpen] = useState(false);
  const [breathRemaining, setBreathRemaining] = useState(60);

  const activeGoal =
    state.goals.find((g) => g.id === state.activeGoalId) ?? state.goals[0];
  const totalSavedUsd = activeGoal.savedUsd;
  const goalTitle = activeGoal.title;
  const goalTargetUsd = activeGoal.targetUsd;
  const avgOrderUsd = state.answers.avgOrderUsd || 38;
  const ordersPerWeek = state.answers.ordersPerWeek || 3;

  const windowLabel = formatWindowRangeLabel(
    state.answers.windowStart,
    state.answers.windowEnd,
  );
  const protectionStatus = computeProtectionStatus({
    shieldEnabled: state.protection.shieldEnabled,
    foodCategoryOn: state.protection.foodCategoryOn,
    shoppingCategoryOn: state.protection.shoppingCategoryOn,
    domainsCount: state.protection.domains.length,
    permissionMode: state.protection.permissionMode,
    windowLabel,
  });

  // Countdown timers
  useEffect(() => {
    if (
      shieldStage !== "intercept" ||
      waitingSeconds === null ||
      waitingSeconds <= 0
    ) {
      return;
    }
    const timer = setTimeout(() => {
      setWaitingSeconds((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [shieldStage, waitingSeconds]);

  useEffect(() => {
    if (shieldStage !== "reflect" || reflectSeconds <= 0) return;
    const timer = setTimeout(() => {
      setReflectSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [shieldStage, reflectSeconds]);

  useEffect(() => {
    if (!cravingOpen || breathRemaining <= 0) return;
    const timer = setTimeout(() => {
      setBreathRemaining((b) => Math.max(0, b - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cravingOpen, breathRemaining]);

  const ecosystem = sanctuaryEcosystemState(
    totalSavedUsd,
    state.streak,
    goalTargetUsd,
    goalTitle,
  );
  const goalPct = ecosystem.goalPercent;
  const orderPct =
    Math.round((avgOrderUsd / Math.max(50, goalTargetUsd)) * 1000) / 10;
  const projectedWithContribution = Math.min(
    1,
    (totalSavedUsd + avgOrderUsd) / Math.max(50, goalTargetUsd),
  );

  const currentHour = new Date().getHours();
  const greeting = buildGreetingContext(
    currentHour,
    state.streak,
    totalSavedUsd,
    goalTitle,
  );
  const keeperMood = manualMood
    ? manualMood
    : keeperMoodForState({
        justCelebrated: celebrationKey > 0,
        cravingActive: cravingOpen || shieldStage !== "closed",
        shieldActive: protectionStatus.isActive,
        hour: currentHour,
      });

  const milestones = jarMilestonesForProgress(totalSavedUsd, goalTargetUsd);
  const winsCount = state.history.filter((h) => h.status === "won").length;
  const filteredHistory = state.history.filter((item) => {
    if (historyFilter === "won") return item.status === "won";
    if (historyFilter === "intercepted") return item.status === "overridden";
    return true;
  });

  const triggerContributionWin = (label = "Saved") => {
    const prevPct = Math.round(
      (totalSavedUsd / Math.max(50, goalTargetUsd)) * 100,
    );
    const nextTotal = totalSavedUsd + avgOrderUsd;
    const nextPct = Math.round(
      (nextTotal / Math.max(50, goalTargetUsd)) * 100,
    );
    const nextStreak = state.streak + 1;

    setIsDemoEmpty(false);
    setManualMood(null);
    setShieldStage("closed");
    setWaitingSeconds(null);
    setCravingOpen(false);
    setLastContributionUsd(avgOrderUsd);
    setCelebrationKey((k) => k + 1);

    const unlockedMilestone = [25, 50, 75, 100].find(
      (m) => prevPct < m && nextPct >= m,
    );
    setMilestoneBanner(
      unlockedMilestone
        ? `${unlockedMilestone}% of ${goalTitle} funded`
        : null,
    );

    onUpdateState((prev) => ({
      ...prev,
      streak: nextStreak,
      bestStreak: Math.max(prev.bestStreak, nextStreak),
      goals: prev.goals.map((g) =>
        g.id === activeGoal.id ? { ...g, savedUsd: nextTotal } : g,
      ),
      history: [
        {
          id: `ev-${Date.now()}`,
          dateLabel: "Tonight",
          weekdayIndex: Math.min(6, Math.max(0, nextStreak - 1)),
          status: "won",
          shieldHits: Math.max(1, prev.history[0]?.shieldHits ?? 1),
          savedUsd: avgOrderUsd,
          hitHours: [21],
        },
        ...prev.history,
      ],
    }));

    setFeedback(`${label}: +${formatUsd(avgOrderUsd)} added to ${goalTitle}.`);
  };

  const handleUnlockAttempt = () => {
    if (waitingSeconds === null) {
      setWaitingSeconds(overrideDelaySeconds(overrideCount));
      return;
    }
    if (waitingSeconds === 0) {
      setOverrideCount((c) => c + 1);
      setShieldStage("closed");
      setWaitingSeconds(null);
      onUpdateState((prev) => ({
        ...prev,
        history: [
          {
            id: `ev-${Date.now()}`,
            dateLabel: "Tonight",
            weekdayIndex: 4,
            status: "overridden",
            shieldHits: 1,
            savedUsd: 0,
            hitHours: [22],
          },
          ...prev.history,
        ],
      }));
      setFeedback("5-minute unlock active · $0 added tonight.");
    }
  };

  const handleToggleEmptyDemo = () => {
    if (!isDemoEmpty) {
      setIsDemoEmpty(true);
      setCelebrationKey(0);
      setMilestoneBanner(null);
      onUpdateState((prev) => ({
        ...prev,
        streak: 0,
        goals: prev.goals.map((g) =>
          g.id === activeGoal.id ? { ...g, savedUsd: 0 } : g,
        ),
        history: [],
      }));
      setFeedback("Empty state preview active");
    } else {
      setIsDemoEmpty(false);
      onUpdateState((prev) => ({
        ...prev,
        streak: 4,
        goals: prev.goals.map((g) =>
          g.id === activeGoal.id ? { ...g, savedUsd: 152 } : g,
        ),
        history: [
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
        ],
      }));
      setFeedback(null);
    }
  };

  const handleCreateGoal = (
    input: Omit<SavingsGoalItem, "id" | "savedUsd">,
  ) => {
    const id = `goal-${Date.now()}`;
    onUpdateState((prev) => ({
      ...prev,
      goals: [...prev.goals, { ...input, id, savedUsd: 0 }],
      activeGoalId: id,
    }));
    setFeedback(`Created goal: ${input.title}`);
  };

  const handleUpdateGoal = (
    id: string,
    patch: {
      title: string;
      targetUsd: number;
      accent: GoalAccentToken;
      icon: GoalIconKind;
    },
  ) => {
    onUpdateState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const handleDeleteGoal = (id: string) => {
    onUpdateState((prev) => {
      const remaining = prev.goals.filter((g) => g.id !== id);
      if (remaining.length === 0) return prev;
      return {
        ...prev,
        goals: remaining,
        activeGoalId:
          id === prev.activeGoalId ? remaining[0].id : prev.activeGoalId,
      };
    });
  };

  const handleUpdateProtection = (patch: Partial<ProtectionSettings>) => {
    onUpdateState((prev) => ({
      ...prev,
      protection: { ...prev.protection, ...patch },
    }));
  };

  const handleCopyRecap = () => {
    const summary = `Trove recap: ${formatUsd(totalSavedUsd)} recorded across ${winsCount} calm evenings (${state.streak}-day streak) toward ${goalTitle}.`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(summary).catch(() => {});
    }
    setCopiedRecap(true);
    setTimeout(() => setCopiedRecap(false), 2000);
  };

  const openShieldPreview = () => {
    setFeedback(null);
    setWaitingSeconds(null);
    setCravingOpen(false);
    setReflectSeconds(10);
    setShieldStage("intercept");
  };

  const openCravingReset = () => {
    setShieldStage("closed");
    setBreathRemaining(60);
    setCravingOpen(true);
  };

  const cyclePos = (60 - breathRemaining) % 12;
  const breathPhase =
    cyclePos < 4 ? "Inhale" : cyclePos < 8 ? "Hold" : "Exhale";

  const selectTab = (tab: AppTab) => {
    setProtectionViewOpen(false);
    setActiveTab(tab);
  };

  return (
    <div
      className="min-h-screen bg-[#F7F6F2] text-[#191C2B] pb-[calc(7.5rem+env(safe-area-inset-bottom))]"
      data-testid="trove-app-shell"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5">
        {/* Mobile-First Top App Bar */}
        {!protectionViewOpen && (
          <header className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {activeTab === "home" ? (
                <>
                  <button
                    type="button"
                    onClick={() => setProtectionViewOpen(true)}
                    data-testid="home-protection-pill"
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors min-h-[30px] ${
                      protectionStatus.tone === "protected"
                        ? "bg-[#596CFF]/12 text-[#596CFF] hover:bg-[#596CFF]/18"
                        : protectionStatus.tone === "warning"
                        ? "bg-[#FF705F]/18 text-[#B33122] hover:bg-[#FF705F]/25"
                        : "bg-[#EFEDE6] text-[#777986] hover:text-[#191C2B]"
                    }`}
                  >
                    {protectionStatus.isActive ? (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate font-num tabular-nums">
                      {protectionStatus.badgeLabel}
                    </span>
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  </button>
                  <h1
                    className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#191C2B] mt-1.5"
                    data-testid="dashboard-greeting"
                  >
                    {greeting.headline}
                  </h1>
                </>
              ) : (
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#191C2B]">
                  {activeTab === "activity"
                    ? "Activity"
                    : activeTab === "goals"
                    ? "Goals"
                    : "Profile"}
                </h1>
              )}
            </div>

            {/* Single Contextual Primary Action */}
            <div className="shrink-0 flex items-center gap-2">
              {activeTab === "activity" && (
                <button
                  type="button"
                  onClick={handleToggleEmptyDemo}
                  className="px-3 py-2 rounded-full border border-[#E6E4DD] bg-[#FFFFFF] text-xs font-semibold text-[#777986] hover:text-[#191C2B] inline-flex items-center gap-1.5 cursor-pointer min-h-[38px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {isDemoEmpty ? "Restore" : "Empty state"}
                </button>
              )}

              {(activeTab === "home" || activeTab === "goals") && (
                <MagneticButton
                  type="button"
                  data-testid="record-win-cta"
                  onClick={() => triggerContributionWin("Night saved")}
                  className="px-4 sm:px-5 py-2.5 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 min-h-[42px] whitespace-nowrap cursor-pointer font-num tabular-nums"
                >
                  Log +{formatUsd(avgOrderUsd)}
                </MagneticButton>
              )}
            </div>
          </header>
        )}

        {/* Achievement / Action Feedback Toast */}
        <AnimatePresence>
          {(feedback || milestoneBanner) && (
            <motion.div
              key={milestoneBanner ?? feedback}
              initial={prefersReduced ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={TROVE_SPRING}
              className="px-4 py-3 rounded-2xl bg-[#D8F36A] text-[#191C2B] text-sm font-medium flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {milestoneBanner ? (
                  <Award className="w-4 h-4 shrink-0" />
                ) : (
                  <Check className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">{milestoneBanner ?? feedback}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setMilestoneBanner(null);
                }}
                className="text-xs font-semibold text-[#191C2B]/75 hover:text-[#191C2B] cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dedicated Protection Management Sub-View */}
        {protectionViewOpen ? (
          <ProtectionManager
            protection={state.protection}
            windowStart={state.answers.windowStart}
            windowEnd={state.answers.windowEnd}
            onUpdateProtection={handleUpdateProtection}
            onUpdateWindow={(start, end) =>
              onUpdateState((prev) => ({
                ...prev,
                answers: { ...prev.answers, windowStart: start, windowEnd: end },
              }))
            }
            onPreviewShield={openShieldPreview}
            onClose={() => setProtectionViewOpen(false)}
          />
        ) : (
          <AnimatePresence mode="wait">
            {/* HOME TAB */}
            {activeTab === "home" && (
              <motion.div
                key="tab-home"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                {/* 1. Hero Savings Jar Card (Clean, No Duplicate Metric) */}
                <RevealOnScroll>
                  <div className="rounded-[28px] bg-[#191C2B] text-white p-6 trove-shadow-ink space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setActiveTab("goals")}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#7BD8B5] hover:underline cursor-pointer"
                        >
                          <span className="truncate">{goalTitle}</span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                        <div className="flex items-baseline gap-2.5 mt-1">
                          <span
                            className="text-4xl sm:text-5xl font-semibold tracking-tight font-num tabular-nums"
                            data-testid="jar-total-usd"
                          >
                            {formatUsd(totalSavedUsd)}
                          </span>
                          <span className="text-sm text-white/65 font-num tabular-nums">
                            of {formatUsd(goalTargetUsd)}
                          </span>
                        </div>
                      </div>

                      <CircularProgressRing
                        fraction={ecosystem.jarFillFraction}
                        size={60}
                        strokeWidth={5.5}
                        trackColor="rgba(255,255,255,0.14)"
                        progressColor="#D8F36A"
                      >
                        <span className="font-num tabular-nums text-xs font-semibold text-[#D8F36A]">
                          {goalPct}%
                        </span>
                      </CircularProgressRing>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      <SavingsJarVisual
                        fraction={ecosystem.jarFillFraction}
                        size="hero"
                        theme="dark"
                        contributionKey={celebrationKey}
                        lastContributionUsd={lastContributionUsd}
                        contributionCount={winsCount}
                        onInspect={() => setJarSheetOpen(true)}
                      />

                      <div className="flex-1 w-full space-y-3">
                        <div className="p-4 rounded-2xl bg-white/8 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-xs text-white/65">Avoided est.</div>
                            <div className="text-xl font-semibold font-num tabular-nums text-[#7BD8B5] mt-0.5">
                              ~{formatUsd(winsCount * avgOrderUsd)}
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid="jar-inspect-toggle"
                            onClick={() => setJarSheetOpen(true)}
                            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/18 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer min-h-[34px]"
                          >
                            Details
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={openShieldPreview}
                            data-testid="preview-shield-btn"
                            className="py-2.5 px-3 rounded-2xl bg-[#FF705F] hover:bg-[#EB5E4D] text-white text-xs font-semibold cursor-pointer min-h-[42px] transition-colors"
                          >
                            Preview shield
                          </button>
                          <button
                            type="button"
                            onClick={openCravingReset}
                            className="py-2.5 px-3 rounded-2xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer min-h-[42px] inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Wind className="w-3.5 h-3.5" />
                            60s reset
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </RevealOnScroll>

                {/* 2. Keeper Sanctuary Scene */}
                <RevealOnScroll delayMs={40}>
                  <FinchKeeperScene
                    totalSavedUsd={totalSavedUsd}
                    goalTargetUsd={goalTargetUsd}
                    streak={state.streak}
                    goalTitle={goalTitle}
                    avgOrderUsd={avgOrderUsd}
                    celebrationKey={celebrationKey}
                    mood={keeperMood}
                    season={state.season}
                    onSeasonChange={(s: KeeperSeason) =>
                      onUpdateState((prev) => ({ ...prev, season: s }))
                    }
                    onMoodAction={(m) =>
                      setManualMood(m === "resting" ? "resting" : null)
                    }
                  />
                </RevealOnScroll>

                {/* 3. Protection Summary Card (Tapping Opens Dedicated Protection Screen) */}
                <RevealOnScroll delayMs={80}>
                  <div className="p-5 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setProtectionViewOpen(true)}
                      className="flex-1 flex items-center gap-3.5 text-left min-w-0 cursor-pointer"
                    >
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          protectionStatus.isActive
                            ? "bg-[#7BD8B5]/35 text-[#104935]"
                            : "bg-[#F7F6F2] text-[#777986]"
                        }`}
                      >
                        {protectionStatus.isActive ? (
                          <ShieldCheck className="w-5 h-5" />
                        ) : (
                          <Lock className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#191C2B] truncate">
                          {protectionStatus.badgeLabel}
                        </div>
                        <div className="text-xs text-[#777986] font-num tabular-nums truncate">
                          {state.protection.domains.length} sites · Cooldown{" "}
                          {state.protection.cooldown}
                        </div>
                      </div>
                    </button>

                    <ToggleSwitch
                      checked={state.protection.shieldEnabled}
                      onToggle={() =>
                        handleUpdateProtection({
                          shieldEnabled: !state.protection.shieldEnabled,
                        })
                      }
                      label="Toggle evening protection"
                      activeColor="#596CFF"
                    />
                  </div>
                </RevealOnScroll>

                {/* 4. Compact Weekly Activity Strip */}
                <RevealOnScroll delayMs={120}>
                  <div className="space-y-2">
                    <StravaActivityPanel
                      history={state.history}
                      avgOrderUsd={avgOrderUsd}
                      streak={state.streak}
                      bestStreak={state.bestStreak}
                      totalSavedUsd={totalSavedUsd}
                      goalPct={goalPct}
                      mode="compact"
                    />
                    <div className="flex justify-end px-1">
                      <button
                        type="button"
                        onClick={() => setActiveTab("activity")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#596CFF] hover:underline cursor-pointer min-h-[34px]"
                      >
                        See all activity
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </RevealOnScroll>
              </motion.div>
            )}

            {/* ACTIVITY TAB */}
            {activeTab === "activity" && (
              <motion.div
                key="tab-activity"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <StravaActivityPanel
                  history={state.history}
                  avgOrderUsd={avgOrderUsd}
                  streak={state.streak}
                  bestStreak={state.bestStreak}
                  totalSavedUsd={totalSavedUsd}
                  goalPct={goalPct}
                  mode="full"
                />

                <div className="p-6 rounded-[26px] bg-[#191C2B] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 trove-shadow-ink">
                  <div>
                    <div className="text-xs font-medium text-[#B9A7FF]">
                      Monthly recap
                    </div>
                    <div className="text-3xl font-semibold font-num tabular-nums mt-1">
                      {formatUsd(totalSavedUsd)}
                    </div>
                    <div className="text-xs text-white/70 mt-0.5">
                      {winsCount} calm evenings toward {goalTitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyRecap}
                    className="px-4 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[40px] cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedRecap ? "Copied" : "Copy recap"}
                  </button>
                </div>

                {/* History Timeline with Empty-State Recovery CTA */}
                <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-[#191C2B]">
                      History
                    </h2>
                    <div className="flex gap-1 p-1 rounded-full bg-[#F7F6F2] border border-[#E6E4DD]">
                      {(["all", "won", "intercepted"] as HistoryFilter[]).map(
                        (f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setHistoryFilter(f)}
                            className={`px-3 py-1 rounded-full text-xs font-medium capitalize cursor-pointer transition-colors min-h-[30px] ${
                              historyFilter === f
                                ? "bg-[#596CFF] text-white"
                                : "text-[#777986] hover:text-[#191C2B]"
                            }`}
                          >
                            {f}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {filteredHistory.length === 0 ? (
                    <div className="py-7 text-center space-y-3">
                      <p className="text-xs text-[#777986]">
                        No evening entries recorded yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => triggerContributionWin("First evening saved")}
                        className="px-4 py-2 rounded-full bg-[#596CFF] text-white text-xs font-semibold cursor-pointer min-h-[38px]"
                      >
                        Log +{formatUsd(avgOrderUsd)} win
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E6E4DD]">
                      {filteredHistory.map((item) => (
                        <div
                          key={item.id}
                          className="py-3 px-2 -mx-2 rounded-xl trove-hover-row flex items-center justify-between gap-4 text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                                item.status === "won"
                                  ? "bg-[#D8F36A] text-[#191C2B]"
                                  : "bg-[#FF705F]/20 text-[#B33122]"
                              }`}
                            >
                              {item.status === "won" ? (
                                <Check className="w-4 h-4" />
                              ) : (
                                <Shield className="w-4 h-4" />
                              )}
                            </div>
                            <div>
                              <div className="font-medium text-[#191C2B]">
                                {item.dateLabel}
                              </div>
                              <div className="text-xs text-[#777986] font-num tabular-nums">
                                {item.status === "won" ? "Saved" : "Unlocked"} ·{" "}
                                {item.shieldHits}x
                              </div>
                            </div>
                          </div>
                          <span
                            className={`font-num tabular-nums font-semibold ${
                              item.status === "won"
                                ? "text-[#191C2B]"
                                : "text-[#777986]"
                            }`}
                          >
                            {item.status === "won"
                              ? `+${formatUsd(item.savedUsd)}`
                              : "$0"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* GOALS TAB */}
            {activeTab === "goals" && (
              <motion.div
                key="tab-goals"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <GoalsStudio
                  goals={state.goals}
                  activeGoalId={activeGoal.id}
                  avgOrderUsd={avgOrderUsd}
                  ordersPerWeek={ordersPerWeek}
                  onSelectGoal={(id) =>
                    onUpdateState((prev) => ({ ...prev, activeGoalId: id }))
                  }
                  onCreateGoal={handleCreateGoal}
                  onUpdateGoal={handleUpdateGoal}
                  onDeleteGoal={handleDeleteGoal}
                />

                <SavingsCalculatorCard
                  goalTitle={goalTitle}
                  goalTargetUsd={goalTargetUsd}
                  ordersPerWeek={ordersPerWeek}
                  avgOrderUsd={avgOrderUsd}
                  onChangeOrdersPerWeek={(n) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      answers: { ...prev.answers, ordersPerWeek: n },
                    }))
                  }
                  onChangeAvgOrderUsd={(n) =>
                    onUpdateState((prev) => ({
                      ...prev,
                      answers: { ...prev.answers, avgOrderUsd: n },
                    }))
                  }
                />
              </motion.div>
            )}

            {/* PROFILE TAB */}
            {activeTab === "profile" && (
              <motion.div
                key="tab-profile"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                {/* Account & Plan Card */}
                <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[#596CFF]/12 text-[#596CFF] flex items-center justify-center shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#191C2B] truncate">
                          {state.subscription.email || "Local preview account"}
                        </div>
                        <div className="text-xs text-[#777986] capitalize">
                          Plan: {state.subscription.status}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSubscriptionSheetOpen(true)}
                      data-testid="open-manage-plan-btn"
                      className="px-3.5 py-2 rounded-full bg-[#F7F6F2] hover:bg-[#EFEDE6] text-xs font-semibold text-[#191C2B] cursor-pointer min-h-[38px] shrink-0"
                    >
                      Manage
                    </button>
                  </div>
                </div>

                {/* Protection & Habit Setup Navigation */}
                <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] divide-y divide-[#E6E4DD]">
                  <button
                    type="button"
                    onClick={() => setProtectionViewOpen(true)}
                    data-testid="profile-protection-row"
                    className="pb-3.5 w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 text-sm font-medium text-[#191C2B]">
                      <span className="w-9 h-9 rounded-xl bg-[#596CFF]/12 text-[#596CFF] flex items-center justify-center shrink-0">
                        <Shield className="w-4 h-4" />
                      </span>
                      <span>
                        <span className="block font-semibold">Evening protection</span>
                        <span className="block text-xs text-[#777986] font-num tabular-nums">
                          {protectionStatus.badgeLabel}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#777986]" />
                  </button>

                  <button
                    type="button"
                    onClick={onRetakeQuiz}
                    data-testid="retake-quiz-btn"
                    className="py-3.5 w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-3 text-sm font-medium text-[#191C2B]">
                      <span className="w-9 h-9 rounded-xl bg-[#F7F6F2] text-[#191C2B] flex items-center justify-center shrink-0">
                        <SlidersHorizontal className="w-4 h-4" />
                      </span>
                      <span>
                        <span className="block font-semibold">Habit quiz & schedule</span>
                        <span className="block text-xs text-[#777986]">
                          Update triggers, pace, or baseline
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#777986]" />
                  </button>

                  <div className="pt-3.5 flex items-center justify-between gap-4">
                    <label
                      htmlFor="profile-avg-order"
                      className="inline-flex items-center gap-3 text-sm font-medium text-[#191C2B]"
                    >
                      <span className="w-9 h-9 rounded-xl bg-[#F7F6F2] flex items-center justify-center shrink-0">
                        <DollarSign className="w-4 h-4 text-[#191C2B]" />
                      </span>
                      Order baseline
                    </label>
                    <input
                      id="profile-avg-order"
                      type="number"
                      min={5}
                      max={1000}
                      value={avgOrderUsd}
                      onChange={(e) =>
                        onUpdateState((prev) => ({
                          ...prev,
                          answers: {
                            ...prev.answers,
                            avgOrderUsd: Math.max(5, Number(e.target.value) || 5),
                          },
                        }))
                      }
                      className="w-24 px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm font-num tabular-nums text-right text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
                    />
                  </div>
                </div>

                {/* Notifications */}
                <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] divide-y divide-[#E6E4DD]">
                  <div className="pb-3 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-3 text-sm font-medium text-[#191C2B]">
                      <span className="w-9 h-9 rounded-xl bg-[#F7F6F2] flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4 text-[#191C2B]" />
                      </span>
                      Morning check-in (9:00 AM)
                    </span>
                    <ToggleSwitch
                      checked={state.protection.morningPush}
                      onToggle={() =>
                        handleUpdateProtection({
                          morningPush: !state.protection.morningPush,
                        })
                      }
                      label="Morning win check-in"
                      activeColor="#596CFF"
                    />
                  </div>

                  <div className="pt-3 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-3 text-sm font-medium text-[#191C2B]">
                      <span className="w-9 h-9 rounded-xl bg-[#F7F6F2] flex items-center justify-center shrink-0">
                        <Calendar className="w-4 h-4 text-[#191C2B]" />
                      </span>
                      Weekly recap
                    </span>
                    <ToggleSwitch
                      checked={state.protection.weeklyPush}
                      onToggle={() =>
                        handleUpdateProtection({
                          weeklyPush: !state.protection.weeklyPush,
                        })
                      }
                      label="Weekly recap"
                      activeColor="#596CFF"
                    />
                  </div>
                </div>

                {/* Privacy & Reset */}
                <div className="p-5 rounded-[26px] bg-[#F7F6F2] border border-[#E6E4DD] space-y-3 text-xs text-[#777986] leading-relaxed">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#191C2B]">
                    <ShieldCheck className="w-4 h-4 text-[#596CFF]" />
                    <span>Apple Screen Time privacy</span>
                  </div>
                  <p>
                    System app blocking on iPhone uses Apple&apos;s FamilyControls and ManagedSettings strictly on-device. No bank logins or transfers occur.
                  </p>
                  <div className="pt-1 flex items-center justify-between gap-3">
                    <span>Support: care@usetrove.app</span>
                    <button
                      type="button"
                      onClick={onResetApp}
                      className="font-semibold text-[#B33122] hover:underline cursor-pointer"
                    >
                      Reset onboarding
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Savings Jar Details Bottom Sheet */}
      <BottomSheet
        open={jarSheetOpen}
        onClose={() => setJarSheetOpen(false)}
        title={`${goalTitle} details`}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[#F7F6F2]">
            <div className="text-xs text-[#777986]">Saved in jar</div>
            <div className="text-2xl font-semibold font-num tabular-nums text-[#191C2B] mt-1">
              {formatUsd(totalSavedUsd)}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#7BD8B5]/25">
            <div className="text-xs text-[#104935]">Avoided est.</div>
            <div className="text-2xl font-semibold font-num tabular-nums text-[#104935] mt-1">
              ~{formatUsd(winsCount * avgOrderUsd)}
            </div>
          </div>
        </div>

        <p className="text-xs text-[#777986] leading-relaxed">
          Your jar tracks virtual goal progress from avoided purchases. No real money is moved from any bank account.
        </p>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#191C2B]">Milestones</div>
          <div className="grid grid-cols-2 gap-2.5">
            {milestones.map((m) => (
              <div
                key={m.percent}
                className={`p-3 rounded-2xl border text-xs ${
                  m.reached
                    ? "bg-[#D8F36A]/45 border-[#D8F36A] text-[#191C2B]"
                    : "bg-[#F7F6F2] border-[#E6E4DD] text-[#777986]"
                }`}
              >
                <div className="font-num tabular-nums font-semibold text-sm">
                  {m.percent}% {m.reached ? "· Done" : ""}
                </div>
                <div className="mt-0.5 font-num tabular-nums">
                  {formatUsd(m.targetUsd)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </BottomSheet>

      {/* Signature Interruption Preview Sheet (Opened on Demand) */}
      <BottomSheet
        open={shieldStage !== "closed"}
        onClose={() => {
          setShieldStage("closed");
          setWaitingSeconds(null);
        }}
        title={shieldStage === "reflect" ? "Calm pause" : "Evening shield"}
      >
        {shieldStage === "intercept" ? (
          <div
            className="space-y-5"
            data-testid="signature-interruption-panel"
          >
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-[#FF705F] font-semibold">
                Shield pause · DoorDash
              </span>
              <span className="text-[#777986]">Preview simulation</span>
            </div>

            <h3 className="text-2xl font-semibold tracking-tight leading-snug text-[#191C2B]">
              Keep {formatUsd(avgOrderUsd)} for {goalTitle}?
            </h3>

            <div className="p-4 rounded-2xl bg-[#F7F6F2] flex items-center gap-4">
              <SavingsJarVisual
                fraction={projectedWithContribution}
                size="sm"
                theme="light"
                contributionCount={winsCount + 1}
              />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#191C2B] font-num tabular-nums">
                  +{orderPct}% toward goal
                </div>
                <p className="text-xs text-[#777986]">
                  Grows your streak to {state.streak + 1} days.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <MagneticButton
                type="button"
                onClick={() => triggerContributionWin("Impulse resisted")}
                className="w-full py-3.5 px-5 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white font-semibold text-sm min-h-[48px] cursor-pointer"
              >
                Keep {formatUsd(avgOrderUsd)} in my jar
              </MagneticButton>
              <button
                type="button"
                onClick={() => {
                  setReflectSeconds(10);
                  setShieldStage("reflect");
                }}
                className="w-full py-3 px-5 rounded-full bg-[#D8F36A] hover:bg-[#CEE95A] text-[#191C2B] text-xs font-semibold transition-colors min-h-[42px] cursor-pointer"
              >
                10s calm pause
              </button>
              <button
                type="button"
                onClick={handleUnlockAttempt}
                className="w-full py-2.5 px-4 text-xs font-medium text-[#777986] hover:text-[#191C2B] transition-colors min-h-[38px] cursor-pointer"
              >
                {waitingSeconds === null
                  ? `Unlock 5 min (${overrideDelaySeconds(overrideCount)}s delay)`
                  : waitingSeconds > 0
                  ? `Pause ${waitingSeconds}s...`
                  : "Confirm 5-min unlock"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#596CFF]">Breathe</span>
              <span className="font-num tabular-nums text-[#777986]">
                {reflectSeconds}s
              </span>
            </div>
            <div className="py-4 flex flex-col items-center text-center">
              <motion.div
                animate={
                  prefersReduced
                    ? undefined
                    : { scale: reflectSeconds % 4 < 2 ? 1.07 : 0.94 }
                }
                transition={{ duration: 1, ease: "easeInOut" }}
                className="w-32 h-32 rounded-full bg-[#B9A7FF]/35 border-2 border-[#596CFF]/40 flex flex-col items-center justify-center"
              >
                <span className="text-xs font-medium text-[#191C2B]">
                  {reflectSeconds === 0 ? "Clear" : "Breathe"}
                </span>
                <span className="font-num tabular-nums text-2xl font-semibold text-[#191C2B] mt-0.5">
                  {reflectSeconds}s
                </span>
              </motion.div>
            </div>
            <div className="space-y-2">
              <MagneticButton
                type="button"
                onClick={() => triggerContributionWin("Calm pause")}
                className="w-full py-3.5 px-5 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white font-semibold text-sm min-h-[48px] cursor-pointer"
              >
                Skip order · Save {formatUsd(avgOrderUsd)}
              </MagneticButton>
              <button
                type="button"
                onClick={() => setShieldStage("intercept")}
                className="w-full py-2 text-xs font-medium text-[#777986] cursor-pointer min-h-[36px]"
              >
                Back
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* 60s Calm Reset Modal Sheet */}
      <BottomSheet
        open={cravingOpen}
        onClose={() => setCravingOpen(false)}
        title="60s calm reset"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#596CFF]">Guided breath</span>
            <span className="font-num tabular-nums text-[#777986]">
              {breathRemaining}s
            </span>
          </div>
          <div className="py-4 flex flex-col items-center justify-center">
            <motion.div
              animate={
                prefersReduced
                  ? undefined
                  : { scale: cyclePos < 8 ? 1.08 : 0.92 }
              }
              transition={{ duration: 1, ease: "easeInOut" }}
              className="w-36 h-36 rounded-full bg-[#7BD8B5]/35 border-2 border-[#7BD8B5] flex flex-col items-center justify-center"
            >
              <Wind className="w-5 h-5 text-[#104935] mb-1" />
              <span className="text-sm font-semibold text-[#191C2B]">
                {breathPhase}
              </span>
            </motion.div>
          </div>
          <MagneticButton
            type="button"
            onClick={() => triggerContributionWin("Reset win")}
            className="w-full py-3.5 px-5 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white font-semibold text-sm min-h-[48px] cursor-pointer"
          >
            Skip order · Save {formatUsd(avgOrderUsd)}
          </MagneticButton>
        </div>
      </BottomSheet>

      {/* Subscription Management Sheet Inside Profile */}
      <BottomSheet
        open={subscriptionSheetOpen}
        onClose={() => setSubscriptionSheetOpen(false)}
        title="Subscription & billing"
      >
        <ManagePortal
          initialToken={
            initialProfilePortalToken ?? state.subscription.portalToken
          }
          defaultEmail={state.subscription.email || state.answers.email}
          embedded
          onStatusChanged={(status) => {
            if (status === "canceled") {
              onUpdateState((prev) => ({
                ...prev,
                subscription: { ...prev.subscription, status: "canceled" },
              }));
            }
          }}
        />
      </BottomSheet>

      {/* Single Mobile-First 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="App navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="pointer-events-auto w-full max-w-md bg-[#FFFFFF]/95 backdrop-blur-md border border-[#E6E4DD] rounded-full p-1.5 shadow-[0_10px_30px_rgba(25,28,43,0.12)] grid grid-cols-4 gap-1">
          {(
            [
              ["home", "Home", Home],
              ["activity", "Activity", Activity],
              ["goals", "Goals", Target],
              ["profile", "Profile", User],
            ] as [AppTab, string, typeof Home][]
          ).map(([tab, label, Icon]) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => selectTab(tab)}
                className={`relative py-2 px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer min-h-[44px] ${
                  active ? "text-white" : "text-[#777986] hover:text-[#191C2B]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    transition={TROVE_SPRING}
                    className="absolute inset-0 rounded-full bg-[#596CFF]"
                  />
                )}
                <motion.span
                  animate={
                    active && !prefersReduced ? { scale: 1.08 } : { scale: 1 }
                  }
                  transition={TROVE_SPRING}
                  className="relative z-10 flex flex-col items-center gap-0.5"
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="leading-none whitespace-nowrap">
                    {label}
                  </span>
                </motion.span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
