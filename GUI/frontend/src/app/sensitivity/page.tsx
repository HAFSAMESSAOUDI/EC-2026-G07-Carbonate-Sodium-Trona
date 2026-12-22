"use client";

import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Play, Sparkles, TrendingUp } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Heatmap2D } from "@/components/Diagrams";
import { ExportMenu } from "@/components/ExportMenu";
import { exportCsvDownload } from "@/lib/export-utils";
import {
  SENSITIVITY_INPUT_META,
  SENSITIVITY_OUTPUT_META,
  SensitivityInputKey,
  SensitivityOutputKey,
} from "@/lib/core";
import { formatNum } from "@/lib/utils";

type Mode = "1d" | "2d" | "tornado" | "montecarlo";

interface Res1D {
  series: Array<{ x: number; y: number; yieldPct: number; sigma: number }>;
  nominal: { x: number; y: number };
  optimum: { x: number; y: number };
  interpretationFr: string;
  interpretationEn: string;
}

interface Res2D {
  xVals: number[];
  yVals: number[];
  z: number[][];
  minZ: number;
  maxZ: number;
  best: { x: number; y: number; z: number };
}

interface ResTornado {
  nominalVal: number;
  relDeltaPct: number;
  bars: Array<{ key: string; labelFr: string; labelEn: string; lowDelta: number; highDelta: number; span: number }>;
}

interface ResMC {
  n: number;
  mean: number;
  p5: number;
  p50: number;
  p95: number;
  histogram: Array<{ bin: string; range: string; count: number }>;
}

interface OptimalPt {
  T_C: number;
  evapFraction: number;
  yieldPct: number;
  sigma: number;
  specificEnergy_kWh_t: number;
  purityPct: number;
}

