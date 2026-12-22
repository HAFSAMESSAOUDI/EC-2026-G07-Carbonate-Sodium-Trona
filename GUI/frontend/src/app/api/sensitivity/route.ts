import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_PROCESS_III_PARAMS,
  findOptimalPoint,
  runMonteCarlo,
  runSensitivity1D,
  runSensitivity2D,
  runTornado,
  SENSITIVITY_INPUT_META,
  SENSITIVITY_OUTPUT_META,
  SensitivityInputKey,
  SensitivityOutputKey,
  SimulationParams,
} from "@/lib/core";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode: string = body.mode ?? "1d";
    const base: SimulationParams = { ...DEFAULT_PROCESS_III_PARAMS, ...(body.params ?? {}) };
    const outputKey = (body.outputKey in SENSITIVITY_OUTPUT_META
      ? body.outputKey
      : "overallYield_pct") as SensitivityOutputKey;

    if (mode === "1d") {
      const inputKey = (body.inputKey in SENSITIVITY_INPUT_META
        ? body.inputKey
        : "evapFraction") as SensitivityInputKey;
      const meta = SENSITIVITY_INPUT_META[inputKey];
      const min = Number.isFinite(body.min) ? Number(body.min) : meta.defaultMin;
      const max = Number.isFinite(body.max) ? Number(body.max) : meta.defaultMax;
      const points = Number.isFinite(body.points) ? Number(body.points) : 18;
      return NextResponse.json(runSensitivity1D(base, inputKey, outputKey, min, max, points));
    }

    if (mode === "2d") {
      const xKey = (body.xKey in SENSITIVITY_INPUT_META ? body.xKey : "evapFraction") as SensitivityInputKey;
      const yKey = (body.yKey in SENSITIVITY_INPUT_META ? body.yKey : "crystTemp_C") as SensitivityInputKey;
      const xMeta = SENSITIVITY_INPUT_META[xKey];
      const yMeta = SENSITIVITY_INPUT_META[yKey];
      const grid = Number.isFinite(body.grid) ? Number(body.grid) : 10;
      return NextResponse.json(
        runSensitivity2D(base, xKey, yKey, outputKey, xMeta.defaultMin, xMeta.defaultMax, yMeta.defaultMin, yMeta.defaultMax, grid)
      );
    }

    if (mode === "tornado") {
      const relDelta = Number.isFinite(body.relDelta) ? Math.min(0.4, Math.max(0.05, Number(body.relDelta))) : 0.15;
      return NextResponse.json(runTornado(base, outputKey, relDelta));
    }

    if (mode === "montecarlo") {
      const nSamples = Number.isFinite(body.nSamples) ? Number(body.nSamples) : 150;
      return NextResponse.json(runMonteCarlo(base, outputKey, nSamples));
    }

    if (mode === "optimize") {
      const maxSigma = Number.isFinite(body.maxSigma) ? Number(body.maxSigma) : 0.085;
      return NextResponse.json({ optimal: findOptimalPoint(base, maxSigma) });
    }

    return NextResponse.json({ error: `Mode inconnu: ${mode}` }, { status: 400 });
  } catch (err) {
    console.error("POST /api/sensitivity failed:", err);
    return NextResponse.json({ error: "Erreur étude de sensibilité" }, { status: 500 });
  }
}
