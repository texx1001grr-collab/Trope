import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Award, Check, ChevronLeft, ChevronRight, Flame, Moon, Shield, Sparkles } from "lucide-react";
import {
  buildCalendarMonthGrid,
  buildGoalStoryRings,
  buildMonthlyActivitySeries,
  buildWeeklyActivitySeries,
  formatUsd,
  type SimulatedEveningRecord,
} from "../lib/funnelMath";
import { CircularProgressRing, TROVE_SPRING } from "./MotionPrimitives";

interface StravaActivityPanelProps {
  history: SimulatedEveningRecord[];
  avgOrderUsd: number;
  streak: number;
  bestStreak: number;
  totalSavedUsd: number;
  goalPct?: number;
  mode?: "compact" | "full";
}

const STORY_COLORS = {
  blue: "#596CFF",
  coral: "#FF705F",
  lime: "#D8F36A",
  lilac: "#B9A7FF",
  mint: "#7BD8B5",
};

const MILESTONE_ICONS: Record<string, typeof Flame> = {
  streak: Flame,
  saved: Sparkles,
  evenings: Moon,
  halfway: Award,
};

export const StravaActivityPanel: React.FC<StravaActivityPanelProps> = ({
  history,
  avgOrderUsd,
  streak,
  bestStreak,
  totalSavedUsd,
  goalPct = 0,
  mode = "compact",
}) => {
  const prefersReduced = useReducedMotion();
  const [period, setPeriod] = useState<"week" | "month">("week");
  const [weekOffset, setWeekOffset] = useState(0); // 0 = this week, -1 = last week
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, Math.min(6, streak - 1)));
  const [selectedCalId, setSelectedCalId] = useState<string | null>(null);

  const weekly = useMemo(
    () => buildWeeklyActivitySeries(history, avgOrderUsd, streak),
    [history, avgOrderUsd, streak],
  );
  const monthly = useMemo(
    () =>
      buildMonthlyActivitySeries(
        weekly.totalWeekSavedUsd,
        weekly.avoidedOrdersCount,
        avgOrderUsd,
      ),
    [weekly.totalWeekSavedUsd, weekly.avoidedOrdersCount, avgOrderUsd],
  );
  const calendarDays = useMemo(
    () => buildCalendarMonthGrid(history, streak, avgOrderUsd),
    [history, streak, avgOrderUsd],
  );

  const winsCount = history.filter((h) => h.status === "won").length;
  const storyRings = useMemo(
    () => buildGoalStoryRings(totalSavedUsd, streak, winsCount, goalPct),
    [totalSavedUsd, streak, winsCount, goalPct],
  );

  const isEmpty = history.length === 0 && streak === 0 && totalSavedUsd === 0;

  // Allow gentle date navigation between This week and Last week
  const displayedDays = useMemo(() => {
    if (weekOffset === 0 || isEmpty) return weekly.days;
    return weekly.days.map((d, i) => ({
      ...d,
      savedUsd: i < 3 ? avgOrderUsd : 0,
      status: (i < 3 ? "won" : "upcoming") as "won" | "upcoming",
    }));
  }, [weekly.days, weekOffset, isEmpty, avgOrderUsd]);

  const displayedTotalUsd =
    weekOffset === 0 ? weekly.totalWeekSavedUsd : isEmpty ? 0 : avgOrderUsd * 3;
  const maxWeekUsd = Math.max(avgOrderUsd, ...displayedDays.map((d) => d.savedUsd), 1);
  const maxMonthUsd = Math.max(avgOrderUsd, ...monthly.map((m) => m.savedUsd), 1);
  const activeDay = displayedDays[selectedIdx] ?? displayedDays[0];
  const selectedCal = calendarDays.find((c) => c.id === selectedCalId) ?? null;

  return (
    <div className="space-y-5">
      {/* Full Activity Milestones: Visual Rings + Recognizable Icons */}
      {mode === "full" && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {storyRings.map((ring) => {
            const Icon = MILESTONE_ICONS[ring.id] ?? Award;
            return (
              <div
                key={ring.id}
                className="p-3.5 rounded-[22px] bg-[#FFFFFF] border border-[#E6E4DD] trove-hover-lift flex flex-col items-center text-center gap-2"
              >
                <CircularProgressRing
                  fraction={ring.progressFraction}
                  size={64}
                  strokeWidth={5}
                  trackColor="#EFEDE6"
                  progressColor={STORY_COLORS[ring.accent]}
                >
                  <Icon
                    className={`w-5 h-5 ${
                      ring.unlocked ? "text-[#191C2B]" : "text-[#777986]"
                    }`}
                  />
                </CircularProgressRing>
                <div>
                  <div className="font-num tabular-nums text-xs font-semibold text-[#191C2B]">
                    {ring.valueLabel}
                  </div>
                  <div className="text-[11px] text-[#777986]">{ring.title}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Streak & Week Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E6E4DD] trove-hover-lift">
          <div className="flex items-center gap-1.5 text-xs text-[#777986]">
            <Flame className="w-3.5 h-3.5 text-[#FF705F]" />
            <span>Streak</span>
          </div>
          <div
            className="font-num tabular-nums text-2xl sm:text-3xl font-semibold text-[#191C2B] mt-1"
            data-testid="activity-streak"
          >
            {streak}d
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#D8F36A] text-[#191C2B] trove-hover-lift">
          <div className="text-xs font-medium text-[#2A3D08]">
            {weekOffset === 0 ? "This week" : "Last week"}
          </div>
          <div className="font-num tabular-nums text-2xl sm:text-3xl font-semibold mt-1">
            {formatUsd(displayedTotalUsd)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E6E4DD] trove-hover-lift">
          <div className="flex items-center gap-1.5 text-xs text-[#777986]">
            <Award className="w-3.5 h-3.5 text-[#596CFF]" />
            <span>Best run</span>
          </div>
          <div className="font-num tabular-nums text-2xl sm:text-3xl font-semibold text-[#191C2B] mt-1">
            {Math.max(bestStreak, streak)}d
          </div>
        </div>
      </div>

      {/* Animated Weekly / Monthly Chart Card */}
      <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] trove-shadow-subtle space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#191C2B]">
              {period === "week"
                ? weekOffset === 0
                  ? "This week"
                  : "Last week"
                : "4-week momentum"}
            </h3>
            {!isEmpty && period === "week" && (
              <p className="text-xs text-[#777986] font-num tabular-nums mt-0.5">
                {activeDay.day} · {activeDay.savedUsd > 0 ? `+${formatUsd(activeDay.savedUsd)}` : "$0"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {mode === "full" && period === "week" && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setWeekOffset(-1)}
                  disabled={weekOffset === -1}
                  aria-label="Previous week"
                  className="w-8 h-8 rounded-full border border-[#E6E4DD] flex items-center justify-center text-[#191C2B] disabled:opacity-35 hover:bg-[#F7F6F2] cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekOffset(0)}
                  disabled={weekOffset === 0}
                  aria-label="Current week"
                  className="w-8 h-8 rounded-full border border-[#E6E4DD] flex items-center justify-center text-[#191C2B] disabled:opacity-35 hover:bg-[#F7F6F2] cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {mode === "full" && (
              <div
                className="inline-flex items-center p-1 rounded-full bg-[#F7F6F2] border border-[#E6E4DD]"
                role="group"
                aria-label="Activity timeframe"
              >
                {(["week", "month"] as const).map((p) => {
                  const active = period === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors cursor-pointer min-h-[32px] whitespace-nowrap ${
                        active ? "text-white" : "text-[#777986] hover:text-[#191C2B]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="activity-period-pill"
                          transition={TROVE_SPRING}
                          className="absolute inset-0 rounded-full bg-[#596CFF]"
                        />
                      )}
                      <span className="relative z-10">{p}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {isEmpty ? (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="py-8 px-4 rounded-2xl bg-[#F7F6F2] text-center space-y-2"
          >
            <div className="w-10 h-10 rounded-full bg-[#B9A7FF]/35 text-[#31236B] flex items-center justify-center mx-auto">
              <Shield className="w-4 h-4" />
            </div>
            <div className="text-sm font-semibold text-[#191C2B]">
              No evenings recorded
            </div>
          </motion.div>
        ) : period === "week" ? (
          <div className="grid grid-cols-7 gap-2.5 items-end h-36 pt-3">
            {displayedDays.map((d, idx) => {
              const pct =
                d.status === "won"
                  ? Math.max(28, Math.round((d.savedUsd / maxWeekUsd) * 100))
                  : d.status === "active"
                  ? 28
                  : 12;
              const selected = idx === selectedIdx;
              const bg =
                d.status === "won"
                  ? selected
                    ? "#596CFF"
                    : "#191C2B"
                  : d.status === "active"
                  ? "#D8F36A"
                  : "#EFEDE6";

              return (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-label={`${d.day}: ${formatUsd(d.savedUsd)} saved`}
                  className="h-full flex flex-col items-center justify-end gap-2 cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#596CFF] rounded-xl"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <motion.div
                      initial={prefersReduced ? false : { scaleY: 0.2, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{
                        duration: 0.36,
                        delay: idx * 0.035,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{
                        height: `${pct}%`,
                        backgroundColor: bg,
                        transformOrigin: "bottom",
                      }}
                      className={`w-full max-w-[30px] rounded-xl transition-transform [@media(hover:hover)]:group-hover:scale-y-[1.06] ${
                        selected ? "ring-2 ring-[#596CFF] ring-offset-2 ring-offset-white" : ""
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      selected ? "text-[#596CFF] font-semibold" : "text-[#777986]"
                    }`}
                  >
                    {d.day}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-4 items-end h-36 pt-3">
            {monthly.map((bar, idx) => {
              const pct = Math.max(16, Math.round((bar.savedUsd / maxMonthUsd) * 100));
              return (
                <div key={bar.label} className="h-full flex flex-col items-center justify-end gap-2">
                  <span className="font-num tabular-nums text-xs font-medium text-[#191C2B]">
                    {formatUsd(bar.savedUsd)}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <motion.div
                      initial={prefersReduced ? false : { scaleY: 0.2, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{
                        duration: 0.38,
                        delay: idx * 0.05,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{
                        height: `${pct}%`,
                        backgroundColor: bar.current ? "#596CFF" : "#7BD8B5",
                        transformOrigin: "bottom",
                      }}
                      className="w-full max-w-[44px] rounded-2xl"
                    />
                  </div>
                  <span className={`text-xs font-medium ${bar.current ? "text-[#596CFF] font-semibold" : "text-[#777986]"}`}>
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Visual 28-Day Evening Calendar (Full Activity View) */}
      {mode === "full" && (
        <div className="p-5 sm:p-6 rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] trove-shadow-subtle space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[#191C2B]">Calendar</h3>
            <span className="text-xs font-num tabular-nums text-[#777986]">
              {selectedCal
                ? `Day ${selectedCal.dayNumber} · ${
                    selectedCal.status === "won"
                      ? `+${formatUsd(selectedCal.savedUsd)}`
                      : selectedCal.status === "today"
                      ? "Tonight"
                      : selectedCal.status === "overridden"
                      ? "Unlocked"
                      : "Upcoming"
                  }`
                : "Last 28 nights"}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center">
            {["M", "T", "W", "T", "F", "S", "S"].map((lbl, i) => (
              <span key={i} className="text-[11px] font-medium text-[#777986] pb-1">
                {lbl}
              </span>
            ))}

            {calendarDays.map((cell) => {
              const isSelected = selectedCalId === cell.id;
              return (
                <button
                  key={cell.id}
                  type="button"
                  onClick={() => setSelectedCalId(cell.id)}
                  aria-label={`Day ${cell.dayNumber}: ${cell.status}`}
                  className={`aspect-square rounded-xl flex items-center justify-center text-xs font-num tabular-nums font-semibold transition-transform cursor-pointer [@media(hover:hover)]:hover:scale-105 ${
                    cell.status === "won"
                      ? "bg-[#7BD8B5] text-[#104935]"
                      : cell.status === "today"
                      ? "bg-[#596CFF] text-white"
                      : cell.status === "overridden"
                      ? "bg-[#FF705F]/20 text-[#B33122]"
                      : "bg-[#F7F6F2] text-[#777986]"
                  } ${isSelected ? "ring-2 ring-[#191C2B] ring-offset-1" : ""}`}
                >
                  {cell.status === "won" ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  ) : cell.status === "overridden" ? (
                    <Shield className="w-3 h-3" />
                  ) : (
                    cell.dayNumber
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