export default function SensitivityPage() {
  const { lang, params, setParams, toast } = useApp();
  const [mode, setMode] = useState<Mode>("1d");
  const [inputKey, setInputKey] = useState<SensitivityInputKey>("evapFraction");
  const [yInputKey, setYInputKey] = useState<SensitivityInputKey>("crystTemp_C");
  const [outputKey, setOutputKey] = useState<SensitivityOutputKey>("overallYield_pct");
  const [points, setPoints] = useState(18);
  const [loading, setLoading] = useState(false);

  const [res1d, setRes1d] = useState<Res1D | null>(null);
  const [res2d, setRes2d] = useState<Res2D | null>(null);
  const [resTornado, setResTornado] = useState<ResTornado | null>(null);
  const [resMC, setResMC] = useState<ResMC | null>(null);
  const [optimal, setOptimal] = useState<OptimalPt | null>(null);

  const runAnalysis = async (targetMode: Mode = mode) => {
    setLoading(true);
    try {
      const resp = await fetch("/api/sensitivity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: targetMode,
          params,
          inputKey,
          xKey: inputKey,
          yKey: yInputKey,
          outputKey,
          points,
          grid: 9,
          relDelta: 0.15,
          nSamples: 160,
        }),
      });
      const data = await resp.json();
      if (targetMode === "1d") setRes1d(data);
      if (targetMode === "2d") setRes2d(data);
      if (targetMode === "tornado") setResTornado(data);
      if (targetMode === "montecarlo") setResMC(data);
    } finally {
      setLoading(false);
    }
  };

  const runOptimizer = async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/sensitivity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "optimize", params, maxSigma: 0.09 }),
      });
      const data = await resp.json();
      setOptimal(data.optimal ?? null);
      if (data.optimal) {
        toast(
          lang === "fr"
            ? `Optimum trouvé : T=${data.optimal.T_C} °C, évap=${(data.optimal.evapFraction * 100).toFixed(0)} %`
            : `Optimal found: T=${data.optimal.T_C}°C, evap=${(data.optimal.evapFraction * 100).toFixed(0)}%`,
          "ok"
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runAnalysis(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const inMeta = SENSITIVITY_INPUT_META[inputKey];
  const outMeta = SENSITIVITY_OUTPUT_META[outputKey];

  return (
    <div className="space-y-6 pb-10">
      {/* Header Controls */}
      <div className="panel-warm flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Étude de sensibilité & optimisation" : "Sensitivity Analysis & Optimization"}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === "fr"
              ? "Explorez l'impact des variables opératoires sur le rendement, la pureté, L₅₀, σ et l'énergie spécifique."
              : "Explore how operating variables affect yield, purity, L₅₀, σ, and specific energy."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={runOptimizer}
            className="flex items-center gap-1.5 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-bold text-[var(--brown-900)] hover:bg-[var(--surface-2)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
            {lang === "fr" ? "Optimiser (σ contraint)" : "Optimize (σ constrained)"}
          </button>
          <ExportMenu
            onExportCsv={() => {
              if (res1d) {
                exportCsvDownload(
                  `Sensibilite 1D ${inputKey}.csv`,
                  `Sensitivity 1D - ${inputKey} vs ${outputKey}`,
                  [inputKey, outputKey, "OverallYield_pct", "Sigma"],
                  res1d.series.map((s) => [s.x, s.y, s.yieldPct, s.sigma]),
                  lang
                );
                toast("CSV exporté", "ok");
              }
            }}
            onExportPdf={() => {
              toast(lang === "fr" ? "Export PDF depuis Résultats → Rapport complet" : "Use Results → Full PDF report", "info");
            }}
          />
        </div>
      </div>

      {/* Mode tabs + Selectors */}
      <div className="panel-card space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "1d", fr: "Courbe 1D", en: "1D Sweep" },
            { id: "2d", fr: "Heatmap 2D", en: "2D Heatmap" },
            { id: "tornado", fr: "Tornado (±15 %)", en: "Tornado (±15%)" },
            { id: "montecarlo", fr: "Monte-Carlo", en: "Monte-Carlo" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as Mode)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                mode === tab.id ? "bg-[#7A3B10] text-[#FFFAF3] shadow" : "bg-[var(--surface)] text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
              }`}
            >
              {lang === "fr" ? tab.fr : tab.en}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(mode === "1d" || mode === "2d") && (
            <label className="block text-xs font-semibold">
              <span className="text-[var(--muted)]">{lang === "fr" ? "Variable d'entrée (X)" : "Input variable (X)"}</span>
              <select
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value as SensitivityInputKey)}
                className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-3 py-2 text-xs font-bold"
              >
                {Object.entries(SENSITIVITY_INPUT_META).map(([k, v]) => (
                  <option key={k} value={k}>{lang === "fr" ? v.labelFr : v.labelEn} ({v.unit})</option>
                ))}
              </select>
            </label>
          )}
          {mode === "2d" && (
            <label className="block text-xs font-semibold">
              <span className="text-[var(--muted)]">{lang === "fr" ? "Variable Y" : "Input variable (Y)"}</span>
              <select
                value={yInputKey}
                onChange={(e) => setYInputKey(e.target.value as SensitivityInputKey)}
                className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-3 py-2 text-xs font-bold"
              >
                {Object.entries(SENSITIVITY_INPUT_META).map(([k, v]) => (
                  <option key={k} value={k}>{lang === "fr" ? v.labelFr : v.labelEn} ({v.unit})</option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-xs font-semibold">
            <span className="text-[var(--muted)]">{lang === "fr" ? "Variable de sortie" : "Output metric"}</span>
            <select
              value={outputKey}
              onChange={(e) => setOutputKey(e.target.value as SensitivityOutputKey)}
              className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-3 py-2 text-xs font-bold"
            >
              {Object.entries(SENSITIVITY_OUTPUT_META).map(([k, v]) => (
                <option key={k} value={k}>{lang === "fr" ? v.labelFr : v.labelEn} ({v.unit})</option>
              ))}
            </select>
          </label>
          {mode === "1d" && (
            <label className="block text-xs font-semibold">
              <span className="text-[var(--muted)]">{lang === "fr" ? "Nombre de points" : "Points"}: {points}</span>
              <input type="range" min={8} max={32} value={points} onChange={(e) => setPoints(Number(e.target.value))} className="trona-slider mt-3" />
            </label>
          )}
          <div className="flex items-end">
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAnalysis(mode)}
              className="btn-trona flex w-full items-center justify-center gap-2 py-2.5 text-xs"
            >
              <Play className="h-3.5 w-3.5" />
              {loading ? (lang === "fr" ? "Calcul…" : "Running…") : (lang === "fr" ? "Lancer le balayage" : "Run sweep")}
            </button>
          </div>
        </div>
      </div>

      {/* Optimal banner */}
      {optimal && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#3F8F5B]/50 bg-[#3F8F5B]/12 p-4 text-xs">
          <div>
            <strong className="font-display uppercase text-[#3F8F5B]">
              {lang === "fr" ? "Point optimal détecté (sous σ ≤ 0,09 & pureté ≥ 96,5 %)" : "Optimal operating point (σ ≤ 0.09 & purity ≥ 96.5%)"}
            </strong>
            <p className="mt-0.5 text-[var(--text)]">
              T = <strong>{optimal.T_C} °C</strong> · {lang === "fr" ? "Évap." : "Evap."} = <strong>{(optimal.evapFraction * 100).toFixed(0)} %</strong> · {lang === "fr" ? "Rendement" : "Yield"} = <strong>{formatNum(optimal.yieldPct, 1, lang)} %</strong> · σ = <strong>{formatNum(optimal.sigma, 3, lang)}</strong> · {optimal.specificEnergy_kWh_t} kWh/t
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setParams((p) => ({ ...p, crystTemp_C: optimal.T_C, evapFraction: optimal.evapFraction }));
              toast(lang === "fr" ? "Optimum appliqué à la simulation !" : "Optimal values applied!", "ok");
            }}
            className="btn-trona px-4 py-2 text-xs"
          >
            {lang === "fr" ? "Appliquer à la simulation" : "Apply to simulation"}
          </button>
        </div>
      )}

      {/* Results Display */}
      {mode === "1d" && res1d && (
        <div className="panel-card space-y-4 p-5">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={res1d.series} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                <XAxis dataKey="x" type="number" domain={["auto", "auto"]} tick={{ fontSize: 11 }} label={{ value: `${lang === "fr" ? inMeta.labelFr : inMeta.labelEn} (${inMeta.unit})`, position: "insideBottom", offset: -3, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit={` ${outMeta.unit}`} />
                <Tooltip contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }} />
                <Line type="monotone" dataKey="y" name={lang === "fr" ? outMeta.labelFr : outMeta.labelEn} stroke="#7A3B10" strokeWidth={2.8} dot={{ r: 3, fill: "#C8742B" }} />
                <ReferenceDot x={res1d.nominal.x} y={res1d.nominal.y} r={7} fill="#3F8F5B" stroke="#FFFAF3" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="rounded-xl border-l-4 border-[var(--accent)] bg-[var(--surface)] p-4 text-xs leading-relaxed">
            <strong className="font-bold text-[var(--brown-900)]">
              {lang === "fr" ? "Interprétation automatique : " : "Auto-interpretation: "}
            </strong>
            {lang === "fr" ? res1d.interpretationFr : res1d.interpretationEn}
          </div>
        </div>
      )}

      {mode === "2d" && res2d && (
        <div className="panel-card p-5">
          <div className="mb-3 flex flex-wrap justify-between text-xs">
            <strong className="text-[var(--brown-900)]">{lang === "fr" ? outMeta.labelFr : outMeta.labelEn} ({outMeta.unit})</strong>
            <span className="text-[var(--ok)] font-bold">
              Max: {formatNum(res2d.best.z, 2, lang)} {outMeta.unit} (x={res2d.best.x}, y={res2d.best.y})
            </span>
          </div>
          <Heatmap2D
            xVals={res2d.xVals}
            yVals={res2d.yVals}
            z={res2d.z}
            minZ={res2d.minZ}
            maxZ={res2d.maxZ}
            xLabel={lang === "fr" ? inMeta.labelFr : inMeta.labelEn}
            yLabel={lang === "fr" ? SENSITIVITY_INPUT_META[yInputKey].labelFr : SENSITIVITY_INPUT_META[yInputKey].labelEn}
            unit={outMeta.unit}
            lang={lang}
          />
        </div>
      )}

      {mode === "tornado" && resTornado && (
        <div className="panel-card p-5">
          <div className="mb-2 text-xs text-[var(--muted)]">
            Nominal: <strong>{formatNum(resTornado.nominalVal, 2, lang)} {outMeta.unit}</strong> (±{resTornado.relDeltaPct}%)
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={resTornado.bars.map((b) => ({
                  name: lang === "fr" ? b.labelFr : b.labelEn,
                  low: b.lowDelta,
                  high: b.highDelta,
                }))}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 40, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }} />
                <ReferenceLine x={0} stroke="var(--brown-900)" strokeWidth={1.5} />
                <Bar dataKey="low" name={`-${resTornado.relDeltaPct}%`} fill="#7FB4DE" radius={[4, 0, 0, 4]} />
                <Bar dataKey="high" name={`+${resTornado.relDeltaPct}%`} fill="#C8742B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {mode === "montecarlo" && resMC && (
        <div className="panel-card space-y-4 p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--surface)] p-3 text-center">
              <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Moyenne (N={resMC.n})</div>
              <div className="font-display text-lg font-extrabold text-[var(--brown-900)]">{formatNum(resMC.mean, 2, lang)}</div>
            </div>
            <div className="rounded-xl bg-[var(--surface)] p-3 text-center">
              <div className="text-[10px] font-bold uppercase text-[var(--muted)]">P5</div>
              <div className="font-display text-lg font-extrabold text-[var(--err)]">{formatNum(resMC.p5, 2, lang)}</div>
            </div>
            <div className="rounded-xl bg-[var(--surface)] p-3 text-center">
              <div className="text-[10px] font-bold uppercase text-[var(--muted)]">P50</div>
              <div className="font-display text-lg font-extrabold text-[var(--accent)]">{formatNum(resMC.p50, 2, lang)}</div>
            </div>
            <div className="rounded-xl bg-[var(--surface)] p-3 text-center">
              <div className="text-[10px] font-bold uppercase text-[var(--muted)]">P95</div>
              <div className="font-display text-lg font-extrabold text-[var(--ok)]">{formatNum(resMC.p95, 2, lang)}</div>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resMC.histogram}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                <XAxis dataKey="bin" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }} />
                <Bar dataKey="count" name="Fréquence" fill="#7A3B10" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
