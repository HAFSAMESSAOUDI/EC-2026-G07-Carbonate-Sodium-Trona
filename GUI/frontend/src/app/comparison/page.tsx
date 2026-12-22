"use client";

import React, { useEffect, useState } from "react";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  Download,
  GitCompareArrows,
  Upload,
} from "lucide-react";
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/AppProvider";
import { ExportMenu } from "@/components/ExportMenu";
import { exportCsvDownload, exportFullReportPdf } from "@/lib/export-utils";
import { ComparisonReport, DEFAULT_ASPEN_PARAMS, ReferenceDataset } from "@/lib/core";
import { formatNum } from "@/lib/utils";

interface RefRecord {
  id: number;
  name: string;
  simulatorName: string;
  isActive: boolean;
}

export default function ComparisonPage() {
  const { lang, params, applyPreset, simResult, toast } = useApp();
  const [report, setReport] = useState<ComparisonReport | null>(null);
  const [refData, setRefData] = useState<ReferenceDataset | null>(null);
  const [refsList, setRefsList] = useState<RefRecord[]>([]);
  const [selectedRefId, setSelectedRefId] = useState<number | undefined>(undefined);
  const [dragOver, setDragOver] = useState(false);

  const loadRefs = async () => {
    try {
      const res = await fetch("/api/aspen");
      if (res.ok) {
        const d = await res.json();
        setRefsList(d.references ?? []);
      }
    } catch {
      // ignore
    }
  };

  const runCompare = async (refId?: number) => {
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          params: params.pathway === "B" ? params : DEFAULT_ASPEN_PARAMS,
          referenceId: refId ?? selectedRefId,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setReport(d.report);
        setRefData(d.reference);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadRefs();
    void runCompare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const parseUploadedFile = async (file: File) => {
    try {
      let rows: Array<Record<string, unknown>> = [];
      if (file.name.toLowerCase().endsWith(".csv")) {
        const text = await file.text();
        const parsed = Papa.parse<Record<string, unknown>>(text, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
        });
        rows = parsed.data;
      } else if (file.name.toLowerCase().endsWith(".xlsx") || file.name.toLowerCase().endsWith(".xls")) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
      } else if (file.name.toLowerCase().endsWith(".json")) {
        const json = JSON.parse(await file.text()) as ReferenceDataset;
        await fetch("/api/aspen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: file.name.replace(/\.json$/i, ""),
            simulatorName: json.metadata?.simulator ?? "JSON Import",
            sourceFilename: file.name,
            dataJson: json,
            setActive: true,
          }),
        });
        await loadRefs();
        await runCompare();
        toast(lang === "fr" ? "Référence JSON importée !" : "JSON reference imported!", "ok");
        return;
      } else {
        toast(lang === "fr" ? "Format accepté : CSV, XLSX ou JSON" : "Accepted: CSV, XLSX, or JSON", "warn");
        return;
      }

      if (rows.length === 0) {
        toast(lang === "fr" ? "Fichier vide ou entêtes invalides" : "Empty file or invalid headers", "err");
        return;
      }

      // Convert rows into ReferenceDataset with automatic unit checks (K -> °C, kg/s -> kg/h, Pa -> bar)
      const streams: ReferenceDataset["streams"] = {};
      rows.forEach((r) => {
        const sid = String(r.stream_id ?? r.ID ?? r.Stream ?? "").trim();
        if (!sid) return;
        const rawT = typeof r.T_C === "number" ? r.T_C : typeof r.T_K === "number" ? r.T_K - 273.15 : null;
        const rawP = typeof r.P_bar === "number" ? r.P_bar : typeof r.P_Pa === "number" ? r.P_Pa / 1e5 : null;
        const rawFlow =
          typeof r.totalMass_kg_h === "number"
            ? r.totalMass_kg_h
            : typeof r.totalMass_kg_s === "number"
            ? r.totalMass_kg_s * 3600
            : null;
        streams[sid] = {
          label: String(r.label ?? sid),
          T_C: rawT,
          P_bar: rawP,
          totalMass_kg_h: rawFlow,
          solidFrac: typeof r.solidFrac === "number" ? r.solidFrac : null,
          vaporFrac: typeof r.vaporFrac === "number" ? r.vaporFrac : null,
          components_kg_h: {
            H2O: typeof r.H2O_kg_h === "number" ? r.H2O_kg_h : null,
            Na2CO3: typeof r.Na2CO3_kg_h === "number" ? r.Na2CO3_kg_h : null,
            NaHCO3: typeof r.NaHCO3_kg_h === "number" ? r.NaHCO3_kg_h : null,
            NaCl: typeof r.NaCl_kg_h === "number" ? r.NaCl_kg_h : null,
            Na2SO4: typeof r.Na2SO4_kg_h === "number" ? r.Na2SO4_kg_h : null,
            SiO2: typeof r.SiO2_kg_h === "number" ? r.SiO2_kg_h : null,
          },
        };
      });

      const dataset: ReferenceDataset = {
        metadata: {
          simulator: `Import (${file.name})`,
          notes: "Imported via CSV/XLSX drag-and-drop with unit normalization.",
        },
        streams,
        blocks: refData?.blocks ?? {},
      };

      const res = await fetch("/api/aspen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          simulatorName: "Aspen Plus Import",
          sourceFilename: file.name,
          dataJson: dataset,
          setActive: true,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setSelectedRefId(d.reference.id);
        await loadRefs();
        await runCompare(d.reference.id);
        toast(lang === "fr" ? `${rows.length} flux importés & sauvegardés !` : `${rows.length} streams imported & saved!`, "ok");
      }
    } catch {
      toast(lang === "fr" ? "Erreur lecture fichier importé" : "Error parsing uploaded file", "err");
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Banner */}
      <div className="panel-warm flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-[var(--accent)]" />
            <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Comparaison Simulateur (Aspen Plus) / Modèle" : "Simulator (Aspen Plus) vs Model Comparison"}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === "fr"
              ? "Architecture indépendante du simulateur (Aspen Plus ELECNRTL aujourd'hui). Tout champ absent reste strictement à « — »."
              : "Simulator-agnostic comparison (Aspen Plus ELECNRTL today). Missing fields remain strictly '—'."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset("aspen")}
            className="rounded-xl border border-[var(--brown-600)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold hover:bg-[var(--surface-2)]"
          >
            {lang === "fr" ? "Aligner sur B1–B5 Aspen" : "Align to Aspen B1–B5"}
          </button>
          <ExportMenu
            onExportCsv={() => {
              if (!report) return;
              exportCsvDownload(
                `Comparaison Aspen ${new Date().toISOString().slice(0, 10)}.csv`,
                `Comparison ${report.simulatorName}`,
                ["Entité", "Propriété", "Unité", "Référence", "Modèle", "Écart abs", "Écart %"],
                report.rows.map((r) => [r.entity, r.property, r.unit, r.refValue, r.modelValue, r.absDiff, r.relDiffPct]),
                lang
              );
              toast("CSV comparaison exporté", "ok");
            }}
            onExportPdf={() => {
              exportFullReportPdf(params, simResult, report, lang);
              toast("Rapport PDF comparaison généré", "ok");
            }}
          />
        </div>
      </div>

      {/* Warning UCR02.32 Scientific Callout */}
      <div className="rounded-2xl border-2 border-[#D99A2B]/60 bg-[#D99A2B]/12 p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B8442F]" />
          <div>
            <strong className="font-display uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "⚠ Note critique : Warning Aspen UCR02.32 (SALT2 — monohydrate à 65 °C)" : "⚠ Critical Note: Aspen Warning UCR02.32 (SALT2 — monohydrate at 65°C)"}
            </strong>
            <p className="mt-1 leading-relaxed text-[var(--text)]">
              {lang === "fr"
                ? "Dans Simulation_TRONA_FINAL, l'essai configuré avec SALT2 (Na₂CO₃·H₂O), T = 65 °C et duty = 0,75 a retourné « crystal product flow rate is zero ». À 65 °C, la solubilité du monohydrate est ≈ 46,1 g/100 g H₂O (~31,6 % massique) : sans évaporation suffisante pour franchir ce seuil de saturation, la masse de cristaux reste nulle. Le passage final vers SALT1 (Na₂CO₃ anhydre) à 85 °C / 0,5 bar / 698 kW produit alors 0,116 kg/s (~418 kg/h) de solides."
                : "In Simulation_TRONA_FINAL, the run specifying SALT2 (Na₂CO₃·H₂O) at 65°C and duty = 0.75 returned 'crystal product flow rate is zero'. At 65°C, monohydrate solubility is ≈ 46.1 g/100 g H₂O (~31.6 wt%): without sufficient evaporation duty to cross saturation, zero crystals precipitate. The final SALT1 run at 85°C / 0.5 bar / 698 kW yields 0.116 kg/s (~418 kg/h) of crystals."}
            </p>
          </div>
        </div>
      </div>

      {/* Metrics + Parity + Dropzone */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {report && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatBox label={lang === "fr" ? "Points appariés" : "Paired pts"} value={String(report.metrics.pairedCount)} />
              <StatBox label="MAPE" value={report.metrics.mape_pct === null ? "—" : `${formatNum(report.metrics.mape_pct, 1, lang)} %`} />
              <StatBox label="RMSE" value={report.metrics.rmse === null ? "—" : formatNum(report.metrics.rmse, 1, lang)} />
              <StatBox label="R²" value={report.metrics.r2 === null ? "—" : formatNum(report.metrics.r2, 4, lang)} />
            </div>
          )}

          {/* Parity Plot */}
          {report && (
            <div className="panel-card p-4">
              <h3 className="font-display mb-2 text-xs font-extrabold uppercase text-[var(--brown-900)]">
                {lang === "fr" ? "Diagramme de parité (Modèle vs Aspen Plus)" : "Parity Plot (Model vs Aspen Plus)"}
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                    <XAxis type="number" dataKey="aspen" name="Aspen" tick={{ fontSize: 10 }} />
                    <YAxis type="number" dataKey="model" name={lang === "fr" ? "Modèle" : "Model"} tick={{ fontSize: 10 }} />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }}
                    />
                    <ReferenceLine
                      segment={[
                        { x: 0, y: 0 },
                        { x: 1600, y: 1600 },
                      ]}
                      stroke="#7A3B10"
                      strokeDasharray="5 4"
                    />
                    <Scatter data={report.parityPoints.map(({ ref: aspen, ...p }) => ({ ...p, aspen }))} fill="#C8742B" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* Upload CSV/XLSX/JSON + Reference selector */}
        <div className="space-y-4 lg:col-span-5">
          <div className="panel-card p-5">
            <h3 className="font-display mb-3 text-xs font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Importer un export simulateur (CSV / XLSX / JSON)" : "Import Simulator Export (CSV / XLSX / JSON)"}
            </h3>

            <label
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files[0];
                if (f) void parseUploadedFile(f);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                dragOver
                  ? "border-[var(--accent)] bg-[var(--accent)]/10"
                  : "border-[var(--brown-600)]/45 bg-[var(--surface)] hover:border-[var(--accent)]"
              }`}
            >
              <Upload className="h-7 w-7 text-[var(--accent)]" />
              <span className="mt-2 text-xs font-bold text-[var(--brown-900)]">
                {lang === "fr" ? "Glisser-déposer ou cliquer" : "Drag & drop or click"}
              </span>
              <span className="mt-1 text-[10px] text-[var(--muted)]">
                Aspen Stream Summary · kg/s↔kg/h, K↔°C, Pa↔bar
              </span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void parseUploadedFile(f);
                }}
              />
            </label>

            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="/api/export/template?file=aspen_template"
                className="flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3 py-1.5 text-[11px] font-bold text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
              >
                <Download className="h-3.5 w-3.5" />
                {lang === "fr" ? "Modèle CSV" : "CSV Template"}
              </a>
              <a
                href="/api/export/template?file=aspen_json"
                className="flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3 py-1.5 text-[11px] font-bold text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
              >
                <Download className="h-3.5 w-3.5" />
                aspen_reference.json
              </a>
            </div>

            {refsList.length > 0 && (
              <div className="mt-4">
                <label className="text-[10px] font-bold uppercase text-[var(--muted)]">
                  {lang === "fr" ? "Jeu de référence actif" : "Active reference dataset"}
                </label>
                <select
                  value={selectedRefId ?? refsList.find((r) => r.isActive)?.id ?? refsList[0].id}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setSelectedRefId(id);
                    void runCompare(id);
                  }}
                  className="mt-1 w-full rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold"
                >
                  {refsList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.simulatorName})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Side-by-side table */}
      {report && (
        <div className="panel-card overflow-x-auto p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Tableau comparatif blocs & flux" : "Side-by-Side Blocks & Streams Table"}
            </h3>
            <div className="flex gap-2 text-[10px] font-bold">
              <span className="rounded-full bg-[#3F8F5B]/20 px-2 py-0.5 text-[#3F8F5B]">&lt; 2 % OK</span>
              <span className="rounded-full bg-[#D99A2B]/20 px-2 py-0.5 text-[#B67B14]">2–5 % Warn</span>
              <span className="rounded-full bg-[#B8442F]/20 px-2 py-0.5 text-[#B8442F]">&gt; 5 % Err</span>
            </div>
          </div>

          <table className="trona-table w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[var(--brown-600)]/35 text-[10px] uppercase text-[var(--brown-900)]">
                <th className="py-2 pr-2">{lang === "fr" ? "Entité" : "Entity"}</th>
                <th className="py-2 px-2">{lang === "fr" ? "Propriété" : "Property"}</th>
                <th className="py-2 px-2 text-right">Aspen</th>
                <th className="py-2 px-2 text-right">{lang === "fr" ? "Modèle" : "Model"}</th>
                <th className="py-2 px-2 text-right">Δ abs</th>
                <th className="py-2 pl-2 text-right">Δ (%)</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r, i) => (
                <tr key={i} className="border-b border-[var(--border-warm)]/50">
                  <td className="py-2 pr-2 font-mono font-bold text-[var(--brown-900)]">{r.entity}</td>
                  <td className="py-2 px-2">{r.property} <span className="text-[var(--muted)]">({r.unit})</span></td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {r.refValue === null ? "—" : formatNum(r.refValue, 2, lang)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {r.modelValue === null ? "—" : formatNum(r.modelValue, 2, lang)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {r.absDiff === null ? "—" : formatNum(r.absDiff, 2, lang)}
                  </td>
                  <td className="py-2 pl-2 text-right">
                    {r.relDiffPct === null ? (
                      <span className="text-[var(--muted)]">—</span>
                    ) : (
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                          r.status === "ok"
                            ? "bg-[#3F8F5B]/20 text-[#3F8F5B]"
                            : r.status === "warn"
                            ? "bg-[#D99A2B]/20 text-[#B67B14]"
                            : "bg-[#B8442F]/20 text-[#B8442F]"
                        }`}
                      >
                        {formatNum(r.relDiffPct, 2, lang)} %
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Scientific Interpretation */}
      {report && (
        <div className="panel-card p-5">
          <h3 className="font-display mb-3 text-sm font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Interprétation scientifique des écarts" : "Scientific Interpretation of Deviations"}
          </h3>
          <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--text)]">
            {(lang === "fr" ? report.interpretationFr : report.interpretationEn).map((p, i) => (
              <li key={i} className="rounded-xl border-l-4 border-[var(--accent)] bg-[var(--surface)] px-4 py-3">
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel-card p-3.5 text-center">
      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">{label}</div>
      <div className="font-display mt-1 text-xl font-extrabold tabular-nums text-[var(--brown-900)]">{value}</div>
    </div>
  );
}
