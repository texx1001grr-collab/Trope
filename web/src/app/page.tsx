"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Layers,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import {
  calculateLossProjection,
  extractAttributionParams,
  formatUsd,
  getFirstAnnualBillingDate,
  isValidEmail,
  type ImpulseCategory,
  type QuizAnswers,
} from "@/lib/funnelMath";
import { analytics } from "@/lib/analytics";

type FunnelStage = "quiz" | "loss" | "checkout";

const CATEGORY_OPTIONS: {
  id: ImpulseCategory;
  label: string;
  detail: string;
  Icon: typeof Utensils;
}[] = [
  {
    id: "food_delivery",
    label: "Late-night food delivery",
    detail: "DoorDash, Uber Eats, Grubhub, Postmates",
    Icon: Utensils,
  },
  {
    id: "late_night_shopping",
    label: "Late-night marketplace scrolling",
    detail: "Amazon, Shein, Temu, impulse carts",
    Icon: ShoppingBag,
  },
  {
    id: "both",
    label: "Both delivery & shopping",
    detail: "Shield food apps and retail browsers together",
    Icon: Layers,
  },
];

const WINDOW_PRESETS = [
  {
    label: "7:30 PM – 12:30 AM",
    start: "19:30:00",
    end: "00:30:00",
    note: "Recommended for most evenings",
  },
  {
    label: "8:30 PM – 1:30 AM",
    start: "20:30:00",
    end: "01:30:00",
    note: "Late-night schedule",
  },
  {
    label: "6:00 PM – 11:00 PM",
    start: "18:00:00",
    end: "23:00:00",
    note: "Early post-work unwind",
  },
];

const GOAL_SUGGESTIONS = [
  { title: "Japan Trip", target: 2000 },
  { title: "Emergency Cushion", target: 1500 },
  { title: "New MacBook", target: 1800 },
  { title: "Weekend Cabin Fund", target: 900 },
];

