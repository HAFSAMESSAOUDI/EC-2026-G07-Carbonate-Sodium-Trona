/**
 * Moteur d'étude de sensibilité : balayage 1D, carte 2D, diagramme Tornado (±10/20%),
 * simulation Monte-Carlo et optimisation sous contrainte de sursaturation σ.
 */

import { SimulationParams } from "./constants";
import { runFlowsheet, SimulationResult } from "./flowsheet";

export type SensitivityInputKey =
  | "evapFraction"
  | "crystTemp_C"
  | "oreFlow_kg_h"
  | "waterFlow_kg_h"
  | "dissolverTemp_C"
  | "residenceTime_h"
  | "solidSplit"
  | "fluidSplit"
  | "purgeRatio"
  | "bicarbConversion"
  | "overallU_W_m2K"
  | "dryerTemp_C";

export type SensitivityOutputKey =
  | "overallYield_pct"
  | "crystYield_pct"
  | "purity_pct"
  | "productAnhydrous_kg_h"
  | "medianSize_L50_um"
  | "sigma"
  | "specificEnergy_kWh_t"
  | "heatTransferArea_m2"
  | "magmaDensity_kg_m3";

export const SENSITIVITY_INPUT_META: Record<
  SensitivityInputKey,
  { labelFr: string; labelEn: string; unit: string; min: number; max: number; defaultMin: number; defaultMax: number }
> = {
  evapFraction: { labelFr: "Taux d'évaporation", labelEn: "Evaporation fraction", unit: "frac", min: 0.2, max: 0.85, defaultMin: 0.3, defaultMax: 0.8 },
  crystTemp_C: { labelFr: "T cristallisation", labelEn: "Crystallization T", unit: "°C", min: 30, max: 115, defaultMin: 40, defaultMax: 105 },
  oreFlow_kg_h: { labelFr: "Débit minerai", labelEn: "Ore flowrate", unit: "kg/h", min: 300, max: 5000, defaultMin: 500, defaultMax: 2500 },
  waterFlow_kg_h: { labelFr: "Débit eau dissolution", labelEn: "Dissolution water", unit: "kg/h", min: 600, max: 4000, defaultMin: 1000, defaultMax: 2800 },
  dissolverTemp_C: { labelFr: "T dissolution", labelEn: "Dissolver T", unit: "°C", min: 45, max: 100, defaultMin: 60, defaultMax: 95 },
  residenceTime_h: { labelFr: "Temps de séjour τ", labelEn: "Residence time τ", unit: "h", min: 0.4, max: 5.0, defaultMin: 0.6, defaultMax: 4.0 },
  solidSplit: { labelFr: "Efficacité solide (filtre)", labelEn: "Filter solid split", unit: "frac", min: 0.7, max: 0.999, defaultMin: 0.85, defaultMax: 0.995 },
  fluidSplit: { labelFr: "Séparation liquide (filtre)", labelEn: "Filter fluid split", unit: "frac", min: 0.75, max: 0.99, defaultMin: 0.82, defaultMax: 0.98 },
  purgeRatio: { labelFr: "Taux de purge", labelEn: "Purge ratio", unit: "frac", min: 0.0, max: 0.45, defaultMin: 0.02, defaultMax: 0.35 },
  bicarbConversion: { labelFr: "Conversion NaHCO₃", labelEn: "NaHCO₃ conversion", unit: "frac", min: 0.5, max: 1.0, defaultMin: 0.65, defaultMax: 1.0 },
  overallU_W_m2K: { labelFr: "Coef. global U", labelEn: "Overall U coeff.", unit: "W/m²K", min: 600, max: 3200, defaultMin: 900, defaultMax: 2600 },
  dryerTemp_C: { labelFr: "T sécheur", labelEn: "Dryer T", unit: "°C", min: 110, max: 200, defaultMin: 120, defaultMax: 185 },
};

export const SENSITIVITY_OUTPUT_META: Record<
  SensitivityOutputKey,
  { labelFr: string; labelEn: string; unit: string }
> = {
  overallYield_pct: { labelFr: "Rendement global", labelEn: "Overall yield", unit: "%" },
  crystYield_pct: { labelFr: "Rendement cristallisation", labelEn: "Cryst. yield", unit: "%" },
  purity_pct: { labelFr: "Pureté produit", labelEn: "Product purity", unit: "%" },
  productAnhydrous_kg_h: { labelFr: "Production Na₂CO₃", labelEn: "Na₂CO₃ output", unit: "kg/h" },
  medianSize_L50_um: { labelFr: "Taille médiane L₅₀", labelEn: "Median size L₅₀", unit: "µm" },
  sigma: { labelFr: "Sursaturation σ", labelEn: "Supersaturation σ", unit: "-" },
  specificEnergy_kWh_t: { labelFr: "Énergie spécifique", labelEn: "Specific energy", unit: "kWh/t" },
  heatTransferArea_m2: { labelFr: "Surface d'échange", labelEn: "Heat area", unit: "m²" },
  magmaDensity_kg_m3: { labelFr: "Densité magma", labelEn: "Magma density", unit: "kg/m³" },
};

