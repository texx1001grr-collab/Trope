import React from "react";
import { Calculator } from "lucide-react";
import { calculateLossProjection, formatUsd } from "../lib/funnelMath";
import { AnimatedCounter } from "./AnimatedCounter";
import { CircularProgressRing } from "./MotionPrimitives";

interface SavingsCalculatorCardProps {
  goalTitle: string;
  goalTargetUsd: number;
  ordersPerWeek: number;
  avgOrderUsd: number;
  onChangeOrdersPerWeek: (n: number) => void;
  onChangeAvgOrderUsd: (n: number) => void;
}

export const SavingsCalculatorCard: React.FC<SavingsCalculatorCardProps> = ({
  goalTitle,
  goalTargetUsd,
  ordersPerWeek,
  avgOrderUsd,
  onChangeOrdersPerWeek,
  onChangeAvgOrderUsd,
}) => {
  const projection = calculateLossProjection(
    ordersPerWeek,
    avgOrderUsd,
    goalTargetUsd,
  );
  const monthlyFillFraction = Math.min(
    1,
    projection.monthlyLeakUsd / Math.max(50, goalTargetUsd),
  );

  return (
    <div
      className="rounded-[26px] bg-[#FFFFFF] border border-[#E6E4DD] p-5 sm:p-6 space-y-5"
      data-testid="integrated-savings-calculator"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#596CFF]/12 text-[#596CFF] flex items-center justify-center shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#191C2B]">
              Savings pace calculator
            </h3>
            <p className="text-xs text-[#777986]">
              For {goalTitle} ({formatUsd(goalTargetUsd)})
            </p>
          </div>
        </div>

        <CircularProgressRing
          fraction={monthlyFillFraction}
          size={48}
          strokeWidth={4.5}
          trackColor="#EFEDE6"
          progressColor="#596CFF"
        >
          <span className="text-[11px] font-semibold font-num tabular-nums text-[#191C2B]">
            {Math.round(monthlyFillFraction * 100)}%
          </span>
        </CircularProgressRing>
      </div>

      <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-[#191C2B] text-white text-center">
        <div>
          <div className="text-[11px] text-white/60">Weekly</div>
          <div className="text-sm font-semibold font-num tabular-nums mt-0.5">
            {formatUsd(projection.weeklyLeakUsd)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-white/60">Annual</div>
          <div className="text-sm font-semibold font-num tabular-nums text-[#D8F36A] mt-0.5">
            <AnimatedCounter value={projection.annualLeakUsd} mode="usd" durationMs={240} />
          </div>
        </div>
        <div>
          <div className="text-[11px] text-white/60">To goal</div>
          <div className="text-sm font-semibold font-num tabular-nums text-[#7BD8B5] mt-0.5">
            {projection.monthsToGoal} mo
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <label htmlFor="goals-calc-orders" className="text-[#777986] font-medium">
              Skipped orders / week
            </label>
            <span className="font-num tabular-nums font-semibold text-[#191C2B]">
              {ordersPerWeek}x
            </span>
          </div>
          <input
            id="goals-calc-orders"
            type="range"
            min={1}
            max={14}
            step={1}
            value={ordersPerWeek}
            onChange={(e) => onChangeOrdersPerWeek(Number(e.target.value))}
            className="w-full accent-[#596CFF] h-1.5 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <label htmlFor="goals-calc-avg" className="text-[#777986] font-medium">
              Average order
            </label>
            <span className="font-num tabular-nums font-semibold text-[#191C2B]">
              {formatUsd(avgOrderUsd)}
            </span>
          </div>
          <input
            id="goals-calc-avg"
            type="range"
            min={15}
            max={120}
            step={1}
            value={avgOrderUsd}
            onChange={(e) => onChangeAvgOrderUsd(Number(e.target.value))}
            className="w-full accent-[#596CFF] h-1.5 cursor-pointer"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#777986]">
        <span>
          Projection = weekly orders × avg order × 52 weeks. Virtual jar only.
        </span>
        <span className="font-semibold text-[#596CFF] font-num tabular-nums">
          +{projection.singleOrderGoalSharePct}% per skipped order
        </span>
      </div>
    </div>
  );
};
