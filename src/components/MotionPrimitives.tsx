import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "framer-motion";
import { X } from "lucide-react";

export const TROVE_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.9,
};

export const TROVE_BOUNCE: Transition = {
  type: "spring",
  stiffness: 340,
  damping: 20,
};

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
  loading?: boolean;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = "",
  strength = 4.5,
  loading = false,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const prefersReduced = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced || rest.disabled || loading) return;
    if (typeof window !== "undefined" && !window.matchMedia("(pointer: fine)").matches) {
      return;
    }
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    setOffset({ x: relX * strength, y: relY * strength });
  };

  const handleMouseLeave = () => setOffset({ x: 0, y: 0 });

  const {
    onAnimationStart: _onAnimStart,
    onDrag: _onDrag,
    onDragStart: _onDragStart,
    onDragEnd: _onDragEnd,
    ...nativeRest
  } = rest;

  return (
    <motion.button
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      disabled={rest.disabled || loading}
      animate={prefersReduced ? undefined : { x: offset.x, y: offset.y }}
      whileTap={prefersReduced || rest.disabled || loading ? undefined : { scale: 0.96 }}
      transition={TROVE_SPRING}
      className={`transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#596CFF] ${className}`}
      {...nativeRest}
    >
      {loading ? (
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin"
          />
          {children}
        </span>
      ) : (
        children
      )}
    </motion.button>
  );
};

interface RevealOnScrollProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

export const RevealOnScroll: React.FC<RevealOnScrollProps> = ({
  children,
  delayMs = 0,
  className = "",
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(delayMs, 180) / 1000,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  children,
}) => {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sheetTree = (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#191C2B]/55 backdrop-blur-[3px]"
          />

          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { y: "100%" }}
            animate={prefersReduced ? { opacity: 1 } : { y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { y: "100%" }}
            transition={TROVE_SPRING}
            drag={prefersReduced ? false : "y"}
            dragConstraints={{ top: 0, bottom: 260 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 500) {
                onClose();
              }
            }}
            className="relative z-10 w-full sm:max-w-lg bg-[#FFFFFF] text-[#191C2B] rounded-t-[28px] sm:rounded-[28px] border border-[#E6E4DD] shadow-2xl overflow-hidden max-h-[86vh] flex flex-col"
          >
            <div className="pt-3 pb-1 flex justify-center sm:hidden">
              <div className="w-10 h-1 rounded-full bg-[#E6E4DD]" />
            </div>

            <div className="px-6 py-4 border-b border-[#E6E4DD] flex items-center justify-between gap-4">
              <h3 className="text-lg font-semibold tracking-tight text-[#191C2B]">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="w-9 h-9 rounded-full bg-[#F7F6F2] hover:bg-[#EFEDE6] flex items-center justify-center text-[#191C2B] cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") {
    return sheetTree;
  }
  return createPortal(sheetTree, document.body);
};

interface CircularProgressRingProps {
  fraction: number; // 0..1
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  progressColor?: string;
  children?: React.ReactNode;
}

export const CircularProgressRing: React.FC<CircularProgressRingProps> = ({
  fraction,
  size = 76,
  strokeWidth = 6,
  trackColor = "rgba(255,255,255,0.14)",
  progressColor = "#D8F36A",
  children,
}) => {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, fraction));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const targetOffset = circumference * (1 - clamped);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={progressColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={prefersReduced ? { strokeDashoffset: targetOffset } : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex items-center justify-center">
          {children}
        </div>
      )}
    </div>
  );
};

interface SavingsJarVisualProps {
  fraction: number; // 0..1
  size?: "sm" | "md" | "hero";
  theme?: "light" | "dark";
  contributionKey?: number;
  lastContributionUsd?: number;
  contributionCount?: number;
  onInspect?: () => void;
}

const CONFETTI_SPECS = [
  { tx: "-24px", ty: "-28px", color: "#D8F36A" },
  { tx: "26px", ty: "-26px", color: "#FF705F" },
  { tx: "-16px", ty: "-40px", color: "#596CFF" },
  { tx: "18px", ty: "-38px", color: "#7BD8B5" },
  { tx: "0px", ty: "-44px", color: "#B9A7FF" },
];