function applyParam(base: SimulationParams, key: SensitivityInputKey, value: number): SimulationParams {
  const next = { ...base, [key]: value };
  if (key === "waterFlow_kg_h") next.dissolutionMode = "fixed_water";
  return next;
}

function readOutput(res: SimulationResult, key: SensitivityOutputKey): number {
  return res.kpis[key];
}

export function runSensitivity1D(
  base: SimulationParams,
  inputKey: SensitivityInputKey,
  outputKey: SensitivityOutputKey,
  min: number,
  max: number,
  points = 18
) {
  const n = Math.max(5, Math.min(40, points));
  const series: Array<{ x: number; y: number; yieldPct: number; sigma: number }> = [];
  for (let i = 0; i < n; i++) {
    const x = min + ((max - min) * i) / (n - 1);
    const res = runFlowsheet(applyParam(base, inputKey, x));
    series.push({
      x: Number(x.toFixed(4)),
      y: Number(readOutput(res, outputKey).toFixed(3)),
      yieldPct: Number(res.kpis.overallYield_pct.toFixed(2)),
      sigma: Number(res.kpis.sigma.toFixed(4)),
    });
  }

  const nominalRes = runFlowsheet(base);
  const nominalX = base[inputKey] as number;
  const nominalY = readOutput(nominalRes, outputKey);

  const first = series[0].y;
  const last = series[series.length - 1].y;
  const best = series.reduce((a, b) => (b.y > a.y ? b : a), series[0]);
  const trendFr = last > first * 1.01 ? "croissante" : last < first * 0.99 ? "décroissante" : "quasi stable";
  const trendEn = last > first * 1.01 ? "increasing" : last < first * 0.99 ? "decreasing" : "nearly flat";

  const inMeta = SENSITIVITY_INPUT_META[inputKey];
  const outMeta = SENSITIVITY_OUTPUT_META[outputKey];

  const interpretationFr = `Sur la plage [${min} ; ${max}] ${inMeta.unit}, ${outMeta.labelFr.toLowerCase()} présente une tendance ${trendFr} vis-à-vis de « ${inMeta.labelFr} ». Valeur maximale observée : ${best.y.toFixed(2)} ${outMeta.unit} atteinte pour x = ${best.x.toFixed(3)} ${inMeta.unit}. ${
    inputKey === "crystTemp_C"
      ? "Dans le domaine du monohydrate (35,4–109 °C), la courbe de solubilité est presque plate : la température seule a peu d'impact sur le rendement comparé au taux d'évaporation."
      : inputKey === "evapFraction"
      ? "Le taux d'évaporation est le levier dominant pour piloter la sursaturation et la production de cristaux, mais au-delà de 0,78 le risque de nucléation incontrôlée et le coût énergétique croissent fortement."
      : ""
  }`;

  const interpretationEn = `Across [${min}, ${max}] ${inMeta.unit}, ${outMeta.labelEn.toLowerCase()} shows a ${trendEn} trend with respect to "${inMeta.labelEn}". Peak observed value: ${best.y.toFixed(2)} ${outMeta.unit} at x = ${best.x.toFixed(3)} ${inMeta.unit}. ${
    inputKey === "crystTemp_C"
      ? "In the monohydrate window (35.4–109°C), solubility is nearly flat: temperature alone has limited effect compared to evaporation ratio."
      : inputKey === "evapFraction"
      ? "Evaporation fraction is the dominant lever driving supersaturation and crystal yield, though above 0.78 uncontrolled nucleation and energy demand rise sharply."
      : ""
  }`;

  return {
    series,
    nominal: { x: nominalX, y: Number(nominalY.toFixed(3)) },
    optimum: best,
    interpretationFr,
    interpretationEn,
  };
}

export function runSensitivity2D(
  base: SimulationParams,
  xKey: SensitivityInputKey,
  yKey: SensitivityInputKey,
  outputKey: SensitivityOutputKey,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  grid = 10
) {
  const n = Math.max(5, Math.min(16, grid));
  const xVals: number[] = [];
  const yVals: number[] = [];
  const z: number[][] = [];
  let minZ = Infinity;
  let maxZ = -Infinity;
  let best = { x: xMin, y: yMin, z: -Infinity };

  for (let j = 0; j < n; j++) {
    const yv = yMin + ((yMax - yMin) * j) / (n - 1);
    yVals.push(Number(yv.toFixed(3)));
    const row: number[] = [];
    for (let i = 0; i < n; i++) {
      const xv = xMin + ((xMax - xMin) * i) / (n - 1);
      if (j === 0) xVals.push(Number(xv.toFixed(3)));
      const p = applyParam(applyParam(base, xKey, xv), yKey, yv);
      const val = readOutput(runFlowsheet(p), outputKey);
      const rounded = Number(val.toFixed(2));
      row.push(rounded);
      if (rounded < minZ) minZ = rounded;
      if (rounded > maxZ) maxZ = rounded;
      if (rounded > best.z) best = { x: Number(xv.toFixed(3)), y: Number(yv.toFixed(3)), z: rounded };
    }
    z.push(row);
  }
  return { xVals, yVals, z, minZ, maxZ, best };
}

