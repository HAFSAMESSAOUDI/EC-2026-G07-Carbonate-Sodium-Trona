"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BookOpen, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { FormulaBox } from "@/components/FormulaBox";
import { CrystallizerBalanceSchematic, MultiEffectEvapDiagram, SankeyDiagram } from "@/components/Diagrams";
import {
  calcNucleationCurve,
  calcSupersaturation,
  gammaDebyeHuckel,
  metastableLimit_g_100g,
  solubilityKCl_g_100g,
  solubilityMgSO4_g_100g,
  solubilityNa2CO3_g_100g,
  stableSolidPhase,
  X_C_MONOHYDRATE,
} from "@/lib/core";
import { formatNum } from "@/lib/utils";



const SECTIONS = [
  { id: "s1", fr: "1. Introduction", en: "1. Introduction" },
  { id: "s2", fr: "2. Concentration & sursaturation", en: "2. Concentration & supersaturation" },
  { id: "s3", fr: "3. Nucléation", en: "3. Nucleation" },
  { id: "s4", fr: "4. Croissance & cas C–T", en: "4. Growth & C–T cases" },
  { id: "s5", fr: "5. Bilans matière & énergie", en: "5. Mass & energy balances" },
  { id: "s6", fr: "6. Évaporation industrielle", en: "6. Industrial evaporation" },
  { id: "s7", fr: "7. MSMPR & PSD", en: "7. MSMPR & PSD" },
  { id: "s8", fr: "8. Chimie du trona", en: "8. Trona chemistry" },
];

