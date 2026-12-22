import { NextRequest, NextResponse } from "next/server";
import { DEFAULT_PROCESS_III_PARAMS, runFlowsheet, SimulationParams } from "@/lib/core";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const params: SimulationParams = {
      ...DEFAULT_PROCESS_III_PARAMS,
      ...(body.params ?? {}),
    };
    const sim = runFlowsheet(params);
    const unit = sim.units.find((u) => u.tag.toLowerCase() === id.toLowerCase());
    if (!unit) {
      return NextResponse.json({ error: `Équipement inconnu: ${id}` }, { status: 404 });
    }
    const relatedStreams = Array.from(new Set([...unit.inStreams, ...unit.outStreams]))
      .map((sid) => sim.streams[sid])
      .filter(Boolean);

    return NextResponse.json({
      unit,
      relatedStreams,
      kpis: sim.kpis,
      msmpr: unit.tag === "E-002" || unit.tag === "SC-001" ? sim.msmpr : undefined,
      effects: unit.tag === "E-001" ? sim.effects : undefined,
    });
  } catch (err) {
    console.error("POST /api/step/[id] failed:", err);
    return NextResponse.json({ error: "Erreur calcul unitaire" }, { status: 500 });
  }
}
