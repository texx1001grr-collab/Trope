import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import {
  formatUsd,
  keeperReactionMessage,
  sanctuaryEcosystemState,
  type KeeperMood,
  type KeeperSeason,
} from "../lib/funnelMath";
import { AnimatedProgressBar, TROVE_BOUNCE, TROVE_SPRING } from "./MotionPrimitives";

interface FinchKeeperSceneProps {
  totalSavedUsd: number;
  goalTargetUsd: number;
  streak: number;
  goalTitle: string;
  avgOrderUsd: number;
  celebrationKey: number;
  mood: KeeperMood;
  season?: KeeperSeason;
  onSeasonChange?: (season: KeeperSeason) => void;
  onMoodAction?: (mood: KeeperMood) => void;
}

const WORLD_THEMES: {
  id: KeeperSeason;
  label: string;
  tint: string;
  orbColor: string;
}[] = [
  { id: "spring", label: "Mint", tint: "from-[#191C2B]/18 via-[#7BD8B5]/12 to-[#191C2B]/78", orbColor: "#7BD8B5" },
  { id: "summer", label: "Lime", tint: "from-[#191C2B]/14 via-[#D8F36A]/10 to-[#191C2B]/78", orbColor: "#D8F36A" },
  { id: "autumn", label: "Coral", tint: "from-[#191C2B]/18 via-[#FF705F]/14 to-[#191C2B]/78", orbColor: "#FF705F" },
  { id: "winter", label: "Lilac", tint: "from-[#191C2B]/22 via-[#B9A7FF]/16 to-[#191C2B]/82", orbColor: "#B9A7FF" },
];

