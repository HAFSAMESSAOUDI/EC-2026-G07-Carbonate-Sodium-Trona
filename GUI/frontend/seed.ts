import fs from "node:fs";
import { DEFAULT_ASPEN_PARAMS as B, DEFAULT_PROCESS_III_PARAMS as A, runFlowsheet } from "./src/lib/core";
const scen: any[] = [], logs: any[] = [];
for (const [p, name, log] of [[B, "Aspen Plus ELECNRTL (Voie B)", "Aspen Validation — B1..B5"], [A, "Process III — Monohydrate (Voie A)", "Process III — Nominal"]] as const) {
  const r = runFlowsheet(p), k = r.kpis, c = r.massBalance.closureError_pct;
  scen.push({ name, description: "", pathway: p.pathway, isPreset: true, paramsJson: p, summaryJson: { productAnhydrous_kg_h: k.productAnhydrous_kg_h, overallYield_pct: k.overallYield_pct, purity_pct: k.purity_pct, specificEnergy_kWh_t: k.specificEnergy_kWh_t, closureError_pct: c } });
  logs.push({ scenarioName: log, pathway: p.pathway, oreFlowKgH: p.oreFlow_kg_h, crystTempC: p.crystTemp_C, crystalRateKgH: k.crystalsHydrated_kg_h, overallYieldPct: k.overallYield_pct, purityPct: k.purity_pct, specificEnergyKwhT: k.specificEnergy_kWh_t, closureErrorPct: c, paramsJson: p });
}
const ref = JSON.parse(fs.readFileSync("../data/aspen_reference.json", "utf-8"));
fs.writeFileSync("../data/seed.json", JSON.stringify({ scenarios: scen, simulation_logs: logs, aspen_references: [{ name: "Simulation_TRONA_FINAL (Référence)", simulatorName: "Aspen Plus ELECNRTL", sourceFilename: "data/aspen_reference.json", isActive: true, dataJson: ref }] }));
