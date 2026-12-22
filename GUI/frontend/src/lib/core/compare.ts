/**
 * Comparateur générique indépendant du simulateur (Aspen Plus, etc.)
 * face au modèle interne.
 *
 * Règle stricte §8 : toute valeur de référence null est affichée "—" et exclue
 * des statistiques MAPE / RMSE / R² sans jamais provoquer d'erreur.
 */

import { SimulationResult } from "./flowsheet";

export interface ReferenceStream {
  label?: string;
  T_C?: number | null;
  P_bar?: number | null;
  totalMass_kg_h?: number | null;
  vaporFrac?: number | null;
  solidFrac?: number | null;
  density_kg_m3?: number | null;
  enthalpy_kJ_kg?: number | null;
  crystalMass_kg_h?: number | null;
  components_kg_h?: Partial<Record<"H2O" | "Na2CO3" | "NaHCO3" | "NaCl" | "Na2SO4" | "SiO2", number | null>>;
}

export interface ReferenceBlock {
  type?: string;
  label?: string;
  T_out_C?: number | null;
  P_bar?: number | null;
  duty_kW?: number | null;
  crystal_kg_h?: number | null;
  vapor_kg_h?: number | null;
  magmaDensity_kg_m3?: number | null;
  solidSplit?: number | null;
  fluidSplit?: number | null;
}

export interface ReferenceDataset {
  metadata: {
    simulator: string;
    project?: string;
    propertyMethod?: string;
    notes?: string;
    knownWarnings?: Array<{
      code: string;
      block: string;
      salt: string;
      T_C: number;
      dutyNote: string;
      message: string;
    }>;
  };
  streams: Record<string, ReferenceStream>;
  blocks: Record<string, ReferenceBlock>;
}

export type DeviationStatus = "ok" | "warn" | "err" | "na";

export interface ComparisonRow {
  entity: string; // e.g. "B1", "Stream 11"
  entityType: "stream" | "block";
  property: string;
  unit: string;
  refValue: number | null;
  modelValue: number | null;
  absDiff: number | null;
  relDiffPct: number | null;
  status: DeviationStatus;
}

export interface ComparisonReport {
  simulatorName: string;
  rows: ComparisonRow[];
  parityPoints: Array<{ label: string; ref: number; model: number; property: string }>;
  metrics: {
    pairedCount: number;
    mape_pct: number | null;
    rmse: number | null;
    r2: number | null;
  };
  interpretationFr: string[];
  interpretationEn: string[];
}

function classifyStatus(relPct: number | null): DeviationStatus {
  if (relPct === null || !Number.isFinite(relPct)) return "na";
  const a = Math.abs(relPct);
  if (a < 2) return "ok";
  if (a <= 5) return "warn";
  return "err";
}

function buildRow(
  entity: string,
  entityType: "stream" | "block",
  property: string,
  unit: string,
  refValue: number | null | undefined,
  modelValue: number | null | undefined
): ComparisonRow {
  const rv = typeof refValue === "number" && Number.isFinite(refValue) ? refValue : null;
  const mv = typeof modelValue === "number" && Number.isFinite(modelValue) ? modelValue : null;
  if (rv === null || mv === null) {
    return { entity, entityType, property, unit, refValue: rv, modelValue: mv, absDiff: null, relDiffPct: null, status: "na" };
  }
  const absDiff = mv - rv;
  const relDiffPct = Math.abs(rv) > 1e-6 ? ((mv - rv) / Math.abs(rv)) * 100 : mv === 0 ? 0 : null;
  return {
    entity,
    entityType,
    property,
    unit,
    refValue: Number(rv.toFixed(3)),
    modelValue: Number(mv.toFixed(3)),
    absDiff: Number(absDiff.toFixed(3)),
    relDiffPct: relDiffPct === null ? null : Number(relDiffPct.toFixed(2)),
    status: classifyStatus(relDiffPct),
  };
}

