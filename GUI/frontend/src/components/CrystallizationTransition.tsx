"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";

/**
 * Transition « cristallisation » : éclats polygonaux diagonaux couleur trona
 * traversant brièvement l'écran lors d'un changement de section.
 */
export function CrystallizationTransition() {
  const pathname = usePathname();
  const { reduceMotion } = useApp();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (reduceMotion) return;
    setActive(true);
    const id = setTimeout(() => setActive(false), 680);
    return () => clearTimeout(id);
  }, [pathname, reduceMotion]);

  if (!active || reduceMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <div className="animate-shard-sweep absolute -inset-24 flex items-center justify-center opacity-0">
        <div
          className="h-[160%] w-[28%] rotate-[22deg]"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(251,235,214,0.42) 30%, rgba(200,116,43,0.34) 55%, rgba(245,221,191,0.18) 80%, transparent 100%)",
          }}
        />
        <div
          className="-ml-28 h-[150%] w-[10%] rotate-[22deg]"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(127,180,222,0.28) 50%, transparent 100%)",
          }}
        />
      </div>
    </div>
  );
}