export const FinchKeeperScene: React.FC<FinchKeeperSceneProps> = ({
  totalSavedUsd,
  goalTargetUsd,
  streak,
  goalTitle,
  avgOrderUsd,
  celebrationKey,
  mood,
  season: controlledSeason,
  onSeasonChange,
  onMoodAction,
}) => {
  const prefersReduced = useReducedMotion();
  const [tapCount, setTapCount] = useState(0);
  const [lastTrigger, setLastTrigger] = useState<"tap" | "celebration">("tap");
  const [hopping, setHopping] = useState(false);
  const [showReaction, setShowReaction] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [internalSeason, setInternalSeason] = useState<KeeperSeason>("winter");
  const [localSleep, setLocalSleep] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  const season = controlledSeason ?? internalSeason;
  const setSeason = (next: KeeperSeason) => {
    setInternalSeason(next);
    onSeasonChange?.(next);
  };

  const ecosystem = sanctuaryEcosystemState(
    totalSavedUsd,
    streak,
    goalTargetUsd,
    goalTitle,
  );
  const effectiveMood: KeeperMood = localSleep ? "resting" : mood;
  const activeWorld = WORLD_THEMES.find((w) => w.id === season) ?? WORLD_THEMES[3];

  useEffect(() => {
    if (prefersReduced) return;
    const id = setInterval(() => {
      setBlinking(true);
      setTimeout(() => setBlinking(false), 150);
    }, 3400);
    return () => clearInterval(id);
  }, [prefersReduced]);

  useEffect(() => {
    if (celebrationKey <= 0) return;
    setLocalSleep(false);
    setLastTrigger("celebration");
    setHopping(true);
    setShowReaction(true);
    const t = setTimeout(() => setHopping(false), 620);
    return () => clearTimeout(t);
  }, [celebrationKey]);

  const handleKeeperTap = () => {
    if (localSleep) setLocalSleep(false);
    setTapCount((c) => c + 1);
    setLastTrigger("tap");
    setHopping(true);
    setShowReaction(true);
    setTimeout(() => setHopping(false), 540);
  };

  const speechText =
    effectiveMood === "resting"
      ? "Resting until 7:30 PM"
      : lastTrigger === "celebration" && celebrationKey > 0
      ? `+${formatUsd(avgOrderUsd)} saved`
      : keeperReactionMessage(tapCount, goalTitle, avgOrderUsd);

  return (
    <div className="rounded-[28px] overflow-hidden bg-[#191C2B] text-[#FFFFFF] trove-shadow-ink trove-hover-lift relative">
      {/* Minimal Header: Stage Title + Tactile Color Swatches + Rest Switch */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 relative z-10">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-white truncate">
            {ecosystem.shelterStage.title}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center gap-1.5 p-1 rounded-full bg-white/10"
            role="group"
            aria-label="Keeper lighting theme"
          >
            {WORLD_THEMES.map((w) => {
              const active = season === w.id;
              return (
                <motion.button
                  key={w.id}
                  type="button"
                  data-testid={`season-${w.id}`}
                  aria-label={`${w.label} lighting`}
                  aria-pressed={active}
                  onClick={() => setSeason(w.id)}
                  whileTap={prefersReduced ? undefined : { scale: 0.88 }}
                  className={`relative w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                    active ? "ring-2 ring-white ring-offset-1 ring-offset-[#191C2B] scale-105" : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: w.orbColor }}
                />
              );
            })}
          </div>

          <motion.button
            type="button"
            whileTap={prefersReduced ? undefined : { scale: 0.9 }}
            onClick={() => {
              const next = !localSleep;
              setLocalSleep(next);
              setShowReaction(true);
              onMoodAction?.(next ? "resting" : "calm");
            }}
            data-testid="keeper-sleep-toggle"
            aria-label={localSleep ? "Wake Keeper" : "Rest Keeper"}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              localSleep
                ? "bg-[#596CFF] text-white"
                : "bg-white/10 text-white/85 hover:bg-white/18 hover:text-white"
            }`}
          >
            {localSleep ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </motion.button>
        </div>
      </div>

      {/* Full-Bleed Interactive Illustrated World */}
      <button
        type="button"
        onClick={handleKeeperTap}
        aria-label="Interact with Keeper companion"
        className="relative w-full h-56 sm:h-64 block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#596CFF] group"
      >
        {!bgFailed ? (
          <img
            src="/src/assets/images/trove_keeper_world_modern_1797512869002.jpg"
            alt="Glowing twilight pavilion surrounded by soft lilac hills and mint plants"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 [@media(hover:hover)]:group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 bg-[#191C2B]" />
        )}

        <div className={`absolute inset-0 bg-gradient-to-b ${activeWorld.tint}`} />
        <motion.div
          aria-hidden="true"
          animate={
            prefersReduced
              ? undefined
              : { scale: [0.95, 1.08, 0.95], opacity: [0.24, 0.44, 0.24] }
          }
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute right-[18%] top-[18%] w-24 h-24 rounded-full blur-2xl pointer-events-none"
          style={{ backgroundColor: activeWorld.orbColor }}
        />

        {/* Reaction Speech Bubble — appears only on interaction or win */}
        <AnimatePresence>
          {(showReaction || celebrationKey > 0) && (
            <motion.div
              key={speechText}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4 }}
              transition={TROVE_BOUNCE}
              className="absolute top-3 left-5 max-w-[250px] px-3.5 py-2 rounded-2xl bg-[#FFFFFF] text-[#191C2B] text-xs font-medium shadow-lg z-20"
            >
              {speechText}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Resting Zzz Floating Animation */}
        {effectiveMood === "resting" && !prefersReduced && (
          <div
            aria-hidden="true"
            className="absolute right-[24%] bottom-[44%] flex flex-col gap-1 text-[#B9A7FF] font-semibold text-xs z-20 pointer-events-none"
          >
            <motion.span
              animate={{ opacity: [0, 1, 0], y: [0, -14], x: [0, 6] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
            >
              z
            </motion.span>
            <motion.span
              animate={{ opacity: [0, 1, 0], y: [0, -16], x: [2, 10] }}
              transition={{ duration: 2.4, delay: 0.7, repeat: Infinity, ease: "easeOut" }}
              className="text-sm"
            >
              Z
            </motion.span>
          </div>
        )}

        {/* Animated Keeper Character */}
        <motion.div
          className="absolute right-[16%] bottom-6 w-28 h-28 flex items-end justify-center z-10 pointer-events-none"
          animate={
            prefersReduced
              ? undefined
              : hopping
              ? { y: [0, -22, 3, 0], scale: [1, 1.08, 0.95, 1] }
              : effectiveMood === "resting"
              ? { y: [0, 2, 0], scaleY: [1, 0.96, 1] }
              : { y: [0, -5, 0], scale: [1, 1.02, 1] }
          }
          transition={
            hopping
              ? { duration: 0.55, ease: [0.34, 1.38, 0.64, 1] }
              : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
          }
        >
          <svg
            viewBox="0 0 112 112"
            className="w-24 h-24 drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]"
            aria-hidden="true"
          >
            <ellipse cx="56" cy="100" rx="28" ry="6" fill="rgba(10,12,20,0.5)" />
            <path d="M56 14 C56 6, 68 5, 65 15" stroke="#D8F36A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <circle cx="65" cy="13" r="4" fill="#D8F36A" />
            <path
              d="M20 66 C20 34, 34 18, 56 18 C78 18, 92 34, 92 66 C92 88, 78 96, 56 96 C34 96, 20 88, 20 66 Z"
              fill="#FFFFFF"
            />
            <path
              d="M28 65 C28 52, 84 52, 84 65 C84 84, 72 91, 56 91 C40 91, 28 84, 28 65 Z"
              fill="#596CFF"
            />
            <ellipse cx="56" cy="73" rx="16" ry="11" fill="#B9A7FF" opacity="0.45" />
            <circle cx="35" cy="48" r="5" fill="#FF705F" opacity={effectiveMood === "celebrating" ? 0.9 : 0.55} />
            <circle cx="77" cy="48" r="5" fill="#FF705F" opacity={effectiveMood === "celebrating" ? 0.9 : 0.55} />
            {effectiveMood === "resting" ? (
              <>
                <path d="M38 42 Q43 46 48 42" stroke="#191C2B" strokeWidth="2.6" strokeLinecap="round" fill="none" />
                <path d="M64 42 Q69 46 74 42" stroke="#191C2B" strokeWidth="2.6" strokeLinecap="round" fill="none" />
              </>
            ) : effectiveMood === "celebrating" || hopping ? (
              <>
                <path d="M38 44 Q43 37 48 44" stroke="#191C2B" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                <path d="M64 44 Q69 37 74 44" stroke="#191C2B" strokeWidth="2.8" strokeLinecap="round" fill="none" />
              </>
            ) : blinking ? (
              <>
                <line x1="38" y1="42" x2="48" y2="42" stroke="#191C2B" strokeWidth="2.6" strokeLinecap="round" />
                <line x1="64" y1="42" x2="74" y2="42" stroke="#191C2B" strokeWidth="2.6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="43" cy="42" r="4.2" fill="#191C2B" />
                <circle cx="69" cy="42" r="4.2" fill="#191C2B" />
                <circle cx="44.5" cy="40.5" r="1.4" fill="#FFFFFF" />
                <circle cx="70.5" cy="40.5" r="1.4" fill="#FFFFFF" />
              </>
            )}
            <polygon points="56,46 52,50 60,50" fill="#FF705F" />
          </svg>
        </motion.div>

        {/* Clean Visual Stage Progress Bar along Bottom */}
        <div className="absolute inset-x-0 bottom-0 px-5 py-3.5 flex items-center gap-3 z-10">
          <div className="flex-1">
            <AnimatedProgressBar
              fraction={ecosystem.jarFillFraction}
              color={activeWorld.orbColor}
              trackColor="rgba(255,255,255,0.22)"
              heightClass="h-1.5"
            />
          </div>
          <span className="font-num tabular-nums text-xs font-semibold text-white shrink-0">
            {ecosystem.goalPercent}%
          </span>
        </div>
      </button>
    </div>
  );
};
