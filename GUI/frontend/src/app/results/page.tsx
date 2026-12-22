"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Coins,
  FileJson,
  FileText,
  History,
  ShieldAlert,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/AppProvider";
import { exportAllZip, exportFullReportPdf } from "@/lib/export-utils";
import {
  calculateEconomics,
  DEFAULT_ECONOMICS_REF,
  SAFETY_TABLE_DATA,
} from "@/lib/core";
import { formatNum } from "@/lib/utils";

interface HistoryLog {
  id: number;
  scenarioName: string;
  pathway: string;
  oreFlowKgH: number;
  crystTempC: number;
  crystalRateKgH: number;
  overallYieldPct: number;
  purityPct: number;
  specificEnergyKwhT: number;
  closureErrorPct: number;
  createdAt: string;
}

export default function ResultsPage() {
  const { lang, params, simResult, toast } = useApp();
  const [capacity, setCapacity] = useState(5);
  const [sellingPrice, setSellingPrice] = useState(22000);
  const [includeVar, setIncludeVar] = useState(false);
  const [logs, setLogs] = useState<HistoryLog[]>([]);

  const econ = useMemo(
    () =>
      calculateEconomics({
        ...DEFAULT_ECONOMICS_REF,
        capacity_t_day: capacity,
        sellingPrice_PHP_t: sellingPrice,
        includeVariableCosts: includeVar,
      }),
    [capacity, sellingPrice, includeVar]
  );

  useEffect(() => {
    fetch("/api/history")
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((d) => setLogs(d.logs ?? []))
      .catch(() => {});
  }, []);

  const handleJsonExport = () => {
    const blob = new Blob([JSON.stringify({ params, kpis: simResult.kpis, economics: econ }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Trona_Scenario_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast(lang === "fr" ? "Scénario JSON exporté" : "Scenario JSON exported", "ok");
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Top Export Center */}
      <div className="panel-warm flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Résultats, Économie, Sécurité & Exports" : "Results, Economics, Safety & Exports"}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === "fr"
              ? "Synthèse complète du projet, méthode de Lang exacte (PHP), empreinte énergétique/CO₂ et journal PostgreSQL."
              : "Project summary, exact Lang method (PHP), energy/CO₂ comparison, and PostgreSQL calculation journal."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              exportFullReportPdf(params, simResult, null, lang);
              toast(lang === "fr" ? "Rapport PDF A4 généré !" : "A4 PDF report generated!", "ok");
            }}
            className="btn-trona flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <FileText className="h-4 w-4" />
            {lang === "fr" ? "Rapport PDF complet" : "Full PDF Report"}
          </button>
          <button
            type="button"
            onClick={async () => {
              await exportAllZip(params, simResult, lang);
              toast(lang === "fr" ? "Archive ZIP exportée !" : "ZIP archive exported!", "ok");
            }}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--brown-600)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-bold hover:bg-[var(--surface-2)]"
          >
            <Archive className="h-4 w-4 text-[var(--accent)]" />
            ZIP
          </button>
          <button
            type="button"
            onClick={handleJsonExport}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3.5 py-2 text-xs font-bold hover:bg-[var(--surface-2)]"
          >
            <FileJson className="h-4 w-4 text-[var(--brown-700)]" />
            JSON
          </button>
        </div>
      </div>

      {/* Economics Module (Lang Method) */}
      <section className="panel-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-warm)] pb-3">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-[var(--accent)]" />
            <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Économie — Méthode de Lang (Process III, en PHP)" : "Economics — Lang Method (Process III, in PHP)"}
            </h3>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-[#3F8F5B]/15 px-3 py-1 text-[11px] font-bold text-[#3F8F5B]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Δ TCI vs PDF : {formatNum(econ.pdfReferenceCheck.diffTCIPct, 4, lang)} % · Δ Coût : {formatNum(econ.pdfReferenceCheck.diffCostPct, 4, lang)} %
          </span>
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--surface)] p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--muted)]">PCE</div>
                <div className="font-mono text-sm font-extrabold text-[var(--brown-900)]">{formatNum(econ.PCE_PHP, 0, lang)}</div>
              </div>
              <div className="rounded-xl bg-[var(--surface)] p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--muted)]">PPC (×2,50)</div>
                <div className="font-mono text-sm font-extrabold text-[var(--brown-900)]">{formatNum(econ.PPC_PHP, 0, lang)}</div>
              </div>
              <div className="rounded-xl bg-[var(--surface)] p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--muted)]">FCC (×1,40)</div>
                <div className="font-mono text-sm font-extrabold text-[var(--brown-900)]">{formatNum(econ.FCC_PHP, 0, lang)}</div>
              </div>
              <div className="rounded-xl bg-[var(--accent)]/15 p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--brown-700)]">TCI (FCC + 5%)</div>
                <div className="font-mono text-sm font-extrabold text-[var(--accent)]">{formatNum(econ.TCI_PHP, 0, lang)}</div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] p-3 text-xs">
              <div className="flex justify-between py-1">
                <span>{lang === "fr" ? "Coût de production annuel (PHP/an)" : "Annual production cost (PHP/yr)"}</span>
                <strong className="font-mono">{formatNum(econ.totalAnnualCost_PHP, 2, lang)}</strong>
              </div>
              <div className="flex justify-between py-1">
                <span>{lang === "fr" ? "Coût unitaire (PHP/t)" : "Unit cost (PHP/t)"}</span>
                <strong className="font-mono text-[var(--accent)]">{formatNum(econ.costPerTonne_PHP, 0, lang)}</strong>
              </div>
              <div className="flex justify-between py-1">
                <span>ROI / {lang === "fr" ? "Temps retour" : "Payback"}</span>
                <strong className="font-mono text-[var(--ok)]">
                  {formatNum(econ.roi_pct, 1, lang)} % {econ.payback_years ? `(${formatNum(econ.payback_years, 1, lang)} ans)` : ""}
                </strong>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span>{lang === "fr" ? "Capacité usine" : "Plant capacity"}</span>
                  <strong>{capacity} t/j ({capacity * 300} t/an)</strong>
                </div>
                <input type="range" min={2} max={50} step={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} className="trona-slider" />
              </label>
              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span>{lang === "fr" ? "Prix de vente soda ash" : "Soda ash selling price"}</span>
                  <strong>{formatNum(sellingPrice, 0, lang)} PHP/t</strong>
                </div>
                <input type="range" min={12000} max={35000} step={500} value={sellingPrice} onChange={(e) => setSellingPrice(Number(e.target.value))} className="trona-slider" />
              </label>
              <label className="flex items-center gap-2 pt-1 font-semibold">
                <input
                  type="checkbox"
                  checked={includeVar}
                  onChange={(e) => setIncludeVar(e.target.checked)}
                  className="h-4 w-4 accent-[#7A3B10]"
                />
                {lang === "fr" ? "Inclure coûts variables (minerai + vapeur + élec.)" : "Include variable costs (ore + steam + power)"}
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-7">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={econ.breakdown.map((b) => ({
                      name: lang === "fr" ? b.labelFr : b.labelEn,
                      value: Math.round(b.value_PHP),
                      color: b.color,
                    }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={94}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {econ.breakdown.map((b, i) => (
                      <Cell key={i} fill={b.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => [`${formatNum(Number(v), 0, lang)} PHP`, "Coût"]}
                    contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <p className="text-center text-[11px] text-[var(--muted)]">
              {lang === "fr"
                ? "Note : le facteur FCC imprimé dans le PDF Process III vaut 1,40 (donnant exactement TCI = 55 000 878 PHP et coût annuel = 23 104 541,85 PHP à 5 t/j)."
                : "Note: the FCC factor yielding the exact printed Process III PDF table is 1.40 (reproducing TCI = 55,000,878 PHP and annual cost = 23,104,541.85 PHP at 5 t/d)."}
            </p>
          </div>
        </div>
      </section>

      {/* Energy & CO2 Comparison: 1E / 2E / 3E vs MVR */}
      <section className="panel-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <Zap className="h-5 w-5 text-[var(--accent)]" />
          <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Comparaison énergétique & CO₂ : Simple / Multi-effet vs MVR" : "Energy & CO₂ Comparison: Single / Multi-Effect vs MVR"}
          </h3>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={simResult.energyComparison.map((e) => ({
              mode: lang === "fr" ? e.labelFr : e.labelEn,
              kWh_t: e.specificEnergy_kWh_t,
              co2: e.co2_kg_h,
            }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
              <XAxis dataKey="mode" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }} />
              <Bar dataKey="kWh_t" name="kWh / t Na₂CO₃" fill="#7A3B10" radius={[6, 6, 0, 0]} />
              <Bar dataKey="co2" name="CO₂ énergie (kg/h)" fill="#7FB4DE" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Safety & Environment Tables 5-7 */}
      <section className="panel-card overflow-x-auto p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-[#B8442F]" />
          <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Sécurité, toxicité & environnement (Tables 5–7 du document)" : "Safety, Toxicity & Environment (Document Tables 5–7)"}
          </h3>
        </div>
        <table className="trona-table w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr className="border-b-2 border-[var(--brown-600)]/35 text-[10px] uppercase text-[var(--brown-900)]">
              <th className="py-2 pr-2">Substance</th>
              <th className="py-2 px-2">Formule</th>
              <th className="py-2 px-2 text-center">{lang === "fr" ? "Santé" : "Health"}</th>
              <th className="py-2 px-2 text-center">{lang === "fr" ? "Aquatique" : "Aquatic"}</th>
              <th className="py-2 px-2 text-center">{lang === "fr" ? "Flore/Faune" : "Flora/Fauna"}</th>
              <th className="py-2 pl-2">{lang === "fr" ? "Note de prévention" : "Hazard Note"}</th>
            </tr>
          </thead>
          <tbody>
            {SAFETY_TABLE_DATA.map((row) => (
              <tr key={row.formula} className="border-b border-[var(--border-warm)]/50">
                <td className="py-2 pr-2 font-semibold">{row.substance}</td>
                <td className="py-2 px-2 font-mono text-[var(--brown-700)]">{row.formula}</td>
                <td className="py-2 px-2 text-center">
                  <span className={`inline-block rounded-full px-2 py-0.5 font-bold ${row.health >= 4 ? "bg-[#B8442F] text-white" : "bg-[var(--surface-2)]"}`}>
                    {row.health}
                  </span>
                </td>
                <td className="py-2 px-2 text-center">{row.aquatic}</td>
                <td className="py-2 px-2 text-center">{row.floraFauna}</td>
                <td className="py-2 pl-2 text-[var(--muted)]">{lang === "fr" ? row.hazardNoteFr : row.hazardNoteEn}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Run History Journal from PostgreSQL */}
      <section className="panel-card overflow-x-auto p-5">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-5 w-5 text-[var(--accent)]" />
          <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "Journal des simulations (PostgreSQL)" : "Simulation Run Journal (PostgreSQL)"}
          </h3>
        </div>
        {logs.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">
            {lang === "fr" ? "Aucune exécution enregistrée." : "No logged runs yet."}
          </p>
        ) : (
          <table className="trona-table w-full min-w-[660px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-warm)] text-[10px] uppercase text-[var(--brown-900)]">
                <th className="py-2 pr-2">{lang === "fr" ? "Scénario" : "Scenario"}</th>
                <th className="py-2 px-2">Voie</th>
                <th className="py-2 px-2 text-right">Minerai</th>
                <th className="py-2 px-2 text-right">T cryst.</th>
                <th className="py-2 px-2 text-right">Rdt (%)</th>
                <th className="py-2 px-2 text-right">Pureté (%)</th>
                <th className="py-2 pl-2 text-right">Closure (%)</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-[var(--border-warm)]/40">
                  <td className="py-1.5 pr-2 font-semibold">{l.scenarioName}</td>
                  <td className="py-1.5 px-2">{l.pathway}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatNum(l.oreFlowKgH, 0, lang)} kg/h</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatNum(l.crystTempC, 0, lang)} °C</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{formatNum(l.overallYieldPct, 1, lang)}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums text-[var(--ok)]">{formatNum(l.purityPct, 2, lang)}</td>
                  <td className="py-1.5 pl-2 text-right font-mono tabular-nums">{formatNum(l.closureErrorPct, 5, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
