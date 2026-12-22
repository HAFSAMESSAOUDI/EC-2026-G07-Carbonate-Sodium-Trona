"use client";

import React, { useState } from "react";
import { Archive, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/components/AppProvider";
import { Equipment3D } from "@/components/Equipment3D";
import { FormulaBox } from "@/components/FormulaBox";
import { ExportMenu } from "@/components/ExportMenu";
import { exportAllZip, exportCsvDownload, exportStepPdf } from "@/lib/export-utils";
import { formatNum } from "@/lib/utils";

export default function ProcessPage() {
  const { lang, t, params, setParams, simResult, toast } = useApp();
  const [selectedTag, setSelectedTag] = useState<string>("E-002");

  const activeUnit =
    simResult.units.find((u) => u.tag === selectedTag) ?? simResult.units[0];

  const relatedStreams = Array.from(
    new Set([...(activeUnit?.inStreams ?? []), ...(activeUnit?.outStreams ?? [])])
  )
    .map((id) => simResult.streams[id])
    .filter(Boolean);

  const handleUnitCsv = () => {
    if (!activeUnit) return;
    exportCsvDownload(
      `Etape ${activeUnit.tag} ${new Date().toISOString().slice(0, 10)}.csv`,
      `${activeUnit.tag} - ${lang === "fr" ? activeUnit.nameFr : activeUnit.nameEn}`,
      ["Paramètre", "Valeur", "Unité"],
      [
        ["T_in", activeUnit.T_in_C, "°C"],
        ["T_out", activeUnit.T_out_C, "°C"],
        ["P", activeUnit.P_bar, "bar"],
        ["Duty", activeUnit.duty_kW, "kW"],
        ["Mass_in", activeUnit.massIn_kg_h, "kg/h"],
        ["Mass_out", activeUnit.massOut_kg_h, "kg/h"],
        ["Closure_err", activeUnit.closureErr_pct, "%"],
        [lang === "fr" ? activeUnit.keyMetricLabelFr : activeUnit.keyMetricLabelEn, activeUnit.keyMetricValue, "-"],
      ],
      lang
    );
    toast(`CSV ${activeUnit.tag} exporté`, "ok");
  };

  const handleAllZip = async () => {
    await exportAllZip(params, simResult, lang);
    toast(lang === "fr" ? "Archive ZIP exportée !" : "ZIP archive exported!", "ok");
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Top Process Summary Banner */}
      <div className="panel-warm flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Chaîne de procédé « Monohydrate » (Process III)" : "Monohydrate Process Chain (Process III)"}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === "fr"
              ? "T : 40–300 °C · P : 1 atm · Pureté cible ≈ 98 % · Rendement ≈ 70 % · Sous-produits : CO₂ + eaux usées"
              : "T: 40–300°C · P: 1 atm · Target purity ≈ 98% · Yield ≈ 70% · Byproducts: CO₂ + wastewater"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleAllZip}
          className="btn-trona flex items-center gap-2 px-4 py-2.5 text-xs"
        >
          <Archive className="h-4 w-4" />
          {t.common.exportAllZip}
        </button>
      </div>

      {/* Interactive PFD Flowsheet Strip */}
      <div className="panel-card overflow-x-auto p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-display font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Schéma PFD interactif — Cliquez sur un équipement" : "Interactive PFD — Click any unit operation"}
          </span>
          <span className="text-[var(--muted)]">
            {lang === "fr" ? `Voie active : ${params.pathway}` : `Active pathway: ${params.pathway}`}
          </span>
        </div>

        <div className="flex min-w-[920px] items-center gap-2 py-3">
          {simResult.units.map((u, idx) => {
            const active = u.tag === activeUnit.tag;
            return (
              <React.Fragment key={u.tag}>
                <button
                  type="button"
                  onClick={() => setSelectedTag(u.tag)}
                  className={`flex min-w-[88px] flex-col items-center rounded-2xl border-2 px-2.5 py-2.5 text-center transition ${
                    active
                      ? "scale-[1.04] border-[var(--accent)] bg-[#7A3B10] text-[#FFFAF3] shadow-lg dark:bg-[#C9834A] dark:text-[#1B120C]"
                      : "border-[var(--border-warm)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <span className="font-mono text-[11px] font-extrabold">{u.tag}</span>
                  <span className="mt-0.5 line-clamp-1 text-[9.5px] opacity-85">
                    {lang === "fr" ? u.nameFr.split(" ")[0] : u.nameEn.split(" ")[0]}
                  </span>
                  <span className={`mt-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${active ? "bg-white/20" : "bg-[var(--surface-card)] text-[var(--accent)]"}`}>
                    {formatNum(u.T_out_C, 0, lang)} °C
                  </span>
                </button>
                {idx < simResult.units.length - 1 && (
                  <div className="flex flex-col items-center">
                    <span className="text-[8px] font-bold text-[var(--muted)]">F{idx + 1}</span>
                    <div className="h-0.5 w-4 bg-[var(--brown-600)]/60" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Selected Equipment Detail Panel */}
      {activeUnit && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* 3D Animation Column */}
          <div className="space-y-4 lg:col-span-6">
            <Equipment3D
              tag={activeUnit.tag}
              temperatureC={activeUnit.T_out_C}
              flowRateKgH={activeUnit.massIn_kg_h}
              crystalSizeUm={simResult.kpis.medianSize_L50_um}
              height={340}
            />

            {/* Quick inline editable parameter for the active unit */}
            <div className="panel-card p-4">
              <div className="mb-2 text-xs font-extrabold uppercase text-[var(--brown-900)]">
                {lang === "fr" ? "Paramètre opératoire clé (temps réel)" : "Key Operating Parameter (Live)"}
              </div>
              {activeUnit.tag === "CA-001" && (
                <label className="block text-xs">
                  <div className="mb-1 flex justify-between">
                    <span>T calcineur (°C)</span>
                    <strong>{params.calcinerTemp_C} °C</strong>
                  </div>
                  <input type="range" min={140} max={320} step={5} value={params.calcinerTemp_C} onChange={(e) => setParams((p) => ({ ...p, calcinerTemp_C: Number(e.target.value) }))} className="trona-slider" />
                </label>
              )}
              {activeUnit.tag === "AD-001" && (
                <label className="block text-xs">
                  <div className="mb-1 flex justify-between">
                    <span>T dissolution (°C)</span>
                    <strong>{params.dissolverTemp_C} °C</strong>
                  </div>
                  <input type="range" min={45} max={100} step={1} value={params.dissolverTemp_C} onChange={(e) => setParams((p) => ({ ...p, dissolverTemp_C: Number(e.target.value) }))} className="trona-slider" />
                </label>
              )}
              {(activeUnit.tag === "E-001" || activeUnit.tag === "E-002") && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <div className="mb-1 flex justify-between">
                      <span>T cristallisation</span>
                      <strong>{params.crystTemp_C} °C</strong>
                    </div>
                    <input type="range" min={30} max={115} step={1} value={params.crystTemp_C} onChange={(e) => setParams((p) => ({ ...p, crystTemp_C: Number(e.target.value) }))} className="trona-slider" />
                  </label>
                  <label className="block text-xs">
                    <div className="mb-1 flex justify-between">
                      <span>{lang === "fr" ? "Taux évaporation" : "Evap. fraction"}</span>
                      <strong>{(params.evapFraction * 100).toFixed(0)} %</strong>
                    </div>
                    <input type="range" min={0.2} max={0.85} step={0.01} value={params.evapFraction} onChange={(e) => setParams((p) => ({ ...p, evapFraction: Number(e.target.value) }))} className="trona-slider" />
                  </label>
                </div>
              )}
              {activeUnit.tag === "CE-001" && (
                <label className="block text-xs">
                  <div className="mb-1 flex justify-between">
                    <span>SOLID-SPLIT</span>
                    <strong>{(params.solidSplit * 100).toFixed(1)} %</strong>
                  </div>
                  <input type="range" min={0.7} max={0.999} step={0.005} value={params.solidSplit} onChange={(e) => setParams((p) => ({ ...p, solidSplit: Number(e.target.value) }))} className="trona-slider" />
                </label>
              )}
              {activeUnit.tag === "D-001" && (
                <label className="block text-xs">
                  <div className="mb-1 flex justify-between">
                    <span>T sécheur (°C)</span>
                    <strong>{params.dryerTemp_C} °C</strong>
                  </div>
                  <input type="range" min={110} max={200} step={2} value={params.dryerTemp_C} onChange={(e) => setParams((p) => ({ ...p, dryerTemp_C: Number(e.target.value) }))} className="trona-slider" />
                </label>
              )}
              {!["CA-001", "AD-001", "E-001", "E-002", "CE-001", "D-001"].includes(activeUnit.tag) && (
                <label className="block text-xs">
                  <div className="mb-1 flex justify-between">
                    <span>{lang === "fr" ? "Débit alimentation minerai" : "Ore feed rate"}</span>
                    <strong>{params.oreFlow_kg_h} kg/h</strong>
                  </div>
                  <input type="range" min={200} max={4000} step={50} value={params.oreFlow_kg_h} onChange={(e) => setParams((p) => ({ ...p, oreFlow_kg_h: Number(e.target.value) }))} className="trona-slider" />
                </label>
              )}
            </div>

            {/* PSD Chart specifically on Crystallizer / Screen */}
            {(activeUnit.tag === "E-002" || activeUnit.tag === "SC-001") && (
              <div className="panel-card p-4">
                <div className="mb-2 text-xs font-extrabold uppercase text-[var(--brown-900)]">
                  {lang === "fr" ? "Granulométrie 16 classes (Aspen CIPSD 19,8–800 µm)" : "16-Class PSD (Aspen CIPSD 19.8–800 µm)"}
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={simResult.msmpr.classes}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                      <XAxis dataKey="mid_um" tick={{ fontSize: 9 }} />
                      <YAxis unit="%" tick={{ fontSize: 9 }} />
                      <Tooltip contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }} />
                      <Bar dataKey="massFrac_pct" name="Part massique (%)" fill="#C8742B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Calculation Sheet Column */}
          <div className="space-y-4 lg:col-span-6">
            <div className="panel-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#7A3B10] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#FFFAF3]">
                      {activeUnit.tag}
                    </span>
                    {activeUnit.aspenBlock && (
                      <span className="rounded-lg bg-[#7FB4DE]/25 px-2 py-0.5 text-[10px] font-bold text-[var(--brown-900)]">
                        Aspen: {activeUnit.aspenBlock}
                      </span>
                    )}
                    {activeUnit.status === "ok" && <CheckCircle2 className="h-4 w-4 text-[var(--ok)]" />}
                    {activeUnit.status === "warn" && <AlertTriangle className="h-4 w-4 text-[var(--warn)]" />}
                    {activeUnit.status === "err" && <XCircle className="h-4 w-4 text-[var(--err)]" />}
                  </div>
                  <h3 className="font-display mt-2 text-lg font-extrabold uppercase text-[var(--brown-900)]">
                    {lang === "fr" ? activeUnit.nameFr : activeUnit.nameEn}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    {lang === "fr" ? activeUnit.roleFr : activeUnit.roleEn}
                  </p>
                </div>

                <ExportMenu
                  onExportCsv={handleUnitCsv}
                  onExportPdf={() => {
                    exportStepPdf(activeUnit, simResult, lang);
                    toast(`PDF ${activeUnit.tag} généré`, "ok");
                  }}
                  previewTitle={`${activeUnit.tag} — ${lang === "fr" ? activeUnit.nameFr : activeUnit.nameEn}`}
                  previewRows={[
                    { label: "T in / out", value: `${formatNum(activeUnit.T_in_C, 1, lang)} → ${formatNum(activeUnit.T_out_C, 1, lang)} °C` },
                    { label: "P", value: `${formatNum(activeUnit.P_bar, 2, lang)} bar` },
                    { label: "Duty", value: `${formatNum(activeUnit.duty_kW, 2, lang)} kW` },
                    { label: lang === "fr" ? "Masse entrée / sortie" : "Mass in / out", value: `${formatNum(activeUnit.massIn_kg_h, 1, lang)} / ${formatNum(activeUnit.massOut_kg_h, 1, lang)} kg/h` },
                    { label: lang === "fr" ? "Erreur fermeture" : "Closure error", value: `${formatNum(activeUnit.closureErr_pct, 5, lang)} %` },
                  ]}
                />
              </div>

              {/* Metrics grid */}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-[var(--surface)] p-3">
                  <div className="text-[10px] font-bold uppercase text-[var(--muted)]">T out</div>
                  <div className="font-display text-lg font-extrabold text-[var(--brown-900)]">
                    {formatNum(activeUnit.T_out_C, 1, lang)} °C
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--surface)] p-3">
                  <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Duty</div>
                  <div className="font-display text-lg font-extrabold text-[var(--accent)]">
                    {formatNum(activeUnit.duty_kW, 1, lang)} kW
                  </div>
                </div>
                <div className="col-span-2 rounded-xl bg-[var(--surface)] p-3 sm:col-span-1">
                  <div className="text-[10px] font-bold uppercase text-[var(--muted)]">
                    {lang === "fr" ? activeUnit.keyMetricLabelFr : activeUnit.keyMetricLabelEn}
                  </div>
                  <div className="text-xs font-extrabold text-[var(--brown-900)]">
                    {activeUnit.keyMetricValue}
                  </div>
                </div>
              </div>

              {/* Equations */}
              {activeUnit.equations.map((eq, i) => (
                <FormulaBox
                  key={i}
                  number={`${activeUnit.tag}.${i + 1}`}
                  latex={eq}
                  source={lang === "fr" ? "Bilan unitaire" : "Unit balance"}
                />
              ))}

              {/* Streams table for this unit */}
              {relatedStreams.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="trona-table w-full text-left text-xs">
                    <thead>
                      <tr className="border-b-2 border-[var(--brown-600)]/30 text-[10px] uppercase text-[var(--brown-900)]">
                        <th className="py-2 pr-2">Flux</th>
                        <th className="py-2 px-2">T (°C)</th>
                        <th className="py-2 px-2 text-right">Total (kg/h)</th>
                        <th className="py-2 px-2 text-right">Na₂CO₃</th>
                        <th className="py-2 pl-2 text-right">H₂O</th>
                      </tr>
                    </thead>
                    <tbody>
                      {relatedStreams.map((s) => (
                        <tr key={s.id} className="border-b border-[var(--border-warm)]/60">
                          <td className="py-2 pr-2 font-semibold">{s.id} · {lang === "fr" ? s.labelFr : s.labelEn}</td>
                          <td className="py-2 px-2 tabular-nums">{formatNum(s.T_C, 1, lang)}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{formatNum(s.totalMass_kg_h, 1, lang)}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{formatNum(s.components_kg_h.Na2CO3, 1, lang)}</td>
                          <td className="py-2 pl-2 text-right font-mono tabular-nums">{formatNum(s.components_kg_h.H2O, 1, lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full Equipment Table (Table 1) */}
      <div className="panel-card overflow-x-auto p-5">
        <h3 className="font-display mb-3 text-sm font-extrabold uppercase text-[var(--brown-900)]">
          {lang === "fr" ? "Tableau récapitulatif des équipements" : "Equipment Summary Table"}
        </h3>
        <table className="trona-table w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr className="border-b-2 border-[var(--brown-600)]/40 text-[10px] uppercase text-[var(--brown-900)]">
              <th className="py-2 pr-2">Tag</th>
              <th className="py-2 px-2">{lang === "fr" ? "Équipement" : "Equipment"}</th>
              <th className="py-2 px-2">Aspen</th>
              <th className="py-2 px-2 text-right">T out (°C)</th>
              <th className="py-2 px-2 text-right">Duty (kW)</th>
              <th className="py-2 px-2 text-right">Bilan (%)</th>
              <th className="py-2 pl-2">{lang === "fr" ? "Indicateur" : "Metric"}</th>
            </tr>
          </thead>
          <tbody>
            {simResult.units.map((u) => (
              <tr
                key={u.tag}
                onClick={() => setSelectedTag(u.tag)}
                className="cursor-pointer border-b border-[var(--border-warm)]/60 transition hover:bg-[var(--surface-2)]/70"
              >
                <td className="py-2 pr-2 font-mono font-bold text-[var(--brown-900)]">{u.tag}</td>
                <td className="py-2 px-2 font-semibold">{lang === "fr" ? u.nameFr : u.nameEn}</td>
                <td className="py-2 px-2 text-[var(--muted)]">{u.aspenBlock ?? "—"}</td>
                <td className="py-2 px-2 text-right tabular-nums">{formatNum(u.T_out_C, 1, lang)}</td>
                <td className="py-2 px-2 text-right tabular-nums">{formatNum(u.duty_kW, 1, lang)}</td>
                <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--ok)]">
                  {formatNum(u.closureErr_pct, 4, lang)}
                </td>
                <td className="py-2 pl-2 text-[var(--muted)]">{u.keyMetricValue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
