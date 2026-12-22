/**
 * Utilitaires d'export CSV (UTF-8 BOM, ; en FR / , en EN), PDF (A4 thème clair
 * imprimable avec en-tête) et ZIP global.
 */

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import JSZip from "jszip";
import { formatNum, Lang, safeFilename } from "./utils";
import type { SimulationResult, UnitBalanceResult } from "./core/flowsheet";
import type { SimulationParams } from "./core/constants";
import type { ComparisonReport } from "./core/compare";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeFilename(filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Génère un CSV compatible Excel (UTF-8 BOM) */
export function buildCsvString(
  title: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  lang: Lang,
  extraMeta: Record<string, string | number> = {}
): string {
  const sep = lang === "fr" ? ";" : ",";
  const dateStr = new Date().toISOString().slice(0, 19).replace("T", " ");
  const metaLines = [
    `# ${title}`,
    `# Projet: Valorisation du trona en carbonate de sodium`,
    `# Date: ${dateStr} | Langue: ${lang.toUpperCase()} | Version: 1.0`,
    ...Object.entries(extraMeta).map(([k, v]) => `# ${k}: ${v}`),
  ];

  const esc = (cell: string | number | null | undefined): string => {
    if (cell === null || cell === undefined) return "";
    const str = typeof cell === "number" ? formatNum(cell, 3, lang).replace(/\u00a0|\u202f/g, " ") : String(cell);
    if (str.includes(sep) || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const body = [
    ...metaLines,
    headers.map(esc).join(sep),
    ...rows.map((r) => r.map(esc).join(sep)),
  ].join("\r\n");

  return "\uFEFF" + body;
}

export function exportCsvDownload(
  filename: string,
  title: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
  lang: Lang,
  extraMeta?: Record<string, string | number>
) {
  const csv = buildCsvString(title, headers, rows, lang, extraMeta);
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), filename);
}

/** En-tête A4 thème clair imprimable pour tous les PDF */
function createStyledPdf(title: string, subtitle: string, lang: Lang): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  // Bandeau marron chaud
  doc.setFillColor(74, 36, 16); // #4A2410
  doc.rect(0, 0, 210, 26, "F");
  doc.setFillColor(200, 116, 43); // #C8742B accent line
  doc.rect(0, 26, 210, 2.2, "F");

  doc.setTextColor(255, 250, 243);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(title, 14, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(245, 221, 191);
  doc.text(`${subtitle} · ${new Date().toISOString().slice(0, 10)}`, 14, 23.2);

  doc.setTextColor(59, 38, 22);
  return doc;
}

function finalizePdfPages(doc: jsPDF, lang: Lang) {
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(232, 207, 174);
    doc.line(14, 284, 196, 284);
    doc.setFontSize(7.5);
    doc.setTextColor(124, 101, 82);
    doc.text(
      lang === "fr"
        ? "Valorisation du trona — Na₂CO₃·H₂O → Na₂CO₃ dense · Document généré automatiquement"
        : "Trona Valorization — Na₂CO₃·H₂O → Dense Na₂CO₃ · Auto-generated report",
      14,
      289
    );
    doc.text(`${i} / ${pages}`, 196, 289, { align: "right" });
  }
}