export default function TroveFunnelPage() {
  const [stage, setStage] = useState<FunnelStage>("quiz");
  const [step, setStep] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [answers, setAnswers] = useState<QuizAnswers>({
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
  });

  useEffect(() => {
    const { utmSource, creatorId } = extractAttributionParams(window.location.search);
    if (utmSource || creatorId) {
      setAnswers((prev) => ({ ...prev, utmSource, creatorId }));
      try {
        sessionStorage.setItem(
          "trove_attribution",
          JSON.stringify({ utmSource, creatorId }),
        );
      } catch {
        // Ignore storage errors
      }
    }
    void analytics.track("quiz_started", { utm_source: utmSource, creator_id: creatorId });
  }, []);

  const projection = calculateLossProjection(
    answers.ordersPerWeek,
    answers.avgOrderUsd,
    answers.goalTargetUsd,
  );
  const firstAnnualDate = getFirstAnnualBillingDate();
  const formattedBillingDate = firstAnnualDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const handleNextStep = () => {
    setErrorMsg(null);
    if (step === 5 && !answers.goalTitle.trim()) {
      setErrorMsg("Enter a personal goal name so Trove can frame every pause.");
      return;
    }
    if (step === 6 && answers.goalTargetUsd < 50) {
      setErrorMsg("Enter a target of at least $50.");
      return;
    }
    if (step === 7) {
      if (!isValidEmail(answers.email)) {
        setErrorMsg("Enter a valid email address for your receipt and reminder.");
        return;
      }
      setStage("loss");
      return;
    }
    setStep((s) => Math.min(7, s + 1));
  };

  const handleStartCheckout = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answers),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to initialize Stripe checkout");
      }
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error("Stripe Checkout URL was not returned");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F3EC] text-[#1A1D1B]">
      <header className="w-full border-b border-[#DDD6C9] bg-[#F6F3EC]/95 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-6">
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#182C22] whitespace-nowrap shrink-0"
          >
            Trove
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C625B]">
            <button
              type="button"
              onClick={() => {
                setStage("quiz");
                setStep(1);
              }}
              className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stage === "quiz"
                  ? "text-[#182C22] border-[#182C22]"
                  : "border-transparent hover:text-[#182C22]"
              }`}
            >
              Assessment
            </button>
            <button
              type="button"
              onClick={() => setStage("loss")}
              className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stage === "loss"
                  ? "text-[#182C22] border-[#182C22]"
                  : "border-transparent hover:text-[#182C22]"
              }`}
            >
              Calculator
            </button>
            <Link
              href="/manage"
              className="py-2 border-b-2 border-transparent hover:text-[#182C22] transition-colors whitespace-nowrap shrink-0"
            >
              Manage Plan
            </Link>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setStage("checkout")}
              className="px-4 py-2 rounded-xl bg-[#182C22] text-[#FBF9F4] text-sm font-semibold hover:bg-[#112119] transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              Start $1 Trial
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 py-10 md:py-16">
        {stage === "quiz" && (
          <section className="max-w-xl mx-auto animate-trove-step">
            <div className="bg-[#FBF9F4] border border-[#DDD6C9] rounded-[28px] p-6 md:p-10 trove-shadow-soft">
              <div className="mb-8">
                <div className="flex items-center justify-between text-xs text-[#5C625B] mb-3 font-medium">
                  <span className="font-mono-num text-[#182C22]">Step {step} of 7</span>
                  <span>Evening Shield Setup</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
                  {[1, 2, 3, 4, 5, 6, 7].map((idx) => (
                    <div
                      key={idx}
                      className={`h-1.5 rounded-full transition-colors duration-300 ${
                        idx <= step ? "bg-[#182C22]" : "bg-[#E4DDD0]"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {step === 1 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    What usually tempts you after dark?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-6 leading-relaxed">
                    Trove shields both native iOS apps and Safari checkout domains during your chosen schedule.
                  </p>
                  <div className="space-y-3">
                    {CATEGORY_OPTIONS.map(({ id, label, detail, Icon }) => {
                      const active = answers.impulseCategory === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            setAnswers((p) => ({ ...p, impulseCategory: id }))
                          }
                          className={`w-full text-left p-4 rounded-2xl border transition-colors min-h-[64px] flex items-center justify-between gap-4 cursor-pointer ${
                            active
                              ? "border-[#182C22] bg-[#ECE6DA]"
                              : "border-[#DDD6C9] bg-[#FBF9F4] hover:bg-[#F3EFE6]"
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                active
                                  ? "bg-[#182C22] text-[#FBF9F4]"
                                  : "bg-[#ECE6DA] text-[#182C22]"
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="font-semibold text-base text-[#1A1D1B]">{label}</div>
                              <div className="text-xs text-[#5C625B] mt-0.5">{detail}</div>
                            </div>
                          </div>
                          {active && <Check className="w-5 h-5 text-[#182C22] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    How many impulse orders happen in a typical week?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-8">
                    Include late-night takeout fees, snacks, and half-asleep cart checkouts.
                  </p>
                  <div className="py-5 px-6 rounded-2xl bg-[#ECE6DA] mb-6 flex items-baseline justify-between">
                    <span className="text-sm text-[#5C625B]">Weekly orders</span>
                    <span className="font-mono-num text-3xl font-semibold text-[#182C22]">
                      {answers.ordersPerWeek}x / week
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={14}
                    step={1}
                    aria-label="Weekly impulse orders"
                    value={answers.ordersPerWeek}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, ordersPerWeek: Number(e.target.value) }))
                    }
                    className="w-full accent-[#182C22] h-2 cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-[#5C625B] mt-2 font-mono-num">
                    <span>1 / wk</span>
                    <span>7 / wk</span>
                    <span>14 / wk</span>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    What does one impulse order usually cost?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-8">
                    Tips, service fees, and delivery markups included.
                  </p>
                  <div className="py-5 px-6 rounded-2xl bg-[#ECE6DA] mb-6 flex items-baseline justify-between">
                    <span className="text-sm text-[#5C625B]">Average order</span>
                    <span className="font-mono-num text-3xl font-semibold text-[#182C22]">
                      {formatUsd(answers.avgOrderUsd)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={120}
                    step={1}
                    aria-label="Average order amount in USD"
                    value={answers.avgOrderUsd}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, avgOrderUsd: Number(e.target.value) }))
                    }
                    className="w-full accent-[#182C22] h-2 cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-[#5C625B] mt-2 font-mono-num">
                    <span>$15</span>
                    <span>$50</span>
                    <span>$120</span>
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    When is your evening shield most helpful?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-6">
                    Protection turns on automatically via Apple Screen Time and lifts while you sleep.
                  </p>
                  <div className="space-y-3">
                    {WINDOW_PRESETS.map((preset) => {
                      const active =
                        answers.windowStart === preset.start &&
                        answers.windowEnd === preset.end;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            setAnswers((p) => ({
                              ...p,
                              windowStart: preset.start,
                              windowEnd: preset.end,
                            }))
                          }
                          className={`w-full text-left p-4 rounded-2xl border transition-colors min-h-[60px] flex items-center justify-between cursor-pointer ${
                            active
                              ? "border-[#182C22] bg-[#ECE6DA]"
                              : "border-[#DDD6C9] bg-[#FBF9F4] hover:bg-[#F3EFE6]"
                          }`}
                        >
                          <div className="flex items-center gap-3.5">
                            <Clock className="w-4 h-4 text-[#182C22] shrink-0" />
                            <div>
                              <div className="font-semibold font-mono-num text-base">
                                {preset.label}
                              </div>
                              <div className="text-xs text-[#5C625B] mt-0.5">{preset.note}</div>
                            </div>
                          </div>
                          {active && <Check className="w-5 h-5 text-[#182C22] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 5 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    What real goal should replace those late-night orders?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-6">
                    Every time you open a shielded app at night, Trove shows the exact share of this goal at stake.
                  </p>
                  <label className="block text-xs font-medium text-[#5C625B] mb-2" htmlFor="goal-name-input">
                    Goal name
                  </label>
                  <input
                    id="goal-name-input"
                    type="text"
                    value={answers.goalTitle}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, goalTitle: e.target.value }))
                    }
                    placeholder="e.g., Japan Trip"
                    className="w-full px-4 py-3.5 rounded-xl border border-[#DDD6C9] bg-white text-base focus:outline-none focus:border-[#182C22]"
                  />
                  <div className="grid grid-cols-2 gap-2.5 mt-4">
                    {GOAL_SUGGESTIONS.map((item) => (
                      <button
                        key={item.title}
                        type="button"
                        onClick={() =>
                          setAnswers((p) => ({
                            ...p,
                            goalTitle: item.title,
                            goalTargetUsd: item.target,
                          }))
                        }
                        className="px-3 py-2.5 rounded-xl border border-[#DDD6C9] bg-[#F6F3EC] hover:bg-[#ECE6DA] text-left text-xs font-medium transition-colors cursor-pointer"
                      >
                        {item.title} · {formatUsd(item.target)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {step === 6 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    How much does {answers.goalTitle || "your goal"} need?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-6">
                    Set a clear USD target. You can adjust this anytime inside Trove.
                  </p>
                  <label className="block text-xs font-medium text-[#5C625B] mb-2" htmlFor="goal-target-input">
                    Target amount (USD)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#5C625B] font-mono-num text-lg">
                      $
                    </span>
                    <input
                      id="goal-target-input"
                      type="number"
                      min={50}
                      max={250000}
                      value={answers.goalTargetUsd}
                      onChange={(e) =>
                        setAnswers((p) => ({
                          ...p,
                          goalTargetUsd: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full pl-9 pr-4 py-3.5 rounded-xl border border-[#DDD6C9] bg-white font-mono-num text-lg focus:outline-none focus:border-[#182C22]"
                    />
                  </div>
                </div>
              )}

              {step === 7 && (
                <div className="animate-trove-step">
                  <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22] mb-2 text-balance">
                    Where should we send your savings report &amp; app link?
                  </h1>
                  <p className="text-[#5C625B] text-sm mb-6">
                    Used strictly to sync your goal into the iOS app and send your 48-hour trial reminder. No bank credentials are ever requested.
                  </p>
                  <label className="block text-xs font-medium text-[#5C625B] mb-2" htmlFor="email-input">
                    Email address
                  </label>
                  <input
                    id="email-input"
                    type="email"
                    required
                    value={answers.email}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="you@example.com"
                    className="w-full px-4 py-3.5 rounded-xl border border-[#DDD6C9] bg-white text-base focus:outline-none focus:border-[#182C22]"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="mt-4 text-sm text-[#9B4438] font-medium" role="alert">
                  {errorMsg}
                </p>
              )}

              <div className="mt-8 pt-6 border-t border-[#E5DFD3] flex items-center justify-between gap-4">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep((s) => Math.max(1, s - 1));
                    }}
                    className="px-4 py-3 rounded-xl border border-[#DDD6C9] text-sm font-medium text-[#1A1D1B] hover:bg-[#ECE6DA] transition-colors inline-flex items-center gap-2 min-h-[44px] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                ) : (
                  <span className="text-xs text-[#5C625B]">Under 60 seconds</span>
                )}

                <button
                  type="button"
                  onClick={handleNextStep}
                  className="px-6 py-3.5 rounded-xl bg-[#182C22] text-[#FBF9F4] text-sm font-semibold hover:bg-[#112119] transition-colors inline-flex items-center gap-2 min-h-[48px] cursor-pointer"
                >
                  {step === 7 ? "See My Savings Estimate" : "Continue"}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {stage === "loss" && (
          <section className="max-w-4xl mx-auto animate-trove-step">
            <div className="bg-[#FBF9F4] border border-[#DDD6C9] rounded-[28px] p-7 md:p-10 trove-shadow-soft space-y-7">
              <div>
                <p className="text-xs font-medium text-[#5C625B] mb-2">
                  Interactive Savings &amp; Goal Calculator
                </p>
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-[#182C22] mb-3 text-balance">
                  Evening habits quietly cost{" "}
                  <span className="font-mono-num text-[#6D9D81]">
                    {formatUsd(projection.annualLeakUsd)}
                  </span>{" "}
                  a year.
                </h1>
                <p className="text-[#5C625B] text-base leading-relaxed">
                  Adjust your weekly frequency or order total to see how resisted evenings fund{" "}
                  <strong className="text-[#182C22]">{answers.goalTitle}</strong> ({formatUsd(answers.goalTargetUsd)}) in{" "}
                  <strong className="font-mono-num text-[#182C22]">
                    {projection.monthsToGoal} months
                  </strong>.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5 rounded-2xl bg-[#ECE6DA]">
                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <label htmlFor="web-calc-orders" className="font-medium text-[#5C625B]">
                      Evening orders per week
                    </label>
                    <span className="font-mono-num font-semibold text-[#182C22]">
                      {answers.ordersPerWeek}x / week
                    </span>
                  </div>
                  <input
                    id="web-calc-orders"
                    type="range"
                    min={1}
                    max={14}
                    step={1}
                    value={answers.ordersPerWeek}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, ordersPerWeek: Number(e.target.value) }))
                    }
                    className="w-full accent-[#182C22] h-2 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <label htmlFor="web-calc-avg" className="font-medium text-[#5C625B]">
                      Typical order total
                    </label>
                    <span className="font-mono-num font-semibold text-[#182C22]">
                      {formatUsd(answers.avgOrderUsd)}
                    </span>
                  </div>
                  <input
                    id="web-calc-avg"
                    type="range"
                    min={15}
                    max={120}
                    step={1}
                    value={answers.avgOrderUsd}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, avgOrderUsd: Number(e.target.value) }))
                    }
                    className="w-full accent-[#182C22] h-2 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                <div>
                  <div className="text-xs text-[#5C625B]">Weekly pace</div>
                  <div className="font-mono-num text-2xl font-semibold text-[#182C22] mt-1">
                    {formatUsd(projection.weeklyLeakUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#5C625B]">Monthly potential</div>
                  <div className="font-mono-num text-2xl font-semibold text-[#182C22] mt-1">
                    {formatUsd(projection.monthlyLeakUsd)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#5C625B]">1 resisted order</div>
                  <div className="font-mono-num text-2xl font-semibold text-[#6D9D81] mt-1">
                    +{projection.singleOrderGoalSharePct}% goal
                  </div>
                </div>
              </div>

              <p className="text-xs text-[#5C625B] leading-relaxed">
                <strong className="text-[#182C22]">Assumptions:</strong> Estimates equal weekly orders × average spend over 52 weeks. Virtual jar totals track avoided spending with no automatic bank transfers.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-5 border-t border-[#E5DFD3]">
                <button
                  type="button"
                  onClick={() => setStage("quiz")}
                  className="px-4 py-3 rounded-xl border border-[#DDD6C9] text-sm font-medium hover:bg-[#ECE6DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Edit Assessment
                </button>
                <button
                  type="button"
                  onClick={() => setStage("checkout")}
                  className="px-6 py-3.5 rounded-xl bg-[#182C22] text-[#FBF9F4] text-sm font-semibold hover:bg-[#112119] transition-colors inline-flex items-center justify-center gap-2 min-h-[50px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Protect My Evenings — Start $1 Trial
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </section>
        )}

        {stage === "checkout" && (
          <section className="max-w-xl mx-auto animate-trove-step">
            <div className="bg-[#FBF9F4] border border-[#DDD6C9] rounded-[28px] p-7 md:p-10 trove-shadow-soft">
              <div className="flex items-center justify-between mb-3">
                <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tight text-[#182C22]">
                  Start your 7-day Trove trial
                </h1>
                <Lock className="w-5 h-5 text-[#182C22]" />
              </div>
              <p className="text-sm text-[#5C625B] mb-6 leading-relaxed">
                Install Trove on iPhone, connect Apple Screen Time in 60 seconds, and keep an estimated{" "}
                <strong className="text-[#182C22] font-mono-num">
                  {formatUsd(projection.monthlyLeakUsd)}/month
                </strong>{" "}
                toward {answers.goalTitle}.
              </p>

              <div className="p-5 rounded-2xl bg-[#ECE6DA] space-y-3 mb-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#182C22]">Today (7-day full access)</span>
                  <span className="font-mono-num font-semibold text-base text-[#182C22]">$1.00</span>
                </div>
                <div className="flex items-center justify-between text-sm text-[#5C625B]">
                  <span>Day 5 reminder email &amp; push</span>
                  <span className="font-medium text-[#182C22]">48h before renewal</span>
                </div>
                <div className="flex items-center justify-between text-sm text-[#5C625B]">
                  <span>First annual billing ({formattedBillingDate})</span>
                  <span className="font-mono-num font-medium text-[#182C22]">$79.99 / year</span>
                </div>
                <div className="pt-2.5 border-t border-[#DDD6C9] text-xs text-[#5C625B] flex items-center justify-between">
                  <span>Statement descriptor</span>
                  <span className="font-mono-num text-[#182C22]">TROVE APP SAVINGS</span>
                </div>
              </div>

              {!isValidEmail(answers.email) && (
                <div className="mb-5">
                  <label className="block text-xs font-medium text-[#5C625B] mb-1.5" htmlFor="checkout-email">
                    Account email
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={answers.email}
                    onChange={(e) =>
                      setAnswers((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-[#DDD6C9] bg-white text-sm focus:outline-none focus:border-[#182C22]"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="mb-4 text-sm text-[#9B4438] font-medium" role="alert">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleStartCheckout}
                className="w-full py-4 px-6 rounded-xl bg-[#182C22] text-[#FBF9F4] text-base font-semibold hover:bg-[#112119] disabled:opacity-60 transition-colors min-h-[52px] cursor-pointer"
              >
                {submitting ? "Opening Stripe Checkout..." : "Pay $1.00 & Continue to iPhone Setup"}
              </button>

              <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-[#182C22]">
                <ShieldCheck className="w-4 h-4 text-[#6D9D81] shrink-0" />
                <span>30-day money-back guarantee · Cancel in 1 tap anytime</span>
              </div>
              <p className="mt-2 text-center text-xs text-[#5C625B] leading-relaxed">
                Your email and goal target sync your subscription. App selections stay privately on your iPhone.
              </p>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
