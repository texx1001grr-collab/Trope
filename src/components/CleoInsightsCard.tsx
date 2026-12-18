import React, { useState } from "react";
import { buildCleoInsights } from "../lib/funnelMath";

interface CleoInsightsCardProps {
  totalSavedUsd: number;
  avgOrderUsd: number;
  goalTitle: string;
  goalTargetUsd: number;
  winsCount: number;
  streak: number;
}

export const CleoInsightsCard: React.FC<CleoInsightsCardProps> = ({
  totalSavedUsd,
  avgOrderUsd,
  goalTitle,
  goalTargetUsd,
  winsCount,
  streak,
}) => {
  const [scenarioSkipsPerWeek, setScenarioSkipsPerWeek] = useState(3);

  const insight = buildCleoInsights({
    totalSavedUsd,
    avgOrderUsd,
    goalTitle,
    goalTargetUsd,
    winsCount,
    streak,
    scenarioSkipsPerWeek,
  });

  return (
    <div className="rounded-[26px] bg-[#B9A7FF]/28 p-5 sm:p-6 text-[#191C2B] space-y-4">
      <div>
        <div className="text-xs font-medium text-[#31236B]">Pace forecast</div>
        <h3 className="text-xl font-semibold tracking-tight mt-0.5">
          {insight.headline}
        </h3>
      </div>

      <div className="p-4 rounded-2xl bg-[#FFFFFF] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label
            htmlFor="cleo-scenario-slider"
            data-testid="scenario-label"
            className="font-medium text-[#191C2B]"
          >
            {scenarioSkipsPerWeek} {scenarioSkipsPerWeek === 1 ? "night" : "nights"}/week
          </label>
          <span className="font-num tabular-nums font-semibold text-[#596CFF]">
            {insight.scenarioSummary}
          </span>
        </div>
        <input
          id="cleo-scenario-slider"
          data-testid="cleo-scenario-slider"
          type="range"
          min={1}
          max={7}
          step={1}
          value={scenarioSkipsPerWeek}
          onChange={(e) => setScenarioSkipsPerWeek(Number(e.target.value))}
          className="w-full accent-[#596CFF] h-2 cursor-pointer"
        />
      </div>
    </div>
  );
};
