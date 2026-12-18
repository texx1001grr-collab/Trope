import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Home,
  Laptop,
  Pencil,
  Plane,
  Plus,
  Shield,
  Target,
  Trash2,
} from "lucide-react";
import {
  calculateGoalPace,
  formatUsd,
  inferGoalIcon,
  type GoalAccentToken,
  type GoalIconKind,
  type SavingsGoalItem,
} from "../lib/funnelMath";
import {
  AnimatedProgressBar,
  BottomSheet,
  CircularProgressRing,
  MagneticButton,
  TROVE_SPRING,
} from "./MotionPrimitives";

interface GoalsStudioProps {
  goals: SavingsGoalItem[];
  activeGoalId: string;
  avgOrderUsd: number;
  ordersPerWeek?: number;
  onSelectGoal: (id: string) => void;
  onCreateGoal: (goal: Omit<SavingsGoalItem, "id" | "savedUsd">) => void;
  onUpdateGoal: (
    id: string,
    patch: { title: string; targetUsd: number; accent: GoalAccentToken; icon: GoalIconKind },
  ) => void;
  onDeleteGoal: (id: string) => void;
}

const ACCENT_META: Record<
  GoalAccentToken,
  { label: string; color: string; bg: string; ink: string }
> = {
  electric: { label: "Blue", color: "#596CFF", bg: "#596CFF", ink: "#FFFFFF" },
  lime: { label: "Lime", color: "#D8F36A", bg: "#D8F36A", ink: "#191C2B" },
  coral: { label: "Coral", color: "#FF705F", bg: "#FF705F", ink: "#FFFFFF" },
  lilac: { label: "Lilac", color: "#B9A7FF", bg: "#B9A7FF", ink: "#191C2B" },
  mint: { label: "Mint", color: "#7BD8B5", bg: "#7BD8B5", ink: "#191C2B" },
};

const GOAL_ICONS: { id: GoalIconKind; label: string; Icon: typeof Plane }[] = [
  { id: "travel", label: "Trip", Icon: Plane },
  { id: "shield", label: "Safety", Icon: Shield },
  { id: "camera", label: "Gear", Icon: Camera },
  { id: "laptop", label: "Tech", Icon: Laptop },
  { id: "home", label: "Home", Icon: Home },
  { id: "target", label: "Goal", Icon: Target },
];

const QUICK_IDEAS = [
  { title: "Japan Trip", target: 2000, icon: "travel" as GoalIconKind },
  { title: "Emergency Cushion", target: 1500, icon: "shield" as GoalIconKind },
  { title: "Camera lens", target: 850, icon: "camera" as GoalIconKind },
  { title: "New MacBook", target: 1800, icon: "laptop" as GoalIconKind },
];

function GoalGlyph({
  icon,
  className = "w-5 h-5",
}: {
  icon: GoalIconKind;
  className?: string;
}) {
  const entry = GOAL_ICONS.find((i) => i.id === icon) ?? GOAL_ICONS[5];
  const IconComp = entry.Icon;
  return <IconComp className={className} />;
}