export const SavingsJarVisual: React.FC<SavingsJarVisualProps> = ({
  fraction,
  size = "hero",
  theme = "dark",
  contributionKey = 0,
  lastContributionUsd = 0,
  contributionCount = 3,
  onInspect,
}) => {
  const uid = useId().replace(/:/g, "");
  const prefersReduced = useReducedMotion();
  const clamped = fraction <= 0 ? 0.05 : Math.max(0.14, Math.min(1, fraction));
  const fillHeight = Math.round(clamped * 86);
  const fillY = 122 - fillHeight;

  const dims =
    size === "sm"
      ? { w: 60, h: 78 }
      : size === "md"
      ? { w: 84, h: 108 }
      : { w: 112, h: 142 };

  const rimStroke =
    theme === "dark" ? "rgba(255,255,255,0.34)" : "rgba(25,28,43,0.24)";
  const glassHighlight =
    theme === "dark" ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.85)";
  const vesselBg =
    theme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(25,28,43,0.04)";
  const lidFill = theme === "dark" ? "#30354F" : "#D4D2CA";
  const accentCollar = "#596CFF";
  const tickColor =
    theme === "dark" ? "rgba(255,255,255,0.34)" : "rgba(25,28,43,0.28)";

  const tokenDots = Math.min(12, Math.max(2, contributionCount));
  const isAnimating = contributionKey > 0;
  const isGoalReached = fraction >= 1;

  const visual = (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      data-testid={size === "hero" ? "central-savings-jar" : undefined}
      data-contributing={isAnimating ? "true" : "false"}
    >
      <AnimatePresence>
        {isAnimating && !prefersReduced && (
          <motion.div
            key={`drop-${contributionKey}`}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute -top-2 inset-x-0 flex flex-col items-center z-20"
          >
            {lastContributionUsd > 0 && (
              <motion.span
                initial={{ opacity: 0, y: 6, scale: 0.8 }}
                animate={{ opacity: [0, 1, 1, 0], y: -22, scale: 1 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="font-num tabular-nums text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#D8F36A] text-[#191C2B] shadow-sm"
              >
                +${Math.round(lastContributionUsd)}
              </motion.span>
            )}
            <motion.span
              initial={{ opacity: 0, y: -28, scale: 0.75 }}
              animate={{ opacity: [0, 1, 1, 0], y: 48, scale: [0.75, 1, 0.92, 0.45] }}
              transition={{ duration: 0.72, ease: [0.34, 1.38, 0.64, 1] }}
              className="mt-1 w-4 h-4 rounded-full bg-[#FF705F] border-2 border-[#D8F36A]"
            />
            {CONFETTI_SPECS.map((c, idx) => (
              <motion.span
                key={idx}
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: parseInt(c.tx, 10),
                  y: parseInt(c.ty, 10),
                  scale: [0.3, 1.1, 0.6],
                  rotate: 140,
                }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="absolute top-3 w-2 h-2 rounded-xs"
                style={{ backgroundColor: c.color }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.svg
        key={isAnimating ? `jar-pulse-${contributionKey}` : "jar-steady"}
        width={dims.w}
        height={dims.h}
        viewBox="0 0 110 142"
        fill="none"
        aria-hidden="true"
        animate={
          isAnimating && !prefersReduced
            ? { scale: [1, 1.06, 0.98, 1] }
            : { scale: 1 }
        }
        transition={
          isAnimating && !prefersReduced
            ? { duration: 0.48, ease: [0.22, 1, 0.36, 1] }
            : TROVE_BOUNCE
        }
        className="shrink-0"
      >
        <defs>
          <clipPath id={`jar-clip-${uid}`}>
            <rect x="17" y="26" width="76" height="98" rx="22" />
          </clipPath>
          <linearGradient id={`jar-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isGoalReached ? "#D8F36A" : "#7BD8B5"} />
            <stop offset="58%" stopColor={isGoalReached ? "#7BD8B5" : "#596CFF"} />
            <stop offset="100%" stopColor="#191C2B" />
          </linearGradient>
        </defs>

        <ellipse
          cx="55"
          cy="132"
          rx="36"
          ry="5"
          fill={theme === "dark" ? "rgba(0,0,0,0.38)" : "rgba(25,28,43,0.1)"}
        />

        {/* Sleek Lid & Electric Blue Collar */}
        <rect x="31" y="7" width="48" height="12" rx="4.5" fill={lidFill} />
        <rect x="35" y="18" width="40" height="5" rx="2.5" fill={accentCollar} />

        {/* Vessel Body */}
        <rect
          x="17"
          y="26"
          width="76"
          height="98"
          rx="22"
          fill={vesselBg}
          stroke={rimStroke}
          strokeWidth="1.7"
        />

        {/* Animated Fill + Acid Lime / Vivid Coral Coins */}
        <g clipPath={`url(#jar-clip-${uid})`}>
          <motion.rect
            x="14"
            width="84"
            fill={`url(#jar-fill-${uid})`}
            initial={false}
            animate={{ y: fillY, height: fillHeight + 14 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          />

          <path
            d={`M12 ${fillY} Q34 ${fillY - 4} 55 ${fillY} T98 ${fillY} L98 ${fillY + 14} L12 ${fillY + 14} Z`}
            fill="rgba(255,255,255,0.26)"
            className="animate-jar-wave"
          />

          {Array.from({ length: tokenDots }).map((_, i) => {
            const cx = 25 + ((i * 15) % 60);
            const cy = 117 - (i >= 6 ? 7 : 0);
            const coinColor =
              i % 3 === 0 ? "#D8F36A" : i % 2 === 0 ? "#FF705F" : "#B9A7FF";
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={size === "hero" ? 4.2 : 3.2}
                fill={coinColor}
                opacity={0.95}
              />
            );
          })}
        </g>

        <path
          d="M25 38 L25 110"
          stroke={glassHighlight}
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <line x1="76" y1="50" x2="86" y2="50" stroke={tickColor} strokeWidth="1.4" strokeLinecap="round" />
        <line x1="78" y1="74" x2="86" y2="74" stroke={tickColor} strokeWidth="1.4" strokeLinecap="round" />
        <line x1="76" y1="98" x2="86" y2="98" stroke={tickColor} strokeWidth="1.4" strokeLinecap="round" />
      </motion.svg>
    </div>
  );

  if (!onInspect) return visual;

  return (
    <motion.button
      type="button"
      onClick={onInspect}
      whileTap={prefersReduced ? undefined : { scale: 0.96 }}
      whileHover={prefersReduced ? undefined : { scale: 1.03 }}
      transition={TROVE_SPRING}
      aria-label="Inspect savings jar details"
      className="cursor-pointer rounded-3xl p-1 focus-visible:outline-2 focus-visible:outline-[#596CFF]"
    >
      {visual}
    </motion.button>
  );
};

interface AnimatedProgressBarProps {
  fraction: number; // 0..1
  color?: string;
  trackColor?: string;
  heightClass?: string;
}

export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  fraction,
  color = "#596CFF",
  trackColor = "#EFEDE6",
  heightClass = "h-2",
}) => {
  const prefersReduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, fraction));

  return (
    <div
      className={`w-full rounded-full overflow-hidden ${heightClass}`}
      style={{ backgroundColor: trackColor }}
      aria-hidden="true"
    >
      <motion.div
        initial={prefersReduced ? { scaleX: clamped } : { scaleX: 0 }}
        animate={{ scaleX: clamped }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        style={{
          backgroundColor: color,
          transformOrigin: "left",
        }}
        className="w-full h-full rounded-full"
      />
    </div>
  );
};

interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
  activeColor?: string;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onToggle,
  label,
  activeColor = "#596CFF",
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="relative inline-flex items-center w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#596CFF]"
      style={{ backgroundColor: checked ? activeColor : "#D8D5CC" }}
    >
      <motion.span
        layout={!prefersReduced}
        transition={TROVE_SPRING}
        className={`w-5 h-5 rounded-full bg-white shadow-sm ${
          checked ? "ml-auto" : "mr-auto"
        }`}
      />
    </button>
  );
};
