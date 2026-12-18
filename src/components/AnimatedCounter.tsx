import React, { useEffect, useRef, useState } from "react";
import { formatUsd } from "../lib/funnelMath";

interface AnimatedCounterProps {
  value: number;
  mode?: "usd" | "integer" | "percent";
  durationMs?: number;
  className?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  mode = "usd",
  durationMs = 460,
  className = "",
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || Math.abs(currentRef.current - value) < 0.01) {
      currentRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = currentRef.current;
    const delta = value - startValue;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startValue + delta * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  const rounded = Math.round(displayValue);
  const formatted =
    mode === "usd"
      ? formatUsd(rounded)
      : mode === "percent"
      ? `${rounded}%`
      : String(rounded);

  return <span className={`font-num tabular-nums ${className}`}>{formatted}</span>;
};
