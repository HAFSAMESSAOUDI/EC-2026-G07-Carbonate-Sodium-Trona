import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { aspenReferences } from "@/db/schema";
import { compareWithReference, DEFAULT_ASPEN_PARAMS, ReferenceDataset, runFlowsheet, SimulationParams } from "@/lib/core";

function loadFallbackReference(): ReferenceDataset {
  const refPath = path.join(process.cwd(), "data", "aspen_reference.json");
  return JSON.parse(fs.readFileSync(refPath, "utf-8")) as ReferenceDataset;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const params: SimulationParams = {
      ...DEFAULT_ASPEN_PARAMS,
      ...(body.params ?? {}),
    };

    let refData: ReferenceDataset;
    if (body.referenceData) {
      refData = body.referenceData as ReferenceDataset;
    } else if (body.referenceId) {
      const rows = await db
        .select()
        .from(aspenReferences)
        .where(eq(aspenReferences.id, Number(body.referenceId)));
      refData = rows[0] ? (rows[0].dataJson as ReferenceDataset) : loadFallbackReference();
    } else {
      const active = await db
        .select()
        .from(aspenReferences)
        .where(eq(aspenReferences.isActive, true));
      refData = active[0] ? (active[0].dataJson as ReferenceDataset) : loadFallbackReference();
    }

    const sim = runFlowsheet(params);
    const report = compareWithReference(sim, refData);
    return NextResponse.json({ report, reference: refData, simKpis: sim.kpis });
  } catch (err) {
    console.error("POST /api/compare failed:", err);
    return NextResponse.json({ error: "Erreur comparaison simulateur" }, { status: 500 });
  }
}
