"use client";
import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { money } from "@/lib/format";

/** Counts up to a number in under a quarter of a second. Skipped for reduced motion. */
export function CountUp({ value, as = "int", className }: { value: number; as?: "int" | "money"; className?: string }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(value);
  const prev = useRef(0);
  useEffect(() => {
    if (reduce) { setN(value); prev.current = value; return; }
    const controls = animate(prev.current, value, { duration: 0.24, ease: "easeOut", onUpdate: (v) => setN(v) });
    prev.current = value;
    return () => controls.stop();
  }, [value, reduce]);
  const shown = as === "money" ? money(Math.round(n / 100) * 100 === Math.round(value / 100) * 100 ? value : Math.round(n / 100) * 100, {}) : Math.round(n).toLocaleString("sr-Latn-RS");
  return <span className={className}>{shown}</span>;
}

