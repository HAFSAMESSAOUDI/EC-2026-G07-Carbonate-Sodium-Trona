"use client";

import React from "react";
import { formatNum, Lang } from "@/lib/utils";
import type { SimulationResult } from "@/lib/core";

/** Diagramme de flux Sankey SVG de la matière globale du procédé */
export function SankeyDiagram({ sim, lang }: { sim: SimulationResult; lang: Lang }) {
  const ore = sim.kpis.oreFeed_kg_h;
  const water = sim.streams["12"]?.totalMass_kg_h ?? 0;
  const totalIn = ore + water;
  const offgas = sim.streams["CA001_G"]?.totalMass_kg_h ?? 0;
  const mud = sim.streams["4"]?.totalMass_kg_h ?? 0;
  const evap = sim.streams["7"]?.totalMass_kg_h ?? 0;
  const filtrate = sim.streams["10"]?.totalMass_kg_h ?? 0;
  const dryerV = sim.streams["D001_V"]?.totalMass_kg_h ?? 0;
  const product = sim.kpis.productAnhydrous_kg_h;

  const outs = [
    { label: lang === "fr" ? "Vapeur évap. (7)" : "Evap. vapor (7)", val: evap, color: "#7FB4DE" },
    { label: lang === "fr" ? "Filtrat / purge (9)" : "Filtrate / purge (9)", val: filtrate, color: "#C8742B" },
    { label: lang === "fr" ? "Na₂CO₃ dense" : "Dense Na₂CO₃", val: product, color: "#3F8F5B" },
    ...(offgas > 1 ? [{ label: "CO₂ + H₂O (CA-001)", val: offgas, color: "#B8442F" }] : []),
    { label: lang === "fr" ? "Vapeur séchage" : "Dryer vapor", val: dryerV, color: "#9CC7EA" },
    ...(mud > 0.5 ? [{ label: lang === "fr" ? "Boues SiO₂ (4)" : "SiO₂ sludge (4)", val: mud, color: "#7C6552" }] : []),
  ];

  const H = 260;
  const W = 720;
  const maxH = 190;
  const scale = maxH / Math.max(1, totalIn);

  let yLeft = 36;
  const leftNodes = [
    { label: lang === "fr" ? "Minerai Trona (11)" : "Trona ore (11)", val: ore, color: "#D9923F" },
    { label: lang === "fr" ? "Eau diss. (12)" : "Diss. water (12)", val: water, color: "#5DA0D1" },
  ].map((n) => {
    const h = Math.max(14, n.val * scale);
    const node = { ...n, y: yLeft, h };
    yLeft += h + 14;
    return node;
  });

  let yRight = 24;
  const totalOutH = outs.reduce((a, o) => a + Math.max(10, o.val * scale) + 10, 0);
  const rightScale = totalOutH > 225 ? 215 / totalOutH : 1;
  const rightNodes = outs.map((o) => {
    const h = Math.max(10, o.val * scale * rightScale);
    const node = { ...o, y: yRight, h };
    yRight += h + 10 * rightScale;
    return node;
  });

  let yMidAcc = 38;
  const midX = 330;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[560px]" role="img" aria-label="Sankey mass flow">
        {/* Left flows to mixer hub */}
        {leftNodes.map((n) => {
          const y1 = n.y + n.h / 2;
          const y2 = yMidAcc + n.h / 2;
          yMidAcc += n.h;
          return (
            <path
              key={n.label}
              d={`M 165 ${y1} C 245 ${y1}, 250 ${y2}, ${midX} ${y2}`}
              fill="none"
              stroke={n.color}
              strokeWidth={Math.max(4, n.h)}
              opacity="0.38"
            />
          );
        })}

        {/* Hub to right outputs */}
        {(() => {
          let midOutY = 38;
          return rightNodes.map((o) => {
            const y1 = midOutY + o.h / 2;
            midOutY += o.h;
            const y2 = o.y + o.h / 2;
            return (
              <path
                key={o.label}
                d={`M ${midX + 26} ${y1} C 440 ${y1}, 455 ${y2}, 530 ${y2}`}
                fill="none"
                stroke={o.color}
                strokeWidth={Math.max(3, o.h)}
                opacity="0.45"
              />
            );
          });
        })()}

        {/* Left nodes */}
        {leftNodes.map((n) => (
          <g key={n.label}>
            <rect x="148" y={n.y} width="18" height={n.h} rx="4" fill={n.color} />
            <text x="140" y={n.y + n.h / 2 - 4} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--brown-900)">
              {n.label}
            </text>
            <text x="140" y={n.y + n.h / 2 + 10} textAnchor="end" fontSize="10" fill="var(--muted)">
              {formatNum(n.val, 0, lang)} kg/h
            </text>
          </g>
        ))}

        {/* Center Process Hub */}
        <rect x={midX} y="32" width="26" height={maxH + 14} rx="8" fill="#7A3B10" />
        <text x={midX + 13} y={maxH / 2 + 40} textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFAF3" transform={`rotate(-90 ${midX + 13} ${maxH / 2 + 40})`}>
          {lang === "fr" ? "PROCÉDÉ TRONA" : "TRONA PLANT"}
        </text>

        {/* Right nodes */}
        {rightNodes.map((o) => (
          <g key={o.label}>
            <rect x="530" y={o.y} width="18" height={o.h} rx="4" fill={o.color} />
            <text x="556" y={o.y + o.h / 2 + 3} fontSize="10.5" fontWeight="700" fill="var(--brown-900)">
              {o.label} — {formatNum(o.val, 0, lang)} kg/h
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Carte de chaleur 2D interactive (Sensibilité) */
export function Heatmap2D({
  xVals,
  yVals,
  z,
  minZ,
  maxZ,
  xLabel,
  yLabel,
  unit,
  lang,
}: {
  xVals: number[];
  yVals: number[];
  z: number[][];
  minZ: number;
  maxZ: number;
  xLabel: string;
  yLabel: string;
  unit: string;
  lang: Lang;
}) {
  const [hover, setHover] = React.useState<{ x: number; y: number; val: number } | null>(null);
  const cols = xVals.length;
  const rows = yVals.length;

  const colorFor = (v: number) => {
    const t = maxZ > minZ ? Math.max(0, Math.min(1, (v - minZ) / (maxZ - minZ))) : 0.5;
    // Warm cream -> amber -> rich burnt brown
    const r = Math.round(251 - t * 135);
    const g = Math.round(235 - t * 175);
    const b = Math.round(214 - t * 195);
    return `rgb(${r},${g},${b})`;
  };

  return (
    <div className="w-full overflow-x-auto">
      <div className="mb-2 flex items-center justify-between text-xs text-[var(--muted)]">
        <span>{yLabel} ↑ / {xLabel} →</span>
        <span className="font-mono font-bold text-[var(--brown-900)]">
          {hover
            ? `x=${formatNum(hover.x, 2, lang)}, y=${formatNum(hover.y, 1, lang)} → ${formatNum(hover.val, 2, lang)} ${unit}`
            : `[${formatNum(minZ, 1, lang)} – ${formatNum(maxZ, 1, lang)} ${unit}]`}
        </span>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `56px repeat(${cols}, minmax(34px, 1fr))` }}>
        {z.slice().reverse().map((row, rRevIdx) => {
          const rIdx = rows - 1 - rRevIdx;
          return (
            <React.Fragment key={rIdx}>
              <div className="flex items-center justify-end pr-2 text-[10px] font-bold text-[var(--muted)]">
                {formatNum(yVals[rIdx], 1, lang)}
              </div>
              {row.map((val, cIdx) => {
                const t = maxZ > minZ ? (val - minZ) / (maxZ - minZ) : 0.5;
                return (
                  <button
                    type="button"
                    key={cIdx}
                    onMouseEnter={() => setHover({ x: xVals[cIdx], y: yVals[rIdx], val })}
                    className="flex h-9 items-center justify-center rounded-md text-[10px] font-bold transition hover:ring-2 hover:ring-[#7A3B10]"
                    style={{
                      backgroundColor: colorFor(val),
                      color: t > 0.55 ? "#FFFAF3" : "#3B2616",
                    }}
                  >
                    {formatNum(val, 1, lang)}
                  </button>
                );
              })}
            </React.Fragment>
          );
        })}
        <div />
        {xVals.map((xv, i) => (
          <div key={i} className="pt-1 text-center text-[10px] font-bold text-[var(--muted)]">
            {formatNum(xv, 2, lang)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Schéma interactif du bilan d'un cristalliseur (boîtes + flèches A, V, L, C, P) */
export function CrystallizerBalanceSchematic({ sim, lang }: { sim: SimulationResult; lang: Lang }) {
  const A = sim.streams["3"]?.totalMass_kg_h ?? 0;
  const V = sim.streams["7"]?.totalMass_kg_h ?? 0;
  const C = sim.kpis.crystalsHydrated_kg_h;
  const L = sim.streams["10"]?.totalMass_kg_h ?? 0;
  return (
    <svg viewBox="0 0 640 230" className="h-auto w-full" role="img" aria-label="Crystallizer balance schematic">
      <defs>
        <marker id="arrTrona" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#7A3B10" />
        </marker>
      </defs>
      {/* Vessel */}
      <rect x="235" y="65" width="170" height="105" rx="22" fill="var(--surface-2)" stroke="#7A3B10" strokeWidth="3" />
      <text x="320" y="108" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--brown-900)">
        E-002 / B4
      </text>
      <text x="320" y="128" textAnchor="middle" fontSize="10.5" fill="var(--muted)">
        {lang === "fr" ? "Cristalliseur" : "Crystallizer"} · {formatNum(sim.streams["8"]?.T_C ?? 85, 0, lang)} °C
      </text>
      <text x="320" y="148" textAnchor="middle" fontSize="10" fontWeight="700" fill="#3F8F5B">
        X_C = {formatNum(sim.crystallizationPhase.X_C, 3, lang)}
      </text>

      {/* Feed A */}
      <line x1="60" y1="118" x2="228" y2="118" stroke="#7A3B10" strokeWidth="3" markerEnd="url(#arrTrona)" />
      <text x="140" y="104" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="var(--brown-900)">A = {formatNum(A, 0, lang)} kg/h</text>
      <text x="140" y="136" textAnchor="middle" fontSize="10" fill="var(--muted)">X_A = {formatNum(sim.kpis.brineConcBeforeEvap_pct, 1, lang)} %</text>

      {/* Vapor V */}
      <line x1="320" y1="65" x2="320" y2="20" stroke="#7FB4DE" strokeWidth="3" markerEnd="url(#arrTrona)" />
      <text x="335" y="34" fontSize="11.5" fontWeight="800" fill="var(--brown-900)">V = {formatNum(V, 0, lang)} kg/h ({lang === "fr" ? "vapeur" : "vapor"})</text>

      {/* Crystals C */}
      <line x1="405" y1="145" x2="565" y2="145" stroke="#3F8F5B" strokeWidth="3" markerEnd="url(#arrTrona)" />
      <text x="488" y="133" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#3F8F5B">C = {formatNum(C, 0, lang)} kg/h</text>
      <text x="488" y="162" textAnchor="middle" fontSize="10" fill="var(--muted)">{lang === "fr" ? "Cristaux" : "Crystals"}</text>

      {/* Mother liquor L/P */}
      <line x1="405" y1="90" x2="565" y2="90" stroke="#C8742B" strokeWidth="3" markerEnd="url(#arrTrona)" />
      <text x="488" y="79" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#C8742B">L + P = {formatNum(L, 0, lang)} kg/h</text>
      <text x="488" y="106" textAnchor="middle" fontSize="10" fill="var(--muted)">X_L = {formatNum(sim.kpis.brineConcSat_pct, 1, lang)} %</text>

      {/* Equation caption */}
      <text x="320" y="206" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--brown-700)">
        A = V + L + C  →  {formatNum(A, 0, lang)} = {formatNum(V, 0, lang)} + {formatNum(L, 0, lang)} + {formatNum(C, 0, lang)} kg/h
      </text>
    </svg>
  );
}

/** Schéma d'évaporateur simple / double / triple effet interactif */
export function MultiEffectEvapDiagram({ effects, lang }: { effects: 1 | 2 | 3; lang: Lang }) {
  const arr = Array.from({ length: effects }, (_, i) => i + 1);
  const econ = effects === 1 ? "0,9" : effects === 2 ? "1,85" : "2,65";
  const steamT = 135;
  const stepT = (steamT - 80) / effects;

  return (
    <div className="space-y-2">
      <svg viewBox="0 0 660 190" className="h-auto w-full" role="img" aria-label="Multi-effect evaporator">
        <defs>
          <marker id="arrEvap" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#C8742B" />
          </marker>
        </defs>
        {/* Live steam inlet */}
        <line x1="15" y1="95" x2="72" y2="95" stroke="#B8442F" strokeWidth="3" markerEnd="url(#arrEvap)" />
        <text x="15" y="82" fontSize="10" fontWeight="700" fill="#B8442F">{lang === "fr" ? "Vapeur vive" : "Live steam"}</text>
        <text x="15" y="114" fontSize="9.5" fill="var(--muted)">{steamT} °C</text>

        {arr.map((n, idx) => {
          const x = 85 + idx * 180;
          const tLiq = steamT - (idx + 1) * stepT;
          const conc = 25 + ((idx + 1) * 35) / effects;
          return (
            <g key={n}>
              <rect x={x} y="42" width="115" height="106" rx="18" fill="var(--surface-2)" stroke="#7A3B10" strokeWidth="2.5" />
              <rect x={x + 6} y="92" width="103" height="50" rx="10" fill="#7FB4DE" opacity="0.38" />
              <text x={x + 57} y="68" textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--brown-900)">
                {lang === "fr" ? `Effet ${n}` : `Effect ${n}`}
              </text>
              <text x={x + 57} y="85" textAnchor="middle" fontSize="10" fill="var(--muted)">
                T = {tLiq.toFixed(0)} °C
              </text>
              <text x={x + 57} y="120" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--brown-900)">
                ≈ {conc.toFixed(0)} %
              </text>
              {idx < effects - 1 && (
                <>
                  <path d={`M ${x + 57} 42 L ${x + 57} 22 L ${x + 152} 22 L ${x + 152} 95 L ${x + 178} 95`} fill="none" stroke="#C8742B" strokeWidth="2.5" strokeDasharray="5 3" markerEnd="url(#arrEvap)" />
                  <text x={x + 128} y="15" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#C8742B">
                    {lang === "fr" ? "Vapeur" : "Vapor"} {n}
                  </text>
                </>
              )}
              <line x1={x + 57} y1="148" x2={x + 57} y2="176" stroke="#5DA0D1" strokeWidth="2" markerEnd="url(#arrEvap)" />
              <text x={x + 57} y="186" textAnchor="middle" fontSize="9" fill="var(--muted)">{lang === "fr" ? "Condensat" : "Condensate"}</text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-2)]/70 px-3 py-2 text-xs">
        <span className="font-semibold text-[var(--brown-900)]">
          {lang === "fr" ? "Économie de vapeur estimée :" : "Estimated steam economy:"}{" "}
          <strong className="text-[var(--accent)]">≈ {econ} kg eau / kg vapeur vive</strong>
        </span>
        <span className="text-[var(--muted)]">
          ΔT / {lang === "fr" ? "effet" : "effect"} ≈ {stepT.toFixed(1)} K ({lang === "fr" ? "hors BPE" : "excl. BPE"})
        </span>
      </div>
    </div>
  );
}
