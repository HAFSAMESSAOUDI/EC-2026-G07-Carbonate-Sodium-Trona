"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  GitCompareArrows,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { Plant3D } from "@/components/Plant3D";
import { ExportMenu } from "@/components/ExportMenu";
import { exportCsvDownload, exportFullReportPdf } from "@/lib/export-utils";
import { formatNum } from "@/lib/utils";
import type { SimulationParams } from "@/lib/core";

interface SavedScenario {
  id: number;
  name: string;
  pathway: string;
  isPreset: boolean;
  paramsJson: SimulationParams;
  summaryJson: {
    productAnhydrous_kg_h: number;
    overallYield_pct: number;
    purity_pct: number;
    specificEnergy_kWh_t: number;
  };
}

export default function SimulationPage() {
  const {
    lang,
    t,
    params,
    setParams,
    applyPreset,
    simResult,
    isSimulating,
    runServerSimulation,
    toast,
  } = useApp();

  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [scenarioName, setScenarioName] = useState("");
  const [savingScenario, setSavingScenario] = useState(false);

  const loadScenarios = async () => {
    try {
      const res = await fetch("/api/scenarios");
      if (res.ok) {
        const data = await res.json();
        setScenarios(data.scenarios ?? []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadScenarios();
  }, []);

  // Auto-advance step beacon animation when running
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setActiveStepIdx((i) => (i + 1) % 11);
    }, Math.max(400, 1600 / speed));
    return () => clearInterval(id);
  }, [running, speed]);

  const handleSaveScenario = async () => {
    const clean = scenarioName.trim();
    if (!clean) {
      toast(lang === "fr" ? "Saisissez un nom de scénario" : "Enter a scenario name", "warn");
      return;
    }
    setSavingScenario(true);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean, params }),
      });
      if (res.ok) {
        setScenarioName("");
        await loadScenarios();
        await runServerSimulation({ logRun: true, scenarioName: clean });
        toast(lang === "fr" ? "Scénario sauvegardé dans PostgreSQL !" : "Scenario saved to PostgreSQL!", "ok");
      }
    } finally {
      setSavingScenario(false);
    }
  };

  const handleDeleteScenario = async (id: number) => {
    const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadScenarios();
      toast(lang === "fr" ? "Scénario supprimé" : "Scenario deleted", "info");
    }
  };

  const streamKeys = ["11", "12", "1", "2", "3", "4", "7", "8", "9", "10", "PRODUCT"].filter(
    (k) => simResult.streams[k]
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Top Toolbar: Presets, Pathway, Play Controls */}
      <div className="panel-warm flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase text-[var(--muted)]">Preset:</span>
          <button
            type="button"
            onClick={() => applyPreset("process_iii")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              params.presetName === "process_iii" ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface-card)] text-[var(--brown-700)]"
            }`}
          >
            Process III (Voie A)
          </button>
          <button
            type="button"
            onClick={() => applyPreset("aspen")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              params.presetName === "aspen" ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface-card)] text-[var(--brown-700)]"
            }`}
          >
            Aspen B1–B5 (Voie B)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/comparison"
            className="flex items-center gap-1.5 rounded-xl border border-[var(--brown-600)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--brown-900)] hover:bg-[var(--surface-2)]"
          >
            <GitCompareArrows className="h-3.5 w-3.5 text-[var(--accent)]" />
            {lang === "fr" ? "Comparer avec Aspen" : "Compare with Aspen"}
          </Link>
          <ExportMenu
            onExportCsv={() => {
              exportCsvDownload(
                `Simulation Trona ${new Date().toISOString().slice(0, 10)}.csv`,
                "Simulation Globale Trona",
                ["Flux", "Label", "T_C", "P_bar", "Total_kg_h", "Na2CO3_kg_h", "NaHCO3_kg_h", "H2O_kg_h", "SiO2_kg_h"],
                streamKeys.map((k) => {
                  const s = simResult.streams[k];
                  return [s.id, lang === "fr" ? s.labelFr : s.labelEn, s.T_C, s.P_bar, s.totalMass_kg_h, s.components_kg_h.Na2CO3, s.components_kg_h.NaHCO3, s.components_kg_h.H2O, s.components_kg_h.SiO2];
                }),
                lang
              );
              toast("CSV exporté", "ok");
            }}
            onExportPdf={() => {
              exportFullReportPdf(params, simResult, null, lang);
              toast("PDF généré", "ok");
            }}
          />
        </div>
      </div>

      {/* Main 3-zone grid: Params Left | Plant3D & Results Right */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Parameter Controls */}
        <aside className="space-y-4 xl:col-span-4">
          <div className="panel-card max-h-[820px] space-y-4 overflow-y-auto p-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--border-warm)] pb-2">
              <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
                {lang === "fr" ? "Paramètres d'entrée" : "Input Parameters"}
              </h3>
              <button
                type="button"
                onClick={() => applyPreset(params.presetName === "aspen" ? "aspen" : "process_iii")}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--surface)]"
              >
                <RotateCcw className="h-3 w-3" />
                {t.common.reset}
              </button>
            </div>

            {/* Voie */}
            <div className="rounded-xl bg-[var(--surface)] p-3">
              <div className="mb-2 font-bold text-[var(--brown-900)]">
                {lang === "fr" ? "Voie de procédé" : "Process pathway"}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setParams((p) => ({ ...p, pathway: "A", presetName: "custom" }))}
                  className={`rounded-lg py-1.5 text-[11px] font-bold ${params.pathway === "A" ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface-card)]"}`}
                >
                  A · Calcination
                </button>
                <button
                  type="button"
                  onClick={() => setParams((p) => ({ ...p, pathway: "B", presetName: "custom" }))}
                  className={`rounded-lg py-1.5 text-[11px] font-bold ${params.pathway === "B" ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface-card)]"}`}
                >
                  B · Aspen directe
                </button>
              </div>
            </div>

            {/* Alimentation */}
            <ParamGroup title={lang === "fr" ? "1. Alimentation minerai" : "1. Ore Feed"}>
              <SliderRow
                label={lang === "fr" ? "Débit minerai" : "Ore flowrate"}
                value={params.oreFlow_kg_h}
                min={200}
                max={5000}
                step={50}
                unit="kg/h"
                onChange={(v) => setParams((p) => ({ ...p, oreFlow_kg_h: v, presetName: "custom" }))}
              />
              <SliderRow
                label={lang === "fr" ? "Eau dissolution" : "Dissolution water"}
                value={params.waterFlow_kg_h}
                min={400}
                max={4500}
                step={50}
                unit="kg/h"
                onChange={(v) => setParams((p) => ({ ...p, waterFlow_kg_h: v, dissolutionMode: "fixed_water", presetName: "custom" }))}
              />
              <SliderRow
                label="Na₂CO₃ (%)"
                value={params.composition.Na2CO3}
                min={20}
                max={70}
                step={0.5}
                unit="%"
                onChange={(v) => setParams((p) => ({ ...p, composition: { ...p.composition, Na2CO3: v }, presetName: "custom" }))}
              />
              <SliderRow
                label="NaHCO₃ (%)"
                value={params.composition.NaHCO3}
                min={0}
                max={55}
                step={0.5}
                unit="%"
                onChange={(v) => setParams((p) => ({ ...p, composition: { ...p.composition, NaHCO3: v }, presetName: "custom" }))}
              />
            </ParamGroup>

            {/* Calcination & Dissolution */}
            <ParamGroup title={lang === "fr" ? "2. Calcination & Dissolution" : "2. Calcination & Dissolution"}>
              {params.pathway === "A" && (
                <>
                  <SliderRow
                    label="T calcination"
                    value={params.calcinerTemp_C}
                    min={150}
                    max={300}
                    step={5}
                    unit="°C"
                    onChange={(v) => setParams((p) => ({ ...p, calcinerTemp_C: v }))}
                  />
                  <SliderRow
                    label="Conv. NaHCO₃"
                    value={params.bicarbConversion}
                    min={0.5}
                    max={1.0}
                    step={0.01}
                    unit="frac"
                    onChange={(v) => setParams((p) => ({ ...p, bicarbConversion: v }))}
                  />
                </>
              )}
              <SliderRow
                label="T dissolution"
                value={params.dissolverTemp_C}
                min={45}
                max={100}
                step={1}
                unit="°C"
                onChange={(v) => setParams((p) => ({ ...p, dissolverTemp_C: v }))}
              />
            </ParamGroup>

            {/* Evaporation */}
            <ParamGroup title={lang === "fr" ? "3. Évaporation" : "3. Evaporation"}>
              <div className="mb-2 flex gap-1.5">
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setParams((p) => ({ ...p, numEffects: n, evapMode: "multi_effect" }))}
                    className={`flex-1 rounded-lg py-1 font-bold ${params.evapMode === "multi_effect" && params.numEffects === n ? "bg-[var(--accent)] text-white" : "bg-[var(--surface-card)]"}`}
                  >
                    {n}E
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setParams((p) => ({ ...p, evapMode: "mvr" }))}
                  className={`flex-1 rounded-lg py-1 font-bold ${params.evapMode === "mvr" ? "bg-[var(--accent)] text-white" : "bg-[var(--surface-card)]"}`}
                >
                  MVR
                </button>
              </div>
              <SliderRow
                label={lang === "fr" ? "Taux d'évaporation" : "Evaporation ratio"}
                value={params.evapFraction}
                min={0.1}
                max={0.85}
                step={0.01}
                unit="frac"
                onChange={(v) => setParams((p) => ({ ...p, evapFraction: v }))}
              />
              <SliderRow
                label="U global"
                value={params.overallU_W_m2K}
                min={500}
                max={3200}
                step={50}
                unit="W/m²K"
                onChange={(v) => setParams((p) => ({ ...p, overallU_W_m2K: v }))}
              />
            </ParamGroup>

            {/* Crystallizer */}
            <ParamGroup title={lang === "fr" ? "4. Cristallisation" : "4. Crystallization"}>
              <SliderRow
                label="T cristalliseur"
                value={params.crystTemp_C}
                min={25}
                max={120}
                step={1}
                unit="°C"
                onChange={(v) => setParams((p) => ({ ...p, crystTemp_C: v }))}
              />
              <SliderRow
                label="Pression"
                value={params.crystPressure_bar}
                min={0.2}
                max={1.5}
                step={0.05}
                unit="bar"
                onChange={(v) => setParams((p) => ({ ...p, crystPressure_bar: v }))}
              />
              <SliderRow
                label={lang === "fr" ? "Temps de séjour τ" : "Residence time τ"}
                value={params.residenceTime_h}
                min={0.4}
                max={5.0}
                step={0.1}
                unit="h"
                onChange={(v) => setParams((p) => ({ ...p, residenceTime_h: v }))}
              />
              <SliderRow
                label={lang === "fr" ? "Taux de purge" : "Purge ratio"}
                value={params.purgeRatio}
                min={0.0}
                max={0.45}
                step={0.01}
                unit="frac"
                onChange={(v) => setParams((p) => ({ ...p, purgeRatio: v }))}
              />
              <select
                value={params.saltSelection}
                onChange={(e) => setParams((p) => ({ ...p, saltSelection: e.target.value as SimulationParams["saltSelection"] }))}
                className="w-full rounded-lg border border-[var(--border-warm)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="monohydrate">Na₂CO₃·H₂O (SALT2)</option>
                <option value="anhydrous">Na₂CO₃ anhydre (SALT1)</option>
                <option value="decahydrate">Na₂CO₃·10H₂O</option>
                <option value="auto">Auto (phase stable)</option>
              </select>
            </ParamGroup>

            {/* Filter & Dryer */}
            <ParamGroup title={lang === "fr" ? "5. Filtration & Séchage" : "5. Separation & Drying"}>
              <SliderRow
                label="SOLID-SPLIT"
                value={params.solidSplit}
                min={0.7}
                max={0.999}
                step={0.005}
                unit="frac"
                onChange={(v) => setParams((p) => ({ ...p, solidSplit: v }))}
              />
              <SliderRow
                label="FLUID-SPLIT"
                value={params.fluidSplit}
                min={0.75}
                max={0.99}
                step={0.005}
                unit="frac"
                onChange={(v) => setParams((p) => ({ ...p, fluidSplit: v }))}
              />
              <SliderRow
                label="T sécheur"
                value={params.dryerTemp_C}
                min={110}
                max={200}
                step={2}
                unit="°C"
                onChange={(v) => setParams((p) => ({ ...p, dryerTemp_C: v }))}
              />
            </ParamGroup>
          </div>
        </aside>

        {/* Right Zone: 3D Plant + Live Controls + KPIs + Alerts + Streams */}
        <div className="min-w-0 space-y-5 xl:col-span-8">
          <div className="panel-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-warm)] bg-[var(--surface)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="btn-trona flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {running ? t.common.pause : t.common.run}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStepIdx((i) => (i + 1) % 11)}
                  className="flex items-center gap-1 rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-2.5 py-1.5 text-xs font-bold"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {t.common.step}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStepIdx(0)}
                  className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] p-1.5"
                  aria-label="Reset playback"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold text-[var(--muted)]">×{speed.toFixed(1)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={4}
                  step={0.5}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="trona-slider w-20"
                />
                {isSimulating && (
                  <span className="rounded-full bg-[var(--accent)]/20 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                    Sync…
                  </span>
                )}
              </div>
            </div>

            <Plant3D
              simResult={simResult}
              activeStepIndex={activeStepIdx}
              running={running}
              speed={speed}
            />

            {/* Step progress bar */}
            <div className="px-4 py-2.5">
              <div className="mb-1 flex justify-between text-[10px] font-bold text-[var(--muted)]">
                <span>{lang === "fr" ? "Progression du procédé" : "Process progress"}</span>
                <span>{simResult.units[activeStepIdx]?.tag ?? "ST-001"} ({activeStepIdx + 1}/11)</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${((activeStepIdx + 1) / 11) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Alerts */}
          {simResult.alerts.length > 0 && (
            <div className="space-y-2">
              {simResult.alerts.map((a) => (
                <div
                  key={a.code}
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-2.5 text-xs ${
                    a.severity === "err"
                      ? "border-[#B8442F]/50 bg-[#B8442F]/12 text-[#B8442F]"
                      : a.severity === "warn"
                      ? "border-[#D99A2B]/50 bg-[#D99A2B]/12 text-[var(--brown-900)]"
                      : "border-[#7FB4DE]/50 bg-[#7FB4DE]/12 text-[var(--text)]"
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong className="font-bold">{lang === "fr" ? a.titleFr : a.titleEn}</strong>
                    <p className="mt-0.5 opacity-90">{lang === "fr" ? a.detailFr : a.detailEn}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiMini label={lang === "fr" ? "Na₂CO₃ produit" : "Na₂CO₃ output"} value={`${formatNum(simResult.kpis.productAnhydrous_kg_h, 1, lang)} kg/h`} />
            <KpiMini label={lang === "fr" ? "Rendement global" : "Overall yield"} value={`${formatNum(simResult.kpis.overallYield_pct, 1, lang)} %`} accent="ok" />
            <KpiMini label={lang === "fr" ? "Pureté" : "Purity"} value={`${formatNum(simResult.kpis.purity_pct, 2, lang)} %`} accent="ok" />
            <KpiMini label={lang === "fr" ? "Énergie spéc." : "Spec. energy"} value={`${formatNum(simResult.kpis.specificEnergy_kWh_t, 0, lang)} kWh/t`} />
            <KpiMini label={lang === "fr" ? "Eau évaporée" : "Water evap."} value={`${formatNum(simResult.kpis.waterEvaporated_kg_h, 0, lang)} kg/h`} />
            <KpiMini label={lang === "fr" ? "Densité magma" : "Magma density"} value={`${formatNum(simResult.kpis.magmaDensity_kg_m3, 0, lang)} kg/m³`} />
            <KpiMini label="Taille L₅₀ (MSMPR)" value={`${formatNum(simResult.kpis.medianSize_L50_um, 0, lang)} µm`} />
            <KpiMini label={lang === "fr" ? "Fermeture bilan" : "Mass closure"} value={`${formatNum(simResult.massBalance.closureError_pct, 5, lang)} %`} accent={simResult.massBalance.closureError_pct < 0.01 ? "ok" : "err"} />
          </div>

          {/* Stream table */}
          <div className="panel-card overflow-x-auto p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-xs font-extrabold uppercase text-[var(--brown-900)]">
                {lang === "fr" ? "Tableau des flux (numérotation Aspen 11, 12, 1–10)" : "Stream Summary Table (Aspen numbering 11, 12, 1–10)"}
              </h3>
              <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--ok)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Na err: {formatNum(simResult.massBalance.elementNaErr_pct, 4, lang)} %
              </span>
            </div>
            <table className="trona-table w-full min-w-[660px] text-left text-[11px]">
              <thead>
                <tr className="border-b-2 border-[var(--brown-600)]/30 uppercase text-[var(--brown-900)]">
                  <th className="py-1.5 pr-2">ID</th>
                  <th className="py-1.5 px-2">{lang === "fr" ? "Description" : "Label"}</th>
                  <th className="py-1.5 px-2 text-right">T (°C)</th>
                  <th className="py-1.5 px-2 text-right">P (bar)</th>
                  <th className="py-1.5 px-2 text-right">Total</th>
                  <th className="py-1.5 px-2 text-right">Na₂CO₃</th>
                  <th className="py-1.5 px-2 text-right">H₂O</th>
                  <th className="py-1.5 pl-2 text-right">Sol. (%)</th>
                </tr>
              </thead>
              <tbody>
                {streamKeys.map((k) => {
                  const s = simResult.streams[k];
                  return (
                    <tr key={k} className="border-b border-[var(--border-warm)]/50">
                      <td className="py-1.5 pr-2 font-mono font-bold text-[var(--accent)]">{s.id}</td>
                      <td className="py-1.5 px-2 font-medium">{lang === "fr" ? s.labelFr : s.labelEn}</td>
                      <td className="py-1.5 px-2 text-right tabular-nums">{formatNum(s.T_C, 1, lang)}</td>
                      <td className="py-1.5 px-2 text-right tabular-nums">{formatNum(s.P_bar, 2, lang)}</td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold tabular-nums">{formatNum(s.totalMass_kg_h, 1, lang)}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums">{formatNum(s.components_kg_h.Na2CO3, 1, lang)}</td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums">{formatNum(s.components_kg_h.H2O, 1, lang)}</td>
                      <td className="py-1.5 pl-2 text-right tabular-nums">{formatNum(s.solidFrac * 100, 1, lang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Save & Compare Scenarios (PostgreSQL) */}
          <div className="panel-card p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xs font-extrabold uppercase text-[var(--brown-900)]">
                {lang === "fr" ? "Scénarios sauvegardés (PostgreSQL)" : "Saved Scenarios (PostgreSQL)"}
              </h3>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder={lang === "fr" ? "Nom du scénario…" : "Scenario name…"}
                  className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  disabled={savingScenario}
                  onClick={handleSaveScenario}
                  className="btn-trona flex items-center gap-1.5 px-3 py-1.5 text-xs"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  {t.common.save}
                </button>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {scenarios.map((sc) => (
                <div key={sc.id} className="flex items-center justify-between rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-[var(--brown-900)]">
                      {sc.name}
                      {sc.isPreset && (
                        <span className="ml-1.5 rounded bg-[#7A3B10]/15 px-1.5 py-0.5 text-[9px] text-[var(--brown-700)]">
                          Preset
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[var(--muted)]">
                      Voie {sc.pathway} · Rdt {formatNum(sc.summaryJson?.overallYield_pct, 1, lang)} % · Pureté {formatNum(sc.summaryJson?.purity_pct, 1, lang)} %
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setParams(sc.paramsJson);
                        toast(lang === "fr" ? `Scénario « ${sc.name} » chargé` : `Loaded "${sc.name}"`, "info");
                      }}
                      className="rounded-lg border border-[var(--border-warm)] bg-[var(--surface-card)] px-2 py-1 text-[10px] font-bold hover:bg-[var(--surface-2)]"
                    >
                      {t.common.load}
                    </button>
                    {!sc.isPreset && (
                      <button
                        type="button"
                        onClick={() => handleDeleteScenario(sc.id)}
                        className="rounded-lg p-1 text-[var(--err)] hover:bg-[var(--err)]/15"
                        aria-label={t.common.delete}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ParamGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details open className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface)]/70 p-3">
      <summary className="cursor-pointer font-bold text-[var(--brown-900)]">{title}</summary>
      <div className="mt-2.5 space-y-2.5">{children}</div>
    </details>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-[var(--text)]">{label}</span>
        <div className="flex items-center gap-1">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
            }}
            className="w-16 rounded border border-[var(--border-warm)] bg-[var(--surface-card)] px-1.5 py-0.5 text-right font-mono text-[11px]"
          />
          <span className="text-[10px] text-[var(--muted)]">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="trona-slider"
      />
    </div>
  );
}

function KpiMini({ label, value, accent }: { label: string; value: string; accent?: "ok" | "err" }) {
  return (
    <div className="panel-card px-3.5 py-3">
      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">{label}</div>
      <div
        className={`font-display mt-0.5 text-base font-extrabold tabular-nums ${
          accent === "ok" ? "text-[var(--ok)]" : accent === "err" ? "text-[var(--err)]" : "text-[var(--brown-900)]"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
