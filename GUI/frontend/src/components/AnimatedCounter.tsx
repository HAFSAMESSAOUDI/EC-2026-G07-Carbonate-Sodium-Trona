"use client";

import React, { useEffect, useState } from "react";
import { formatNum, Lang } from "@/lib/utils";
import { useApp } from "./AppProvider";

export function AnimatedCounter({
  value,
  digits = 1,
  suffix = "",
  lang: propLang,
}: {
  value: number;
  digits?: number;
  suffix?: string;
  lang?: Lang;
}) {
  const { lang: ctxLang, reduceMotion } = useApp();
  const lang = propLang ?? ctxLang;
  const [display, setDisplay] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const from = 0;
    const dur = 750;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduceMotion]);

  return (
    <span className="tabular-nums">
      {formatNum(display, digits, lang)}
      {suffix}
    </span>
  );
}