export function exportStepPdf(unit: UnitBalanceResult, sim: SimulationResult, lang: Lang) {
  const name = lang === "fr" ? unit.nameFr : unit.nameEn;
  const doc = createStyledPdf(
    `${unit.tag} — ${name}`,
    lang === "fr" ? "Fiche de calcul unitaire" : "Unit Operation Calculation Sheet",
    lang
  );

  let y = 36;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(lang === "fr" ? "Rôle du bloc" : "Unit Role", 14, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.2);
  doc.text(lang === "fr" ? unit.roleFr : unit.roleEn, 14, y + 6, { maxWidth: 180 });
  y += 18;

  // Paramètres & indicateurs
  autoTable(doc, {
    startY: y,
    head: [[lang === "fr" ? "Paramètre / Indicateur" : "Parameter / Metric", lang === "fr" ? "Valeur" : "Value", lang === "fr" ? "Unité" : "Unit"]],
    body: [
      [lang === "fr" ? "Température entrée" : "Inlet temperature", formatNum(unit.T_in_C, 1, lang), "°C"],
      [lang === "fr" ? "Température sortie" : "Outlet temperature", formatNum(unit.T_out_C, 1, lang), "°C"],
      [lang === "fr" ? "Pression opératoire" : "Operating pressure", formatNum(unit.P_bar, 2, lang), "bar"],
      [lang === "fr" ? "Puissance thermique / méc." : "Thermal / mech. duty", formatNum(unit.duty_kW, 2, lang), "kW"],
      [lang === "fr" ? "Débit entrant total" : "Total mass in", formatNum(unit.massIn_kg_h, 2, lang), "kg/h"],
      [lang === "fr" ? "Débit sortant total" : "Total mass out", formatNum(unit.massOut_kg_h, 2, lang), "kg/h"],
      [lang === "fr" ? "Erreur fermeture bilan" : "Mass balance error", formatNum(unit.closureErr_pct, 5, lang), "%"],
      [lang === "fr" ? unit.keyMetricLabelFr : unit.keyMetricLabelEn, unit.keyMetricValue, "-"],
    ],
    theme: "striped",
    headStyles: { fillColor: [122, 59, 16], textColor: [255, 250, 243] },
    alternateRowStyles: { fillColor: [251, 235, 214] },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  // Équations
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(lang === "fr" ? "Équations du modèle (LaTeX)" : "Model Equations (LaTeX)", 14, y);
  y += 6;
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  unit.equations.forEach((eq) => {
    doc.setFillColor(251, 235, 214);
    doc.roundedRect(14, y - 3.5, 182, 8.5, 2, 2, "F");
    doc.text(eq.slice(0, 110), 17, y + 2);
    y += 11;
  });

  // Flux associés
  const relIds = Array.from(new Set([...unit.inStreams, ...unit.outStreams]));
  const streamRows = relIds
    .map((id) => sim.streams[id])
    .filter(Boolean)
    .map((s) => [
      s.id,
      lang === "fr" ? s.labelFr : s.labelEn,
      formatNum(s.T_C, 1, lang),
      formatNum(s.totalMass_kg_h, 1, lang),
      formatNum(s.components_kg_h.Na2CO3, 1, lang),
      formatNum(s.components_kg_h.H2O, 1, lang),
    ]);

  if (streamRows.length > 0) {
    autoTable(doc, {
      startY: y + 4,
      head: [[
        "ID",
        lang === "fr" ? "Flux" : "Stream",
        "T (°C)",
        lang === "fr" ? "Total (kg/h)" : "Total (kg/h)",
        "Na₂CO₃ (kg/h)",
        "H₂O (kg/h)",
      ]],
      body: streamRows,
      headStyles: { fillColor: [74, 36, 16] },
      alternateRowStyles: { fillColor: [251, 235, 214] },
      margin: { left: 14, right: 14 },
      styles: { fontSize: 8.2 },
    });
  }

  finalizePdfPages(doc, lang);
  doc.save(safeFilename(`Etape ${unit.tag} ${new Date().toISOString().slice(0, 10)}.pdf`));
}

export function exportFullReportPdf(
  params: SimulationParams,
  sim: SimulationResult,
  compare: ComparisonReport | null,
  lang: Lang
) {
  const doc = createStyledPdf(
    lang === "fr"
      ? "Rapport de Simulation — Valorisation du Trona"
      : "Simulation Report — Trona Valorization",
    lang === "fr" ? `Voie ${params.pathway} · Synthèse complète` : `Pathway ${params.pathway} · Full Summary`,
    lang
  );

  let y = 35;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(lang === "fr" ? "1. Indicateurs clés (KPI)" : "1. Key Performance Indicators (KPI)", 14, y);

  autoTable(doc, {
    startY: y + 4,
    head: [[lang === "fr" ? "Indicateur" : "Metric", lang === "fr" ? "Valeur" : "Value", lang === "fr" ? "Unité" : "Unit"]],
    body: [
      [lang === "fr" ? "Débit minerai alimentation" : "Trona ore feed rate", formatNum(sim.kpis.oreFeed_kg_h, 1, lang), "kg/h"],
      [lang === "fr" ? "Na₂CO₃ anhydre produit" : "Dense Na₂CO₃ produced", formatNum(sim.kpis.productAnhydrous_kg_h, 1, lang), "kg/h"],
      [lang === "fr" ? "Cristaux monohydrate / sel" : "Crystals produced", formatNum(sim.kpis.crystalsHydrated_kg_h, 1, lang), "kg/h"],
      [lang === "fr" ? "Rendement de cristallisation" : "Crystallization yield", formatNum(sim.kpis.crystYield_pct, 2, lang), "%"],
      [lang === "fr" ? "Rendement global" : "Overall yield", formatNum(sim.kpis.overallYield_pct, 2, lang), "%"],
      [lang === "fr" ? "Pureté produit" : "Product purity", formatNum(sim.kpis.purity_pct, 2, lang), "%"],
      [lang === "fr" ? "Eau évaporée totale" : "Total water evaporated", formatNum(sim.kpis.waterEvaporated_kg_h, 1, lang), "kg/h"],
      [lang === "fr" ? "Énergie spécifique" : "Specific energy", `${formatNum(sim.kpis.specificEnergy_kWh_t, 0, lang)} (${formatNum(sim.kpis.specificEnergy_GJ_t, 2, lang)} GJ/t)`, "kWh/t"],
      [lang === "fr" ? "Économie de vapeur" : "Steam economy", formatNum(sim.kpis.steamEconomy, 2, lang), "kg/kg"],
      [lang === "fr" ? "Taille médiane L₅₀ (MSMPR)" : "Median crystal size L₅₀", formatNum(sim.kpis.medianSize_L50_um, 1, lang), "µm"],
      [lang === "fr" ? "Sursaturation σ" : "Supersaturation σ", formatNum(sim.kpis.sigma, 4, lang), "-"],
      [lang === "fr" ? "Fermeture bilan matière" : "Mass balance closure error", formatNum(sim.massBalance.closureError_pct, 6, lang), "%"],
    ],
    headStyles: { fillColor: [74, 36, 16] },
    alternateRowStyles: { fillColor: [251, 235, 214] },
    margin: { left: 14, right: 14 },
    styles: { fontSize: 8.5 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(lang === "fr" ? "2. Résumé des équipements" : "2. Equipment Summary", 14, y);

  autoTable(doc, {
    startY: y + 4,
    head: [["Tag", lang === "fr" ? "Équipement" : "Unit", "T_out (°C)", "Duty (kW)", lang === "fr" ? "Indicateur clé" : "Key Metric"]],
    body: sim.units.map((u) => [
      u.tag,
      lang === "fr" ? u.nameFr : u.nameEn,
      formatNum(u.T_out_C, 1, lang),
      formatNum(u.duty_kW, 1, lang),
      u.keyMetricValue,
    ]),
    headStyles: { fillColor: [122, 59, 16] },
    alternateRowStyles: { fillColor: [251, 235, 214] },
    margin: { left: 14, right: 14 },
    styles: { fontSize: 8 },
  });

  if (compare) {
    doc.addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(
      lang === "fr"
        ? `3. Comparaison ${compare.simulatorName} vs Modèle`
        : `3. Comparison ${compare.simulatorName} vs Model`,
      14,
      20
    );

    const pairedRows = compare.rows.filter((r) => r.refValue !== null).slice(0, 22);
    autoTable(doc, {
      startY: 25,
      head: [[
        lang === "fr" ? "Entité" : "Entity",
        lang === "fr" ? "Propriété" : "Property",
        "Ref",
        lang === "fr" ? "Modèle" : "Model",
        "Δ (%)",
      ]],
      body: pairedRows.map((r) => [
        r.entity,
        `${r.property} (${r.unit})`,
        r.refValue === null ? "—" : formatNum(r.refValue, 2, lang),
        r.modelValue === null ? "—" : formatNum(r.modelValue, 2, lang),
        r.relDiffPct === null ? "—" : `${formatNum(r.relDiffPct, 2, lang)} %`,
      ]),
      headStyles: { fillColor: [200, 116, 43] },
      alternateRowStyles: { fillColor: [251, 235, 214] },
      margin: { left: 14, right: 14 },
      styles: { fontSize: 7.8 },
    });

    const cy = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(lang === "fr" ? "Interprétation scientifique" : "Scientific Interpretation", 14, cy);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const notes = lang === "fr" ? compare.interpretationFr : compare.interpretationEn;
    let ny = cy + 6;
    notes.forEach((p) => {
      const lines = doc.splitTextToSize(`• ${p}`, 180);
      doc.text(lines, 14, ny);
      ny += lines.length * 4.3 + 2;
    });
  }

  finalizePdfPages(doc, lang);
  doc.save(safeFilename(`Rapport Trona ${new Date().toISOString().slice(0, 10)}.pdf`));
}

/** Exporte une archive ZIP contenant un CSV par étape, les flux, les KPI et le scénario JSON */
export async function exportAllZip(
  params: SimulationParams,
  sim: SimulationResult,
  lang: Lang
) {
  const zip = new JSZip();
  const dateStr = new Date().toISOString().slice(0, 10);

  // Scénario JSON reproductible
  zip.file("scenario.json", JSON.stringify({ params, kpis: sim.kpis, massBalance: sim.massBalance }, null, 2));

  // Synthèse des flux
  const streamCsv = buildCsvString(
    lang === "fr" ? "Tableau global des flux" : "Global Stream Summary",
    ["ID", "Label", "T_C", "P_bar", "Total_kg_h", "SolidFrac", "Na2CO3_kg_h", "NaHCO3_kg_h", "H2O_kg_h", "CO2_kg_h", "NaCl_kg_h", "Na2SO4_kg_h", "SiO2_kg_h"],
    Object.values(sim.streams).map((s) => [
      s.id,
      lang === "fr" ? s.labelFr : s.labelEn,
      s.T_C,
      s.P_bar,
      s.totalMass_kg_h,
      s.solidFrac,
      s.components_kg_h.Na2CO3,
      s.components_kg_h.NaHCO3,
      s.components_kg_h.H2O,
      s.components_kg_h.CO2,
      s.components_kg_h.NaCl,
      s.components_kg_h.Na2SO4,
      s.components_kg_h.SiO2,
    ]),
    lang
  );
  zip.file("synthese_flux.csv", streamCsv);

  // Un CSV par étape
  const stepsFolder = zip.folder("etapes");
  sim.units.forEach((u) => {
    const csv = buildCsvString(
      `${u.tag} - ${lang === "fr" ? u.nameFr : u.nameEn}`,
      ["Metric", "Value", "Unit"],
      [
        ["T_in", u.T_in_C, "°C"],
        ["T_out", u.T_out_C, "°C"],
        ["P", u.P_bar, "bar"],
        ["Duty", u.duty_kW, "kW"],
        ["Mass_in", u.massIn_kg_h, "kg/h"],
        ["Mass_out", u.massOut_kg_h, "kg/h"],
        ["Closure_err", u.closureErr_pct, "%"],
        [lang === "fr" ? u.keyMetricLabelFr : u.keyMetricLabelEn, u.keyMetricValue, "-"],
      ],
      lang
    );
    stepsFolder?.file(`${u.tag}.csv`, csv);
  });

  // MSMPR 16 classes
  zip.file(
    "msmpr_psd_16_classes.csv",
    buildCsvString(
      "MSMPR PSD (16 classes Aspen CIPSD)",
      ["Range_um", "Mid_um", "MassFrac_pct", "CumMass_pct", "n_L_m4"],
      sim.msmpr.classes.map((c) => [c.rangeLabel, c.mid_um, c.massFrac_pct, c.cumMass_pct, c.n_L]),
      lang
    )
  );

  const content = await zip.generateAsync({ type: "blob" });
  triggerDownload(content, `Trona Valorisation Export ${dateStr}.zip`);
}