export const GoalsStudio: React.FC<GoalsStudioProps> = ({
  goals,
  activeGoalId,
  avgOrderUsd,
  ordersPerWeek = 3,
  onSelectGoal,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
}) => {
  const prefersReduced = useReducedMotion();
  const [sheetMode, setSheetMode] = useState<"closed" | "create" | "edit">("closed");
  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState("");
  const [targetInput, setTargetInput] = useState(1000);
  const [accentInput, setAccentInput] = useState<GoalAccentToken>("electric");
  const [iconInput, setIconInput] = useState<GoalIconKind>("target");
  const [iconManual, setIconManual] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeGoal = goals.find((g) => g.id === activeGoalId) ?? goals[0];
  const activePace = calculateGoalPace(activeGoal, ordersPerWeek, avgOrderUsd);
  const activeColor = ACCENT_META[activeGoal.accent].color;
  const activeIcon = activeGoal.icon ?? inferGoalIcon(activeGoal.title);

  const openCreateSheet = () => {
    setFormError(null);
    setCreateStep(1);
    setTitleInput("");
    setTargetInput(1200);
    setAccentInput("electric");
    setIconInput("target");
    setIconManual(false);
    setEditingId(null);
    setSheetMode("create");
  };

  const openEditSheet = (goal: SavingsGoalItem) => {
    setFormError(null);
    setCreateStep(2);
    setTitleInput(goal.title);
    setTargetInput(goal.targetUsd);
    setAccentInput(goal.accent);
    setIconInput(goal.icon ?? inferGoalIcon(goal.title));
    setIconManual(true);
    setEditingId(goal.id);
    setSheetMode("edit");
  };

  const handleNextCreateStep = () => {
    const cleaned = titleInput.trim();
    if (!cleaned) {
      setFormError("Enter a goal name.");
      return;
    }
    setFormError(null);
    if (!iconManual) {
      setIconInput(inferGoalIcon(cleaned));
    }
    setCreateStep(2);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = titleInput.trim();
    if (!cleaned) {
      setFormError("Enter a goal name.");
      return;
    }
    if (!Number.isFinite(targetInput) || targetInput < 50) {
      setFormError("Target must be at least $50.");
      return;
    }
    if (sheetMode === "create") {
      onCreateGoal({
        title: cleaned,
        targetUsd: Math.round(targetInput),
        accent: accentInput,
        icon: iconInput,
      });
    } else if (sheetMode === "edit" && editingId) {
      onUpdateGoal(editingId, {
        title: cleaned,
        targetUsd: Math.round(targetInput),
        accent: accentInput,
        icon: iconInput,
      });
    }
    setSheetMode("closed");
  };

  return (
    <div className="space-y-5">
      {/* Spotlight Active Goal Card */}
      <div className="rounded-[28px] bg-[#191C2B] text-white p-6 trove-shadow-ink space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: activeColor,
                color: ACCENT_META[activeGoal.accent].ink,
              }}
            >
              <GoalGlyph icon={activeIcon} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-2xl font-semibold tracking-tight truncate">
                {activeGoal.title}
              </h2>
              <p className="text-xs text-white/65 font-num tabular-nums">
                {activePace.weeksLeft === 0
                  ? "Goal reached"
                  : `~${activePace.weeksLeft} wks at current pace`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openEditSheet(activeGoal)}
              aria-label={`Edit ${activeGoal.title}`}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <MagneticButton
              type="button"
              onClick={openCreateSheet}
              className="px-3.5 py-2 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white text-xs font-semibold inline-flex items-center gap-1.5 min-h-[36px] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New goal
            </MagneticButton>
          </div>
        </div>

        <div className="flex items-center gap-5">
          <CircularProgressRing
            fraction={activePace.progressPct / 100}
            size={80}
            strokeWidth={7}
            trackColor="rgba(255,255,255,0.14)"
            progressColor={activeColor === "#596CFF" ? "#D8F36A" : activeColor}
          >
            <span className="font-num tabular-nums text-base font-semibold text-white">
              {activePace.progressPct}%
            </span>
          </CircularProgressRing>

          <div className="flex-1 space-y-2">
            <div className="flex items-baseline gap-2">
              <span className="font-num tabular-nums text-3xl font-semibold">
                {formatUsd(activeGoal.savedUsd)}
              </span>
              <span className="text-xs text-white/65 font-num tabular-nums">
                / {formatUsd(activeGoal.targetUsd)}
              </span>
            </div>
            <AnimatedProgressBar
              fraction={activePace.progressPct / 100}
              color={activeColor === "#596CFF" ? "#D8F36A" : activeColor}
              trackColor="rgba(255,255,255,0.14)"
              heightClass="h-2"
            />
          </div>
        </div>
      </div>

      {/* Visual Goals List */}
      <div className="space-y-2.5">
        {goals.map((goal) => {
          const isSelected = goal.id === activeGoal.id;
          const pace = calculateGoalPace(goal, ordersPerWeek, avgOrderUsd);
          const meta = ACCENT_META[goal.accent];
          const gIcon = goal.icon ?? inferGoalIcon(goal.title);

          return (
            <motion.div
              key={goal.id}
              layout={!prefersReduced}
              transition={TROVE_SPRING}
              className={`group p-4 rounded-2xl border trove-hover-lift transition-colors flex items-center justify-between gap-4 ${
                isSelected
                  ? "bg-[#FFFFFF] border-[#596CFF] ring-1 ring-[#596CFF]"
                  : "bg-[#FFFFFF] border-[#E6E4DD]"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectGoal(goal.id)}
                className="flex-1 flex items-center gap-3.5 text-left cursor-pointer min-w-0"
              >
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isSelected ? meta.color : "#F7F6F2",
                    color: isSelected ? meta.ink : "#191C2B",
                  }}
                >
                  <GoalGlyph icon={gIcon} className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#191C2B] truncate">
                      {goal.title}
                    </span>
                    <span className="font-num tabular-nums text-xs font-semibold text-[#596CFF] shrink-0">
                      {pace.progressPct}%
                    </span>
                  </div>
                  <AnimatedProgressBar
                    fraction={pace.progressPct / 100}
                    color={meta.color}
                    trackColor="#EFEDE6"
                    heightClass="h-1.5"
                  />
                  <div className="text-xs text-[#777986] font-num tabular-nums">
                    {formatUsd(goal.savedUsd)} / {formatUsd(goal.targetUsd)}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0 trove-hover-actions">
                <button
                  type="button"
                  onClick={() => openEditSheet(goal)}
                  aria-label={`Edit ${goal.title}`}
                  className="w-9 h-9 rounded-full hover:bg-[#F7F6F2] flex items-center justify-center text-[#777986] hover:text-[#191C2B] cursor-pointer transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {goals.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(goal.id)}
                    aria-label={`Delete ${goal.title}`}
                    className="w-9 h-9 rounded-full hover:bg-[#FF705F]/15 flex items-center justify-center text-[#777986] hover:text-[#B33122] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Short 2-Step Guided Goal Sheet */}
      <BottomSheet
        open={sheetMode !== "closed"}
        onClose={() => setSheetMode("closed")}
        title={sheetMode === "create" ? "New goal" : "Edit goal"}
      >
        {sheetMode === "create" && createStep === 1 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-6 gap-2" role="group" aria-label="Goal icon">
              {GOAL_ICONS.map(({ id, label, Icon }) => {
                const active = iconInput === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setIconInput(id);
                      setIconManual(true);
                    }}
                    aria-label={label}
                    aria-pressed={active}
                    className={`h-11 rounded-2xl flex items-center justify-center cursor-pointer transition-colors ${
                      active
                        ? "bg-[#596CFF] text-white"
                        : "bg-[#F7F6F2] text-[#191C2B] hover:bg-[#EFEDE6]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="goal-sheet-title"
                className="block text-xs font-medium text-[#777986] mb-1.5"
              >
                Goal name
              </label>
              <input
                id="goal-sheet-title"
                type="text"
                value={titleInput}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitleInput(next);
                  if (!iconManual) {
                    setIconInput(inferGoalIcon(next));
                  }
                }}
                placeholder="e.g. Camera lens"
                className="w-full px-4 py-3 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea.title}
                  type="button"
                  onClick={() => {
                    setTitleInput(idea.title);
                    setTargetInput(idea.target);
                    setIconInput(idea.icon);
                    setIconManual(true);
                    setFormError(null);
                  }}
                  className="px-3 py-2.5 rounded-xl bg-[#F7F6F2] hover:bg-[#EFEDE6] text-left text-xs font-medium text-[#191C2B] cursor-pointer transition-colors truncate"
                >
                  {idea.title}
                </button>
              ))}
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#D93E30]" role="alert">
                {formError}
              </p>
            )}

            <div className="pt-2 flex gap-2.5">
              <button
                type="button"
                onClick={() => setSheetMode("closed")}
                className="flex-1 py-3 rounded-xl border border-[#E6E4DD] text-sm font-medium text-[#191C2B] hover:bg-[#F7F6F2] cursor-pointer min-h-[44px]"
              >
                Cancel
              </button>
              <MagneticButton
                type="button"
                onClick={handleNextCreateStep}
                className="flex-1 py-3 rounded-xl bg-[#596CFF] hover:bg-[#4558EB] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {sheetMode === "edit" && (
              <div className="grid grid-cols-6 gap-2" role="group" aria-label="Goal icon">
                {GOAL_ICONS.map(({ id, label, Icon }) => {
                  const active = iconInput === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setIconInput(id)}
                      aria-label={label}
                      aria-pressed={active}
                      className={`h-11 rounded-2xl flex items-center justify-center cursor-pointer transition-colors ${
                        active
                          ? "bg-[#596CFF] text-white"
                          : "bg-[#F7F6F2] text-[#191C2B] hover:bg-[#EFEDE6]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            )}

            {sheetMode === "edit" && (
              <div>
                <label
                  htmlFor="goal-sheet-title"
                  className="block text-xs font-medium text-[#777986] mb-1.5"
                >
                  Goal name
                </label>
                <input
                  id="goal-sheet-title"
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="goal-sheet-target"
                className="block text-xs font-medium text-[#777986] mb-1.5"
              >
                Target amount (USD)
              </label>
              <input
                id="goal-sheet-target"
                type="number"
                min={50}
                max={250000}
                value={targetInput}
                onChange={(e) => setTargetInput(Number(e.target.value) || 0)}
                className="w-full px-4 py-3 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm font-num tabular-nums text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-[#777986] mb-2">
                Accent
              </span>
              <div className="flex items-center gap-2.5">
                {(Object.keys(ACCENT_META) as GoalAccentToken[]).map((key) => {
                  const selected = accentInput === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAccentInput(key)}
                      aria-label={`Select ${ACCENT_META[key].label} accent`}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                        selected ? "scale-110 ring-2 ring-[#191C2B] ring-offset-2" : ""
                      }`}
                      style={{ backgroundColor: ACCENT_META[key].color }}
                    >
                      {selected && (
                        <Check
                          className="w-4 h-4"
                          style={{ color: ACCENT_META[key].ink }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#D93E30]" role="alert">
                {formError}
              </p>
            )}

            <div className="pt-2 flex gap-2.5">
              {sheetMode === "create" ? (
                <button
                  type="button"
                  onClick={() => setCreateStep(1)}
                  className="flex-1 py-3 rounded-xl border border-[#E6E4DD] text-sm font-medium text-[#191C2B] hover:bg-[#F7F6F2] inline-flex items-center justify-center gap-1.5 cursor-pointer min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSheetMode("closed")}
                  className="flex-1 py-3 rounded-xl border border-[#E6E4DD] text-sm font-medium text-[#191C2B] hover:bg-[#F7F6F2] cursor-pointer min-h-[44px]"
                >
                  Cancel
                </button>
              )}
              <MagneticButton
                type="submit"
                className="flex-1 py-3 rounded-xl bg-[#596CFF] hover:bg-[#4558EB] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
              >
                Save goal
              </MagneticButton>
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
};
