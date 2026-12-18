import React, { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Home,
  Laptop,
  Layers,
  Lock,
  Plane,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Utensils,
} from "lucide-react";
import { AnimatedCounter } from "./AnimatedCounter";
import {
  CircularProgressRing,
  MagneticButton,
  SavingsJarVisual,
  TROVE_SPRING,
} from "./MotionPrimitives";
import {
  calculateLossProjection,
  formatUsd,
  formatWindowRangeLabel,
  getFirstAnnualBillingDate,
  isValidEmail,
  type ImpulseCategory,
  type PermissionMode,
  type QuizAnswers,
} from "../lib/funnelMath";
import type { SubscriptionState } from "../lib/troveStore";

interface OnboardingFlowProps {
  mode: "first_launch" | "retake";
  answers: QuizAnswers;
  permissionMode: PermissionMode;
  onChangeAnswers: (updater: (prev: QuizAnswers) => QuizAnswers) => void;
  onChangePermissionMode: (mode: PermissionMode) => void;
  onTrialActivated: (sub: SubscriptionState) => void;
  onComplete: () => void;
  onOpenManagePortal: () => void;
  onCancelRetake?: () => void;
}

const CATEGORY_OPTIONS: {
  id: ImpulseCategory;
  label: string;
  examples: string;
  Icon: typeof Utensils;
}[] = [
  {
    id: "food_delivery",
    label: "Late-night food delivery",
    examples: "DoorDash, Uber Eats, Grubhub",
    Icon: Utensils,
  },
  {
    id: "late_night_shopping",
    label: "Late-night shopping",
    examples: "Amazon, Shein, Temu",
    Icon: ShoppingBag,
  },
  {
    id: "both",
    label: "Both delivery & shopping",
    examples: "Food apps and retail checkouts",
    Icon: Layers,
  },
];

const WINDOW_PRESETS = [
  {
    label: "7:30 PM – 12:30 AM",
    start: "19:30:00",
    end: "00:30:00",
    tag: "Recommended",
  },
  {
    label: "8:30 PM – 1:30 AM",
    start: "20:30:00",
    end: "01:30:00",
    tag: "Late night",
  },
  {
    label: "6:00 PM – 11:00 PM",
    start: "18:00:00",
    end: "23:00:00",
    tag: "Early evening",
  },
];