export function runTornado(base: SimulationParams, outputKey: SensitivityOutputKey, relDelta = 0.15) {
  const nominalRes = runFlowsheet(base);
  const nominalVal = readOutput(nominalRes, outputKey);
  const keys: SensitivityInputKey[] = [
    "evapFraction",
    "crystTemp_C",
    "solidSplit",
    "fluidSplit",
    "waterFlow_kg_h",
    "residenceTime_h",
    "purgeRatio",
    "overallU_W_m2K",
    "bicarbConversion",
  ];

  const bars = keys.map((key) => {
    const meta = SENSITIVITY_INPUT_META[key];
    const baseVal = base[key] as number;
    const lowVal = Math.max(meta.min, baseVal * (1 - relDelta));
    const highVal = Math.min(meta.max, baseVal * (1 + relDelta));
    const lowOut = readOutput(runFlowsheet(applyParam(base, key, lowVal)), outputKey);
    const highOut = readOutput(runFlowsheet(applyParam(base, key, highVal)), outputKey);
    const span = Math.abs(highOut - lowOut);
    return {
      key,
      labelFr: meta.labelFr,
      labelEn: meta.labelEn,
      lowDelta: Number((lowOut - nominalVal).toFixed(3)),
      highDelta: Number((highOut - nominalVal).toFixed(3)),
      lowOut: Number(lowOut.toFixed(2)),
      highOut: Number(highOut.toFixed(2)),
      span,
    };
  });

  bars.sort((a, b) => b.span - a.span);
  return { nominalVal: Number(nominalVal.toFixed(2)), relDeltaPct: Math.round(relDelta * 100), bars };
}

export function runMonteCarlo(base: SimulationParams, outputKey: SensitivityOutputKey, nSamples = 150) {
  const n = Math.max(30, Math.min(400, nSamples));
  const samples: number[] = [];
  // Simple Box-Muller Gaussian perturbation (±8% std) on 4 key uncertainties
  const randn = () => {
    const u = Math.max(1e-7, Math.random());
    const v = Math.max(1e-7, Math.random());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  for (let i = 0; i < n; i++) {
    const p: SimulationParams = {
      ...base,
      evapFraction: Math.max(0.25, Math.min(0.84, base.evapFraction * (1 + 0.06 * randn()))),
      crystTemp_C: Math.max(36, Math.min(108, base.crystTemp_C + 4.0 * randn())),
      solidSplit: Math.max(0.85, Math.min(0.998, base.solidSplit + 0.015 * randn())),
      residenceTime_h: Math.max(0.5, Math.min(4.5, base.residenceTime_h * (1 + 0.1 * randn()))),
    };
    samples.push(readOutput(runFlowsheet(p), outputKey));
  }

  samples.sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / n;
  const p5 = samples[Math.floor(n * 0.05)];
  const p50 = samples[Math.floor(n * 0.5)];
  const p95 = samples[Math.floor(n * 0.95)];

  // Histogramme 12 classes
  const min = samples[0];
  const max = samples[n - 1];
  const bins = 12;
  const width = Math.max(1e-6, (max - min) / bins);
  const histogram = Array.from({ length: bins }, (_, idx) => {
    const lo = min + idx * width;
    const hi = lo + width;
    const count = samples.filter((s) => (idx === bins - 1 ? s >= lo && s <= hi : s >= lo && s < hi)).length;
    return { bin: `${lo.toFixed(1)}`, range: `${lo.toFixed(1)}–${hi.toFixed(1)}`, count };
  });

  return {
    n,
    mean: Number(mean.toFixed(2)),
    p5: Number(p5.toFixed(2)),
    p50: Number(p50.toFixed(2)),
    p95: Number(p95.toFixed(2)),
    histogram,
  };
}

/** Optimiseur simple par recherche sur grille (maximise rendement sous contrainte σ <= 0.085 et T <= 105 °C) */
export function findOptimalPoint(base: SimulationParams, maxSigma = 0.085) {
  let best: { T_C: number; evapFraction: number; yieldPct: number; sigma: number; specificEnergy_kWh_t: number; purityPct: number } | null = null;

  for (let T = 45; T <= 100; T += 5) {
    for (let ev = 0.38; ev <= 0.80; ev += 0.03) {
      const res = runFlowsheet({ ...base, crystTemp_C: T, evapFraction: Number(ev.toFixed(2)) });
      if (res.kpis.sigma <= maxSigma && res.kpis.purity_pct >= 96.5) {
        const score = res.kpis.overallYield_pct - res.kpis.specificEnergy_kWh_t * 0.0025;
        if (!best || score > best.yieldPct - best.specificEnergy_kWh_t * 0.0025) {
          best = {
            T_C: T,
            evapFraction: Number(ev.toFixed(2)),
            yieldPct: Number(res.kpis.overallYield_pct.toFixed(2)),
            sigma: Number(res.kpis.sigma.toFixed(4)),
            specificEnergy_kWh_t: Number(res.kpis.specificEnergy_kWh_t.toFixed(0)),
            purityPct: Number(res.kpis.purity_pct.toFixed(2)),
          };
        }
      }
    }
  }
  return best;
}
