import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { scenarios } from "@/db/schema";
import { DEFAULT_PROCESS_III_PARAMS, runFlowsheet, SimulationParams } from "@/lib/core";

export async function GET() {
  try {
    const rows = await db.select().from(scenarios).orderBy(desc(scenarios.isPreset), desc(scenarios.createdAt));
    return NextResponse.json({ scenarios: rows });
  } catch (err) {
    console.error("GET /api/scenarios failed:", err);
    return NextResponse.json({ error: "Erreur lecture scénarios" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    if (!name) {
      return NextResponse.json({ error: "Nom du scénario requis" }, { status: 400 });
    }
    const params: SimulationParams = {
      ...DEFAULT_PROCESS_III_PARAMS,
      ...(body.params ?? {}),
    };
    const res = runFlowsheet(params);
    const [inserted] = await db
      .insert(scenarios)
      .values({
        name,
        description: typeof body.description === "string" ? body.description.slice(0, 280) : "",
        pathway: params.pathway,
        isPreset: false,
        paramsJson: params,
        summaryJson: {
          productAnhydrous_kg_h: res.kpis.productAnhydrous_kg_h,
          overallYield_pct: res.kpis.overallYield_pct,
          purity_pct: res.kpis.purity_pct,
          specificEnergy_kWh_t: res.kpis.specificEnergy_kWh_t,
          closureError_pct: res.massBalance.closureError_pct,
        },
      })
      .returning();

    return NextResponse.json({ scenario: inserted }, { status: 201 });
  } catch (err) {
    console.error("POST /api/scenarios failed:", err);
    return NextResponse.json({ error: "Erreur sauvegarde scénario" }, { status: 500 });
  }
}
