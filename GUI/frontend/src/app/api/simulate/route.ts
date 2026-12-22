import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { simulationLogs } from "@/db/schema";
import { DEFAULT_PROCESS_III_PARAMS, runFlowsheet, SimulationParams } from "@/lib/core";

const compositionSchema = z.object({
  Na2CO3: z.number().min(0).max(100),
  NaHCO3: z.number().min(0).max(100),
  H2O: z.number().min(0).max(100),
  NaCl: z.number().min(0).max(30),
  Na2SO4: z.number().min(0).max(30),
  SiO2: z.number().min(0).max(40),
  insolubles: z.number().min(0).max(40),
});

const simParamsSchema = z.object({
  presetName: z.enum(["process_iii", "aspen", "custom"]).default("process_iii"),
  pathway: z.enum(["A", "B"]).default("A"),
  oreFlow_kg_h: z.number().min(10).max(50000),
  feedTemp_C: z.number().min(-10).max(80),
  composition: compositionSchema,
  calcinerTemp_C: z.number().min(100).max(450),
  bicarbConversion: z.number().min(0).max(1),
  dissolutionMode: z.enum(["fixed_water", "target_conc"]),
  waterFlow_kg_h: z.number().min(50).max(100000),
  targetBrineConc_pct: z.number().min(10).max(34),
  dissolverTemp_C: z.number().min(30).max(110),
  insolubleRemovalEff: z.number().min(0.5).max(1),
  activatedCarbonDose_kg_t: z.number().min(0).max(20),
  evapMode: z.enum(["multi_effect", "mvr"]),
  numEffects: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  steamTemp_C: z.number().min(105).max(220),
  overallU_W_m2K: z.number().min(200).max(5000),
  evapThermalEff: z.number().min(0.5).max(1.0),
  crystTemp_C: z.number().min(15).max(130),
  crystPressure_bar: z.number().min(0.1).max(3.0),
  evapFraction: z.number().min(0.05).max(0.88),
  saltSelection: z.enum(["auto", "monohydrate", "anhydrous", "decahydrate"]),
  purgeRatio: z.number().min(0).max(0.5),
  residenceTime_h: z.number().min(0.2).max(10),
  kb_nucleation: z.number().min(1e4).max(1e10),
  b_exp: z.number().min(0.5).max(3.5),
  j_exp: z.number().min(0).max(2),
  kg_growth_um_h: z.number().min(10).max(1000),
  g_exp: z.number().min(0.5).max(3),
  seedingEnabled: z.boolean(),
  solidSplit: z.number().min(0.5).max(1.0),
  fluidSplit: z.number().min(0.5).max(0.995),
  cakeMoisture_pct: z.number().min(0.5).max(25),
  dryerTemp_C: z.number().min(90).max(260),
  finalMoisture_pct: z.number().min(0).max(5),
  screenCutMin_um: z.number().min(20).max(400),
  screenCutMax_um: z.number().min(200).max(800),
  plantCapacity_t_day: z.number().min(0.5).max(500),
  operatingDays_yr: z.number().min(100).max(365),
  orePrice_PHP_t: z.number().min(0).max(20000),
  steamPrice_PHP_t: z.number().min(0).max(10000),
  elecPrice_PHP_kWh: z.number().min(0).max(50),
  sellingPrice_PHP_t: z.number().min(1000).max(100000),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawParams = body.params ?? body;
    const saveLog = Boolean(body.logRun);
    const scenarioName = typeof body.scenarioName === "string" && body.scenarioName.trim()
      ? body.scenarioName.trim().slice(0, 80)
      : "Simulation interactive";

    const parsed = simParamsSchema.safeParse({ ...DEFAULT_PROCESS_III_PARAMS, ...rawParams });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètres hors bornes physiques", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const params: SimulationParams = parsed.data;
    const result = runFlowsheet(params);

    if (saveLog) {
      await db.insert(simulationLogs).values({
        scenarioName,
        pathway: params.pathway,
        oreFlowKgH: params.oreFlow_kg_h,
        crystTempC: params.crystTemp_C,
        crystalRateKgH: result.kpis.crystalsHydrated_kg_h,
        overallYieldPct: result.kpis.overallYield_pct,
        purityPct: result.kpis.purity_pct,
        specificEnergyKwhT: result.kpis.specificEnergy_kWh_t,
        closureErrorPct: result.massBalance.closureError_pct,
        paramsJson: params,
      });
    }

    return NextResponse.json({ params, result });
  } catch (err) {
    console.error("POST /api/simulate failed:", err);
    return NextResponse.json({ error: "Erreur interne de simulation" }, { status: 500 });
  }
}