export function compareWithReference(sim: SimulationResult, ref: ReferenceDataset): ComparisonReport {
  const rows: ComparisonRow[] = [];

  // 1) Blocs Aspen B1..B5
  const uAD = sim.units.find((u) => u.tag === "AD-001");
  const uE2 = sim.units.find((u) => u.tag === "E-002");
  const uCE = sim.units.find((u) => u.tag === "CE-001");

  const blocks = ref.blocks ?? {};
  if (blocks["B1"]) {
    rows.push(buildRow("B1 (MIXER)", "block", "T sortie", "°C", blocks["B1"].T_out_C, sim.streams["1"]?.T_C ?? null));
    rows.push(buildRow("B1 (MIXER)", "block", "Pression", "bar", blocks["B1"].P_bar, sim.streams["1"]?.P_bar ?? null));
  }
  if (blocks["B2"]) {
    rows.push(buildRow("B2 (HEATER)", "block", "T sortie", "°C", blocks["B2"].T_out_C, sim.streams["2"]?.T_C ?? null));
    rows.push(buildRow("B2 (HEATER)", "block", "Puissance (duty)", "kW", blocks["B2"].duty_kW, uAD?.duty_kW ?? null));
  }
  if (blocks["B3"]) {
    rows.push(buildRow("B3 (SEP)", "block", "Split solide SiO₂", "-", blocks["B3"].solidSplit, sim.streams["4"]?.components_kg_h.SiO2 / Math.max(1e-6, sim.streams["2"]?.components_kg_h.SiO2 || 1)));
  }
  if (blocks["B4"]) {
    rows.push(buildRow("B4 (CRYST)", "block", "T cristallisation", "°C", blocks["B4"].T_out_C, uE2?.T_out_C ?? null));
    rows.push(buildRow("B4 (CRYST)", "block", "Pression", "bar", blocks["B4"].P_bar, uE2?.P_bar ?? null));
    rows.push(buildRow("B4 (CRYST)", "block", "Puissance (duty)", "kW", blocks["B4"].duty_kW, uE2?.duty_kW ?? null));
    rows.push(buildRow("B4 (CRYST)", "block", "Cristaux produits", "kg/h", blocks["B4"].crystal_kg_h, sim.kpis.crystalsHydrated_kg_h));
    rows.push(buildRow("B4 (CRYST)", "block", "Vapeur évaporée", "kg/h", blocks["B4"].vapor_kg_h, sim.kpis.waterEvaporated_kg_h));
    rows.push(buildRow("B4 (CRYST)", "block", "Densité de magma", "kg/m³", blocks["B4"].magmaDensity_kg_m3, sim.kpis.magmaDensity_kg_m3));
  }
  if (blocks["B5"]) {
    rows.push(buildRow("B5 (FILTER)", "block", "SOLID-SPLIT", "-", blocks["B5"].solidSplit, uCE ? 0.98 : null));
    rows.push(buildRow("B5 (FILTER)", "block", "FLUID-SPLIT", "-", blocks["B5"].fluidSplit, uCE ? 0.95 : null));
  }

  // 2) Flux numérotés 11, 12, 1, 2, 3, 4, 7, 8, 9, 10
  const streamOrder = ["11", "12", "1", "2", "3", "4", "7", "8", "9", "10"];
  for (const sid of streamOrder) {
    const r = ref.streams?.[sid];
    const m = sim.streams[sid];
    if (!r) continue;
    rows.push(buildRow(`Flux ${sid}`, "stream", "Température", "°C", r.T_C, m?.T_C ?? null));
    rows.push(buildRow(`Flux ${sid}`, "stream", "Pression", "bar", r.P_bar, m?.P_bar ?? null));
    rows.push(buildRow(`Flux ${sid}`, "stream", "Débit total", "kg/h", r.totalMass_kg_h, m?.totalMass_kg_h ?? null));
    rows.push(buildRow(`Flux ${sid}`, "stream", "Fraction solide", "-", r.solidFrac, m?.solidFrac ?? null));
    if (r.components_kg_h?.Na2CO3 !== undefined && r.components_kg_h.Na2CO3 !== null) {
      rows.push(buildRow(`Flux ${sid}`, "stream", "Na₂CO₃", "kg/h", r.components_kg_h.Na2CO3, m?.components_kg_h.Na2CO3 ?? null));
    }
    if (r.components_kg_h?.SiO2 !== undefined && r.components_kg_h.SiO2 !== null) {
      rows.push(buildRow(`Flux ${sid}`, "stream", "SiO₂", "kg/h", r.components_kg_h.SiO2, m?.components_kg_h.SiO2 ?? null));
    }
  }

  // 3) Indicateurs statistiques globaux (MAPE, RMSE, R²) sur les paires non-null
  const valid = rows.filter(
    (r): r is ComparisonRow & { refValue: number; modelValue: number } =>
      r.refValue !== null && r.modelValue !== null && Math.abs(r.refValue) > 1e-6
  );

  const parityPoints = valid.map((r) => ({
    label: `${r.entity} · ${r.property}`,
    ref: r.refValue,
    model: r.modelValue,
    property: r.property,
  }));

  let mape_pct: number | null = null;
  let rmse: number | null = null;
  let r2: number | null = null;

  if (valid.length >= 2) {
    const absRelErrors = valid.map((v) => Math.abs((v.modelValue - v.refValue) / v.refValue) * 100);
    mape_pct = Number((absRelErrors.reduce((a, b) => a + b, 0) / valid.length).toFixed(2));
    const sqErrors = valid.map((v) => Math.pow(v.modelValue - v.refValue, 2));
    rmse = Number(Math.sqrt(sqErrors.reduce((a, b) => a + b, 0) / valid.length).toFixed(2));
    const meanRef = valid.reduce((a, v) => a + v.refValue, 0) / valid.length;
    const ssTot = valid.reduce((a, v) => a + Math.pow(v.refValue - meanRef, 2), 0);
    const ssRes = sqErrors.reduce((a, b) => a + b, 0);
    r2 = ssTot > 1e-9 ? Number((1 - ssRes / ssTot).toFixed(4)) : null;
  }

  const interpretationFr = [
    "Modèle thermodynamique : Aspen Plus utilise le modèle d'électrolytes rigoureux ELECNRTL avec équilibres ioniques complets (HCO₃⁻/CO₃²⁻/CO₂/H₃O⁺), tandis que le moteur interne s'appuie sur des corrélations expérimentales de solubilité S(T), Cp et BPE.",
    "Température de mélange B1 (31,55 °C) et puissance réchauffeur B2 (150,2 kW) : l'écart résiduel provient principalement de l'enthalpie de dissolution exothermique partielle du Na₂CO₃ et du degré de dissociation ionique à 25 °C.",
    "Cristalliseur B4 — Analyse du warning Aspen UCR02.32 : lors de l'essai avec SALT2 (monohydrate Na₂CO₃·H₂O) à 65 °C et duty 0,75, Aspen a rapporté un débit de cristaux nul. Comme le montre notre diagramme de solubilité, la solubilité du monohydrate à 65 °C vaut ~46,1 g/100 g H₂O (fraction ~31,6 %). Sans une évaporation suffisante pour dépasser ce seuil, aucune précipitation n'a lieu — ce qui explique exactement le passage vers SALT1 et un duty élevé (~698 kW) dans le run final.",
    "Unités et champs manquants : les débits binaires reportés (0,116 cristaux et 0,318 vapeur) sont convertis en kg/h en supposant kg/s (×3600). Tous les flux détaillés non présents dans l'export binaire demeurent à « — » et peuvent être complétés par import CSV/XLSX depuis Aspen Stream Summary.",
  ];

  const interpretationEn = [
    "Thermodynamic model: Aspen Plus uses the rigorous ELECNRTL electrolyte model with coupled ionic equilibria (HCO₃⁻/CO₃²⁻/CO₂/H₃O⁺), whereas the internal engine relies on experimental S(T), Cp, and BPE correlations.",
    "Mixer B1 outlet temperature (31.55°C) and heater B2 duty (150.2 kW): residual deviations originate mainly from the partial exothermic heat of solution of Na₂CO₃ and ionic dissociation at 25°C.",
    "Crystallizer B4 — Aspen warning UCR02.32 analysis: the trial specifying SALT2 (monohydrate Na₂CO₃·H₂O) at 65°C and duty 0.75 yielded zero crystal product flow. As shown in our solubility curve, monohydrate solubility at 65°C is ~46.1 g/100 g H₂O (~31.6 wt%). Without sufficient evaporation duty to cross this threshold, no precipitation occurs — explaining the shift to SALT1 and higher duty (~698 kW) in the final run.",
    "Units & missing fields: raw binary report rates (0.116 crystal and 0.318 vapor) are converted assuming kg/s (×3600). Unexported stream table entries stay strictly '—' and can be populated via CSV/XLSX import from Aspen Stream Summary.",
  ];

  return {
    simulatorName: ref.metadata?.simulator ?? "Aspen Plus ELECNRTL",
    rows,
    parityPoints,
    metrics: {
      pairedCount: valid.length,
      mape_pct,
      rmse,
      r2,
    },
    interpretationFr,
    interpretationEn,
  };
}