const GOAL_IDEAS = [
  { title: "Japan Trip", target: 2000, Icon: Plane },
  { title: "Emergency Cushion", target: 1500, Icon: Shield },
  { title: "New MacBook", target: 1800, Icon: Laptop },
  { title: "Weekend Cabin", target: 900, Icon: Home },
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  mode,
  answers,
  permissionMode,
  onChangeAnswers,
  onChangePermissionMode,
  onTrialActivated,
  onComplete,
  onOpenManagePortal,
  onCancelRetake,
}) => {
  const prefersReduced = useReducedMotion();
  // Retake mode jumps directly to Screen 2 (Triggers) and skips Account/Trial step
  const [step, setStep] = useState<number>(mode === "retake" ? 2 : 1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [trialConfirmed, setTrialConfirmed] = useState(false);

  const projection = calculateLossProjection(
    answers.ordersPerWeek,
    answers.avgOrderUsd,
    answers.goalTargetUsd,
  );
  const firstAnnualDate = getFirstAnnualBillingDate();
  const formattedBillingDate = firstAnnualDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const monthlyFillFraction = Math.min(
    1,
    projection.monthlyLeakUsd / Math.max(50, answers.goalTargetUsd),
  );

  const goToNext = () => {
    setErrorMsg(null);
    if (step === 4) {
      if (!answers.goalTitle.trim()) {
        setErrorMsg("Enter a goal name.");
        return;
      }
      if (!Number.isFinite(answers.goalTargetUsd) || answers.goalTargetUsd < 50) {
        setErrorMsg("Enter a goal target of at least $50.");
        return;
      }
    }
    if (step === 5 && mode === "retake") {
      // Skip billing in retake mode; go directly to protection schedule confirmation
      setStep(7);
      return;
    }
    if (step === 7) {
      onComplete();
      return;
    }
    setStep((s) => Math.min(7, s + 1));
  };

  const goBack = () => {
    setErrorMsg(null);
    if (step === 7 && mode === "retake") {
      setStep(5);
      return;
    }
    if (step === 2 && mode === "retake" && onCancelRetake) {
      onCancelRetake();
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isValidEmail(answers.email)) {
      setErrorMsg("Enter a valid email address.");
      return;
    }
    setSubmittingCheckout(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answers),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to activate trial");
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      onTrialActivated({
        status: "trial",
        email: answers.email.trim().toLowerCase(),
        portalToken: data.portalToken ?? null,
        deepLinkUrl: data.deepLinkUrl ?? null,
        firstAnnualBillingDate: data.firstAnnualBillingDate ?? formattedBillingDate,
      });
      setTrialConfirmed(true);
      setStep(7);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Trial activation failed");
    } finally {
      setSubmittingCheckout(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F7F6F2] text-[#191C2B] flex flex-col justify-between px-4 py-6 sm:py-10"
      data-testid="onboarding-flow"
    >
      {/* Top Progress Header */}
      <div className="w-full max-w-lg mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#191C2B] text-[#D8F36A] flex items-center justify-center text-xs font-bold">
              T
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#191C2B]">
              {mode === "retake" ? "Update plan & habits" : "Trove"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {mode === "first_launch" && step === 1 && (
              <button
                type="button"
                onClick={onOpenManagePortal}
                className="text-xs font-medium text-[#777986] hover:text-[#191C2B] cursor-pointer min-h-[36px] px-2"
              >
                Manage plan
              </button>
            )}
            {mode === "retake" && onCancelRetake && (
              <button
                type="button"
                onClick={onCancelRetake}
                className="text-xs font-semibold text-[#596CFF] hover:underline cursor-pointer min-h-[36px] px-2"
              >
                Close
              </button>
            )}
            <span className="text-xs font-num tabular-nums font-semibold text-[#777986]">
              {step} / 7
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                idx < step
                  ? "bg-[#191C2B]"
                  : idx === step
                  ? "bg-[#596CFF]"
                  : "bg-[#E6E4DD]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Centered Mobile-First Card */}
      <div className="w-full max-w-lg mx-auto my-auto py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={`onboard-step-${step}`}
            initial={prefersReduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="bg-[#FFFFFF] border border-[#E6E4DD] rounded-[28px] p-6 sm:p-8 trove-shadow-subtle space-y-6"
          >
            {/* SCREEN 1 — Welcome */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="rounded-[24px] bg-[#191C2B] text-white p-6 flex items-center justify-between gap-4 trove-shadow-ink">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D8F36A]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Evening habit companion
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-tight text-balance">
                      Pause impulse orders. Fill your goal jar.
                    </h1>
                  </div>
                  <div className="shrink-0">
                    <SavingsJarVisual fraction={0.35} size="sm" theme="dark" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 rounded-2xl bg-[#F7F6F2]">
                    <ShieldCheck className="w-4 h-4 text-[#596CFF] mx-auto mb-1" />
                    <div className="text-xs font-semibold text-[#191C2B]">Shield</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F7F6F2]">
                    <Sparkles className="w-4 h-4 text-[#104935] mx-auto mb-1" />
                    <div className="text-xs font-semibold text-[#191C2B]">Keeper</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F7F6F2]">
                    <Plane className="w-4 h-4 text-[#B33122] mx-auto mb-1" />
                    <div className="text-xs font-semibold text-[#191C2B]">Goals</div>
                  </div>
                </div>

                <MagneticButton
                  type="button"
                  data-testid="onboarding-get-started"
                  onClick={() => setStep(2)}
                  className="w-full py-4 px-6 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white text-base font-semibold inline-flex items-center justify-center gap-2 min-h-[52px] cursor-pointer"
                >
                  Get started
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
              </div>
            )}

            {/* SCREEN 2 — Evening Triggers */}
            {step === 2 && (
              <div className="space-y-5">
                <h2 className="text-2xl font-semibold tracking-tight text-[#191C2B] text-balance">
                  What tempts you after dark?
                </h2>

                <div className="space-y-2.5">
                  {CATEGORY_OPTIONS.map(({ id, label, examples, Icon }) => {
                    const active = answers.impulseCategory === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          onChangeAnswers((p) => ({ ...p, impulseCategory: id }))
                        }
                        className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 min-h-[68px] cursor-pointer active:scale-[0.99] ${
                          active
                            ? "border-[#596CFF] bg-[#596CFF]/8"
                            : "border-[#E6E4DD] bg-[#FFFFFF] hover:bg-[#F7F6F2]"
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                              active
                                ? "bg-[#596CFF] text-white"
                                : "bg-[#F7F6F2] text-[#191C2B]"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-semibold text-[#191C2B]">
                              {label}
                            </div>
                            <div className="text-xs text-[#777986] truncate">{examples}</div>
                          </div>
                        </div>

                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            active
                              ? "border-[#596CFF] bg-[#596CFF] text-white"
                              : "border-[#E6E4DD]"
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SCREEN 3 — Spending Patterns */}
            {step === 3 && (
              <div className="space-y-6">
                <h2 className="text-2xl font-semibold tracking-tight text-[#191C2B] text-balance">
                  Your typical evening orders
                </h2>

                <div className="space-y-5">
                  <div className="p-4 rounded-2xl bg-[#F7F6F2] space-y-3">
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="onboard-orders" className="text-xs font-medium text-[#777986]">
                        Orders per week
                      </label>
                      <span className="text-2xl font-semibold font-num tabular-nums text-[#191C2B]">
                        {answers.ordersPerWeek}x
                      </span>
                    </div>
                    <input
                      id="onboard-orders"
                      type="range"
                      min={1}
                      max={14}
                      step={1}
                      value={answers.ordersPerWeek}
                      onChange={(e) =>
                        onChangeAnswers((p) => ({
                          ...p,
                          ordersPerWeek: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#596CFF] h-2 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-num tabular-nums text-[#777986]">
                      <span>1 / wk</span>
                      <span>7 / wk</span>
                      <span>14 / wk</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F7F6F2] space-y-3">
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="onboard-avg" className="text-xs font-medium text-[#777986]">
                        Average order total
                      </label>
                      <span className="text-2xl font-semibold font-num tabular-nums text-[#191C2B]">
                        {formatUsd(answers.avgOrderUsd)}
                      </span>
                    </div>
                    <input
                      id="onboard-avg"
                      type="range"
                      min={15}
                      max={120}
                      step={1}
                      value={answers.avgOrderUsd}
                      onChange={(e) =>
                        onChangeAnswers((p) => ({
                          ...p,
                          avgOrderUsd: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#596CFF] h-2 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-num tabular-nums text-[#777986]">
                      <span>$15</span>
                      <span>$50</span>
                      <span>$120</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SCREEN 4 — Savings Motivation */}
            {step === 4 && (
              <div className="space-y-5">
                <h2 className="text-2xl font-semibold tracking-tight text-[#191C2B] text-balance">
                  What should those savings fund?
                </h2>

                <div className="grid grid-cols-2 gap-2">
                  {GOAL_IDEAS.map(({ title, target, Icon }) => {
                    const active = answers.goalTitle === title;
                    return (
                      <button
                        key={title}
                        type="button"
                        onClick={() =>
                          onChangeAnswers((p) => ({
                            ...p,
                            goalTitle: title,
                            goalTargetUsd: target,
                          }))
                        }
                        className={`p-3 rounded-2xl border text-left text-xs font-semibold flex items-center gap-2 min-h-[46px] cursor-pointer transition-colors ${
                          active
                            ? "border-[#596CFF] bg-[#596CFF]/10 text-[#596CFF]"
                            : "border-[#E6E4DD] bg-[#F7F6F2] hover:bg-[#EFEDE6] text-[#191C2B]"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{title}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="onboard-goal-title"
                      className="block text-xs font-medium text-[#777986] mb-1.5"
                    >
                      Goal name
                    </label>
                    <input
                      id="onboard-goal-title"
                      type="text"
                      value={answers.goalTitle}
                      onChange={(e) =>
                        onChangeAnswers((p) => ({ ...p, goalTitle: e.target.value }))
                      }
                      placeholder="e.g. Japan Trip"
                      className="w-full px-3.5 py-3 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onboard-goal-target"
                      className="block text-xs font-medium text-[#777986] mb-1.5"
                    >
                      Target (USD)
                    </label>
                    <input
                      id="onboard-goal-target"
                      type="number"
                      min={50}
                      max={250000}
                      value={answers.goalTargetUsd}
                      onChange={(e) =>
                        onChangeAnswers((p) => ({
                          ...p,
                          goalTargetUsd: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full px-3.5 py-3 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm font-num tabular-nums text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SCREEN 5 — Personalized Savings Forecast (Integrated Calculator) */}
            {step === 5 && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#191C2B]">
                    Your savings forecast
                  </h2>
                  <span className="text-xs font-semibold text-[#596CFF] font-num tabular-nums">
                    +{projection.singleOrderGoalSharePct}% / night
                  </span>
                </div>

                <div className="rounded-[24px] bg-[#191C2B] text-white p-5 space-y-5">
                  <div className="flex items-center gap-4">
                    <SavingsJarVisual fraction={monthlyFillFraction} size="sm" theme="dark" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-[#7BD8B5] font-medium truncate">
                        {answers.goalTitle || "Your goal"}
                      </div>
                      <div
                        className="text-3xl font-semibold font-num tabular-nums mt-0.5"
                        data-testid="forecast-annual-amount"
                      >
                        <AnimatedCounter value={projection.annualLeakUsd} mode="usd" durationMs={380} />
                        <span className="text-sm font-normal text-white/65"> / yr</span>
                      </div>
                      <div className="text-xs text-white/75 font-num tabular-nums mt-0.5">
                        ~{projection.monthsToGoal} months to reach {formatUsd(answers.goalTargetUsd)}
                      </div>
                    </div>
                    <CircularProgressRing
                      fraction={monthlyFillFraction}
                      size={56}
                      strokeWidth={5}
                      trackColor="rgba(255,255,255,0.14)"
                      progressColor="#D8F36A"
                    >
                      <span className="text-[11px] font-semibold font-num tabular-nums text-[#D8F36A]">
                        {Math.round(monthlyFillFraction * 100)}%
                      </span>
                    </CircularProgressRing>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/12 text-center">
                    <div>
                      <div className="text-[11px] text-white/60">Weekly</div>
                      <div className="text-sm font-semibold font-num tabular-nums text-white mt-0.5">
                        {formatUsd(projection.weeklyLeakUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/60">Monthly</div>
                      <div className="text-sm font-semibold font-num tabular-nums text-[#D8F36A] mt-0.5">
                        {formatUsd(projection.monthlyLeakUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/60">Annual</div>
                      <div className="text-sm font-semibold font-num tabular-nums text-[#FF705F] mt-0.5">
                        {formatUsd(projection.annualLeakUsd)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Calculator Tuning */}
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="calc-step-orders" className="text-[#777986]">
                        Adjust weekly orders
                      </label>
                      <span className="font-semibold font-num tabular-nums text-[#191C2B]">
                        {answers.ordersPerWeek}x / wk
                      </span>
                    </div>
                    <input
                      id="calc-step-orders"
                      type="range"
                      min={1}
                      max={14}
                      value={answers.ordersPerWeek}
                      onChange={(e) =>
                        onChangeAnswers((p) => ({ ...p, ordersPerWeek: Number(e.target.value) }))
                      }
                      className="w-full accent-[#596CFF] h-1.5 cursor-pointer"
                    />
                  </div>
                  <p className="text-[11px] text-[#777986]">
                    Projection = orders × avg order × 52 weeks. Virtual jar tracking only — no bank access.
                  </p>
                </div>
              </div>
            )}

            {/* SCREEN 6 — Account & Trial Setup */}
            {step === 6 && (
              <form onSubmit={handleCheckoutSubmit} className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#191C2B]">
                    Activate 7-day trial
                  </h2>
                  <Lock className="w-5 h-5 text-[#596CFF] shrink-0" />
                </div>

                <div className="p-4 rounded-2xl bg-[#F7F6F2] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#191C2B]">Today (7 days full access)</span>
                    <span className="font-num tabular-nums font-semibold text-sm text-[#191C2B]">
                      $1.00
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#777986]">
                    <span>Day 5 reminder</span>
                    <span className="font-medium text-[#191C2B]">48h notice</span>
                  </div>
                  <div className="flex items-center justify-between text-[#777986]">
                    <span>First renewal ({formattedBillingDate})</span>
                    <span className="font-num tabular-nums font-medium text-[#191C2B]">
                      $79.99 / year
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onboard-email"
                    className="block text-xs font-medium text-[#777986] mb-1.5"
                  >
                    Account email
                  </label>
                  <input
                    id="onboard-email"
                    type="email"
                    required
                    value={answers.email}
                    onChange={(e) =>
                      onChangeAnswers((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-[#E6E4DD] bg-[#F7F6F2] text-sm text-[#191C2B] focus:outline-none focus:border-[#596CFF]"
                  />
                </div>

                <MagneticButton
                  type="submit"
                  disabled={submittingCheckout}
                  loading={submittingCheckout}
                  className="w-full py-3.5 px-6 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white text-sm font-semibold min-h-[48px] cursor-pointer"
                >
                  {submittingCheckout ? "Activating trial..." : "Pay $1.00 & continue"}
                </MagneticButton>

                <div className="flex items-center justify-between gap-2 text-xs text-[#777986]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#596CFF]" />
                    30-day guarantee
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep(7);
                    }}
                    className="font-semibold text-[#191C2B] hover:text-[#596CFF] cursor-pointer py-1"
                  >
                    Skip to local preview
                  </button>
                </div>
              </form>
            )}

            {/* SCREEN 7 — Protection Setup */}
            {step === 7 && (
              <div className="space-y-5">
                <div>
                  {trialConfirmed && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#104935] bg-[#7BD8B5]/35 px-3 py-1 rounded-full mb-2">
                      <Check className="w-3.5 h-3.5" />
                      Trial active
                    </span>
                  )}
                  <h2 className="text-2xl font-semibold tracking-tight text-[#191C2B]">
                    Evening protection schedule
                  </h2>
                </div>

                <div className="space-y-2">
                  {WINDOW_PRESETS.map((preset) => {
                    const active =
                      answers.windowStart === preset.start &&
                      answers.windowEnd === preset.end;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onChangeAnswers((p) => ({
                            ...p,
                            windowStart: preset.start,
                            windowEnd: preset.end,
                          }))
                        }
                        className={`w-full p-3.5 rounded-2xl border flex items-center justify-between text-left min-h-[56px] cursor-pointer transition-colors ${
                          active
                            ? "border-[#596CFF] bg-[#596CFF]/8"
                            : "border-[#E6E4DD] bg-[#FFFFFF] hover:bg-[#F7F6F2]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Clock className="w-4 h-4 text-[#596CFF] shrink-0" />
                          <div>
                            <div className="text-sm font-semibold font-num tabular-nums text-[#191C2B]">
                              {preset.label}
                            </div>
                            <div className="text-[11px] text-[#777986]">{preset.tag}</div>
                          </div>
                        </div>
                        {active && <Check className="w-4 h-4 text-[#596CFF] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 rounded-2xl bg-[#F7F6F2] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 font-semibold text-[#191C2B]">
                    <span className="inline-flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#596CFF]" />
                      Apple Screen Time permission
                    </span>
                    <span className="font-num text-[#777986]">
                      {formatWindowRangeLabel(answers.windowStart, answers.windowEnd)}
                    </span>
                  </div>
                  <p className="text-[#777986] leading-relaxed">
                    System app blocking uses Apple Screen Time on iPhone. In this browser app, you can preview shields and track your jar immediately.
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onChangePermissionMode("authorized")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer border transition-colors ${
                        permissionMode === "authorized"
                          ? "bg-[#596CFF] text-white border-[#596CFF]"
                          : "bg-[#FFFFFF] text-[#191C2B] border-[#E6E4DD]"
                      }`}
                    >
                      Interactive preview
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangePermissionMode("needed")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer border transition-colors ${
                        permissionMode === "needed"
                          ? "bg-[#191C2B] text-white border-[#191C2B]"
                          : "bg-[#FFFFFF] text-[#191C2B] border-[#E6E4DD]"
                      }`}
                    >
                      Simulate revoked
                    </button>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-medium text-[#D93E30]" role="alert">
                {errorMsg}
              </p>
            )}

            {/* Shared Step Footer Controls (Steps 2–5, 7; Step 6 has submit button inline) */}
            {step > 1 && step !== 6 && (
              <div className="pt-4 border-t border-[#E6E4DD] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={goBack}
                  className="px-4 py-2.5 rounded-full border border-[#E6E4DD] text-xs font-semibold text-[#191C2B] hover:bg-[#F7F6F2] inline-flex items-center gap-1.5 min-h-[42px] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>

                <MagneticButton
                  type="button"
                  data-testid="onboarding-continue"
                  onClick={goToNext}
                  className="px-6 py-2.5 rounded-full bg-[#596CFF] hover:bg-[#4558EB] text-white text-sm font-semibold inline-flex items-center gap-2 min-h-[44px] cursor-pointer"
                >
                  {step === 7
                    ? mode === "retake"
                      ? "Save changes"
                      : "Enter Trove"
                    : "Continue"}
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
              </div>
            )}

            {step === 6 && (
              <div className="pt-3 border-t border-[#E6E4DD] flex items-center justify-between">
                <button
                  type="button"
                  onClick={goBack}
                  className="px-4 py-2 rounded-full border border-[#E6E4DD] text-xs font-semibold text-[#191C2B] hover:bg-[#F7F6F2] inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <span className="text-[11px] text-[#777986]">Cancel anytime in 1 tap</span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Minimal Bottom Safe Spacer */}
      <div className="w-full max-w-lg mx-auto text-center text-[11px] text-[#777986]">
        On-device iOS Screen Time · No bank logins
      </div>
    </div>
  );
};