export default function TheoryPage() {
  const { lang, simResult, toast } = useApp();
  const [opTemp, setOpTemp] = useState(85);
  const [opConc, setOpConc] = useState(49.0);
  const [nuclSigma, setNuclSigma] = useState(0.18);
  const [evapEffects, setEvapEffects] = useState<1 | 2 | 3>(2);
  const [caseMode, setCaseMode] = useState<"evap" | "cool_slow" | "cool_fast" | "salting">("evap");


  const solCurve = useMemo(() => {
    const pts = [];
    for (let T = 0; T <= 125; T += 2.5) {
      pts.push({
        T,
        S: Number(solubilityNa2CO3_g_100g(T).toFixed(2)),
        meta: Number(metastableLimit_g_100g(T, true).toFixed(2)),
        kcl: Number(solubilityKCl_g_100g(Math.min(100, T)).toFixed(1)),
        mgso4: Number(solubilityMgSO4_g_100g(Math.min(100, T)).toFixed(1)),
      });
    }
    return pts;
  }, []);

  const currentS = solubilityNa2CO3_g_100g(opTemp);
  const superCalc = calcSupersaturation(opConc, currentS, opTemp);
  const phase = stableSolidPhase(opTemp);

  const nucl = useMemo(() => calcNucleationCurve(nuclSigma, 85), [nuclSigma]);

  // Trajectories for crystallization cases
  const casePath = useMemo(() => {
    if (caseMode === "evap") return [
      { T: 85, C: 38, step: "Départ" },
      { T: 85, C: 45, step: "Saturation" },
      { T: 85, C: 48.2, step: "Métastable" },
      { T: 85, C: 46.5, step: "Croissance" },
    ];
    if (caseMode === "cool_slow") return [
      { T: 50, C: 42, step: "Départ" },
      { T: 31, C: 42, step: "Saturation" },
      { T: 27, C: 42, step: "Métastable" },
      { T: 22, C: 30, step: "Cristallisation" },
    ];
    if (caseMode === "cool_fast") return [
      { T: 50, C: 42, step: "Départ" },
      { T: 15, C: 42, step: "Choc froid" },
      { T: 12, C: 26, step: "Nucléation massive" },
    ];
    return [
      { T: 65, C: 41, step: "Départ" },
      { T: 65, C: 46, step: "Relargage (NaCl)" },
      { T: 65, C: 39, step: "Précipitation" },
    ];
  }, [caseMode]);

  
  return (
    <div className="grid gap-6 pb-10 lg:grid-cols-12">
      {/* Sticky TOC */}
      <aside className="lg:col-span-3">
        <div className="panel-card sticky top-20 p-4">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen className="h-4.5 w-4.5 text-[var(--accent)]" />
            <h2 className="font-display text-xs font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Sommaire du cours" : "Course Outline"}
            </h2>
          </div>
          <nav className="space-y-1 text-xs">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="block rounded-lg px-2.5 py-1.5 font-semibold text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--brown-900)]"
              >
                {lang === "fr" ? s.fr : s.en}
              </a>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 space-y-6 lg:col-span-9">
        {/* Section 1 */}
        <section id="s1" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "1. Introduction & diagramme de solubilité Na₂CO₃–H₂O" : "1. Introduction & Na₂CO₃–H₂O Solubility Curve"}
          </h2>
          <p className="mt-2 border-l-4 border-[var(--accent)] pl-3 text-sm leading-relaxed text-[var(--text)]">
            {lang === "fr"
              ? "La cristallisation est une opération unitaire de séparation solide-liquide formant un réseau cristallin pur à partir d'une solution sursaturée. Message clé du sujet : dans le domaine du monohydrate (35,4–109 °C), la solubilité de Na₂CO₃ est presque plate et légèrement rétrograde (49,7 → 45,3 g/100 g H₂O). Le refroidissement seul est donc inefficace : il faut évaporer le solvant pour créer la sursaturation."
              : "Crystallization is a solid-liquid separation creating a pure crystalline lattice from a supersaturated solution. Core insight: inside the monohydrate stability window (35.4–109°C), Na₂CO₃ solubility is nearly flat and slightly retrograde (49.7 → 45.3 g/100 g H₂O). Cooling alone fails — solvent evaporation is required to drive supersaturation."}
          </p>

          {/* Interactive Solubility Curve with movable point */}
          <div className="mt-5 rounded-2xl border border-[var(--border-warm)] bg-[var(--surface)]/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-[var(--brown-900)]">
                {lang === "fr" ? "Courbe interactive Na₂CO₃–H₂O (déplacez le point opératoire)" : "Interactive Na₂CO₃–H₂O Curve (move operating point)"}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-[var(--surface-card)] px-2.5 py-1 text-[var(--brown-700)]">
                  Phase : {phase}
                </span>
                <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-1 text-[var(--accent)]">
                  β = {formatNum(superCalc.beta, 3, lang)}
                </span>
                <span
                  className="rounded-full px-2.5 py-1 text-white"
                  style={{ backgroundColor: superCalc.sigma > 0.14 ? "#B8442F" : superCalc.sigma > 0 ? "#3F8F5B" : "#7C6552" }}
                >
                  σ = {formatNum(superCalc.sigma * 100, 1, lang)} %
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={solCurve} margin={{ top: 10, right: 18, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                  <XAxis dataKey="T" type="number" domain={[0, 125]} unit="°C" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 62]} unit=" g" tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val, name) => [`${val} g/100g`, name === "S" ? "Solubilité C_s" : "Limite métastable"]}
                    contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 12 }}
                  />
                  <ReferenceLine x={35.4} stroke="#7FB4DE" strokeDasharray="4 4" label={{ value: "35.4°C", fontSize: 10, position: "insideTopLeft" }} />
                  <ReferenceLine x={109} stroke="#B8442F" strokeDasharray="4 4" label={{ value: "109°C", fontSize: 10, position: "insideTopRight" }} />
                  <Area type="monotone" dataKey="meta" fill="#D9923F" fillOpacity={0.14} stroke="#D9923F" strokeDasharray="5 3" strokeWidth={1.8} />
                  <Line type="monotone" dataKey="S" stroke="#7A3B10" strokeWidth={2.8} dot={false} />
                  <ReferenceDot x={opTemp} y={opConc} r={7} fill={superCalc.sigma > 0 ? "#3F8F5B" : "#7FB4DE"} stroke="#FFFAF3" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold">
                <div className="mb-1 flex justify-between">
                  <span>{lang === "fr" ? "Température T" : "Temperature T"}</span>
                  <strong className="font-mono text-[var(--accent)]">{opTemp} °C</strong>
                </div>
                <input type="range" min={5} max={120} step={1} value={opTemp} onChange={(e) => setOpTemp(Number(e.target.value))} className="trona-slider" />
              </label>
              <label className="text-xs font-semibold">
                <div className="mb-1 flex justify-between">
                  <span>{lang === "fr" ? "Concentration C (g/100 g H₂O)" : "Concentration C (g/100 g H₂O)"}</span>
                  <strong className="font-mono text-[var(--accent)]">{formatNum(opConc, 1, lang)} g</strong>
                </div>
                <input type="range" min={10} max={58} step={0.5} value={opConc} onChange={(e) => setOpConc(Number(e.target.value))} className="trona-slider" />
              </label>
            </div>
          </div>
        </section>

        {/* Section 2 */}
        <section id="s2" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "2. Concentrations, activités & sursaturation" : "2. Concentrations, Activities & Supersaturation"}
          </h2>

          <FormulaBox
            number="2.1"
            title={lang === "fr" ? "Titre massique, molarité, molalité" : "Mass fraction, molarity, molality"}
            latex="w = \frac{M_s}{M_s + M_{solv} + M_{imp}}, \quad C = \frac{N_s}{V}, \quad m = \frac{N_s}{M_{solv}}"
            source="Cours §2"
            legend={[
              { sym: "M_s", desc: "masse soluté", unit: "kg" },
              { sym: "V", desc: "volume solution", unit: "L" },
              { sym: "N_s", desc: "quantité matière", unit: "mol" },
            ]}
            exampleCalc={() =>
              lang === "fr"
                ? "Exemple NaCl 1 M (ρ = 1,042 g/cm³) : m_s = 58,44 g, m_sol = 1042 g, m_eau = 983,56 g → molalité m = 1,017 mol/kg, w = 5,61 %."
                : "NaCl 1 M example (ρ = 1.042 g/cm³): m_s = 58.44 g, m_sol = 1042 g, m_water = 983.56 g → molality m = 1.017 mol/kg, w = 5.61 wt%."
            }
          />

          <FormulaBox
            number="2.2"
            title={lang === "fr" ? "Activité & loi limite de Debye-Hückel" : "Activity & Debye-Hückel Limiting Law"}
            latex="a_i = f_i C_i, \quad \lg f_i = -\alpha z_i^2 \sqrt{I}, \quad I = \frac{1}{2}\sum C_i z_i^2, \quad K_s = \prod a_i^{\nu_i}"
            source="Cours §2"
            exampleCalc={() => {
              const I = 0.3;
              const fNa = gammaDebyeHuckel(1, I);
              const fCO3 = gammaDebyeHuckel(2, I);
              return `I = 0.30 mol/L → f(Na⁺) = ${fNa.toFixed(3)}, f(CO₃²⁻) = ${fCO3.toFixed(3)} (α = 0.509 à 25 °C).`;
            }}
          />

          <FormulaBox
            number="2.3"
            title={lang === "fr" ? "Forces motrices de sursaturation" : "Supersaturation Driving Forces"}
            latex="\Delta \mu = kT \ln\!\left(\frac{C}{C_s}\right), \quad \beta = \frac{C}{C_s}, \quad \sigma = \frac{C - C_s}{C_s}, \quad \ln\beta \approx \sigma \;(\sigma < 15\%)"
            source="Cours §2"
            exampleCalc={() =>
              `Pour β = ${superCalc.beta.toFixed(3)} : ln(β) = ${Math.log(Math.max(1e-5, superCalc.beta)).toFixed(4)} vs σ = ${superCalc.sigma.toFixed(4)}.`
            }
          />
        </section>

        {/* Section 3 */}
        <section id="s3" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "3. Thermodynamique & cinétique de nucléation" : "3. Nucleation Thermodynamics & Kinetics"}
          </h2>

          <FormulaBox
            number="3.1"
            title={lang === "fr" ? "Énergie libre critique & vitesse de nucléation" : "Critical Free Energy & Nucleation Rate"}
            latex="\Delta G(r) = -\frac{4}{3}\pi r^3 \frac{\Delta \mu}{v} + 4\pi r^2 \gamma, \quad r^* = \frac{2\gamma v}{\Delta \mu}, \quad \Delta G^* = \frac{16\pi \gamma^3 v^2}{3\Delta\mu^2}"
            source="Cours §3"
            exampleCalc={() =>
              `σ = ${nuclSigma.toFixed(2)} → r* = ${nucl.rStar_nm.toFixed(2)} nm, barrière ΔG* = ${nucl.dGStar_kT.toFixed(1)} kT.`
            }
          />

          <div className="mt-4 rounded-2xl border border-[var(--border-warm)] bg-[var(--surface)]/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--brown-900)]">
                ΔG(r) / kT — r* = {formatNum(nucl.rStar_nm, 2, lang)} nm · ΔG* = {formatNum(nucl.dGStar_kT, 1, lang)} kT
              </span>
              <label className="flex items-center gap-2 text-xs font-semibold">
                σ = {formatNum(nuclSigma, 2, lang)}
                <input type="range" min={0.05} max={0.65} step={0.01} value={nuclSigma} onChange={(e) => setNuclSigma(Number(e.target.value))} className="trona-slider w-32" />
              </label>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={nucl.points}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                  <XAxis dataKey="r_nm" unit=" nm" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: "var(--surface-card)", borderColor: "var(--border-warm)", borderRadius: 10, fontSize: 11 }} />
                  <ReferenceLine y={0} stroke="var(--muted)" />
                  <Line type="monotone" dataKey="dG_kT" name="ΔG(r)" stroke="#7A3B10" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="surf_kT" name="Surface (+)" stroke="#C8742B" strokeDasharray="4 3" dot={false} />
                  <Line type="monotone" dataKey="vol_kT" name="Volume (−)" stroke="#7FB4DE" strokeDasharray="4 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <FormulaBox
            number="3.2"
            title={lang === "fr" ? "Lois cinétiques empiriques (nucléation secondaire & croissance)" : "Empirical Kinetics (Secondary Nucleation & Growth)"}
            latex="B = k_b \,\sigma^b \, M_T^j, \qquad G = \frac{dL}{dt} = k_g \,\sigma^g"
            source="Cours §3–4"
          />
        </section>

        {/* Section 4 */}
        <section id="s4" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "4. Trajectoires C–T : cas de cristallisation du cours" : "4. C–T Trajectories: Crystallization Cases"}
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { id: "evap", fr: "Évaporation (Monohydrate)", en: "Evaporation (Monohydrate)" },
              { id: "cool_slow", fr: "Refroidissement lent", en: "Slow cooling" },
              { id: "cool_fast", fr: "Refroidissement rapide", en: "Fast cooling" },
              { id: "salting", fr: "Relargage (salting-out)", en: "Salting-out" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCaseMode(btn.id as typeof caseMode)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  caseMode === btn.id ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface)] text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
                }`}
              >
                {lang === "fr" ? btn.fr : btn.en}
              </button>
            ))}
          </div>
          <div className="mt-4 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={solCurve.filter((p) => p.T >= 10 && p.T <= 95)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-warm)" />
                <XAxis dataKey="T" type="number" domain={[10, 95]} unit="°C" tick={{ fontSize: 10 }} />
                <YAxis domain={[15, 55]} unit=" g" tick={{ fontSize: 10 }} />
                <Line type="monotone" dataKey="S" name="C_s" stroke="#7A3B10" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="meta" name="Zone métastable" stroke="#D9923F" strokeDasharray="4 4" dot={false} />
                {casePath.map((pt, i) => (
                  <ReferenceDot key={i} x={pt.T} y={pt.C} r={6} fill="#3F8F5B" stroke="#FFFAF3" strokeWidth={2} label={{ value: `${i + 1}`, fontSize: 9, fill: "#FFFAF3" }} />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Section 5 */}
        <section id="s5" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "5. Bilans matière & énergie d'un cristalliseur" : "5. Crystallizer Mass & Energy Balances"}
          </h2>
          <FormulaBox
            number="5.1"
            title={lang === "fr" ? "Bilan global & rendement (hydrate X_C)" : "Overall Balance & Yield (hydrate X_C)"}
            latex="A = V + L + C, \quad A X_A = L X_L + C X_C, \quad X_C(\mathrm{Na_2CO_3\!\cdot\!H_2O}) = \frac{106}{124} \approx 0{,}855, \quad R = \frac{C X_C}{A X_A}"
            source="Cours §6"
            exampleCalc={() =>
              `X_C exact (Na₂CO₃·H₂O) = ${X_C_MONOHYDRATE.toFixed(5)}  %.`
            }
          />
          <FormulaBox
            number="5.2"
            title={lang === "fr" ? "Bilan enthalpique" : "Enthalpy Balance"}
            latex="\Phi = V H_V + L h_L + C h_C - A h_A - C\,\Delta H_{cristal} = G (H_G - h_G)"
            source="Cours §6"
          />
        </section>

        {/* Section 6 */}
        <section id="s6" className="panel-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "6. Évaporation industrielle multi-effet" : "6. Multi-Effect Industrial Evaporation"}
            </h2>
            <div className="flex gap-1.5">
              {([1, 2, 3] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEvapEffects(n)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${evapEffects === n ? "bg-[#7A3B10] text-[#FFFAF3]" : "bg-[var(--surface)] text-[var(--brown-700)]"}`}
                >
                  {n} {lang === "fr" ? (n > 1 ? "effets" : "effet") : n > 1 ? "effects" : "effect"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-[var(--border-warm)] bg-[var(--surface-card)] p-4">
            <MultiEffectEvapDiagram effects={evapEffects} lang={lang} />
          </div>
        </section>

        {/* Section 7 */}
        <section id="s7" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "7. Bilan de population MSMPR (CSD)" : "7. MSMPR Population Balance (CSD)"}
          </h2>
          <FormulaBox
            number="7.1"
            title="MSMPR"
            latex="n(L) = n_0 \exp\!\left(-\frac{L}{G\tau}\right), \quad n_0 = \frac{B}{G}, \quad L_D = 3G\tau, \quad L_{50} \approx 3{,}67 G\tau"
            source="Cours §8"
          />
        </section>

        {/* Section 8 */}
        <section id="s8" className="panel-card p-6">
          <h2 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {lang === "fr" ? "8. Chimie du trona & procédé" : "8. Trona Chemistry & Process"}
          </h2>
          <FormulaBox
            number="8.1"
            title={lang === "fr" ? "Calcination équilibrée du trona (corrigée)" : "Balanced Trona Calcination (corrected)"}
            latex="2\,(\mathrm{Na_2CO_3 \cdot NaHCO_3 \cdot 2H_2O}) \xrightarrow{150\text{--}300\,^\circ C} 3\,\mathrm{Na_2CO_3} + \mathrm{CO_2}\uparrow + 5\,\mathrm{H_2O}\uparrow"
            source="Corrigé vs PDF Process III"
          />
        </section>
      </div>
    </div>
  );
}
