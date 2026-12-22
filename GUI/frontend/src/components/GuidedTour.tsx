"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, Compass, X } from "lucide-react";
import { useApp } from "./AppProvider";

const STEPS = [
  {
    href: "/",
    titleFr: "1. Accueil & Minerai de Trona",
    titleEn: "1. Home & Trona Mineral",
    bodyFr: "Découvrez la composition du trona (Na₂CO₃·NaHCO₃·2H₂O), les marchés du soda ash dense et les indicateurs clés du procédé monohydrate.",
    bodyEn: "Explore trona composition (Na₂CO₃·NaHCO₃·2H₂O), soda ash markets, and key KPIs of the monohydrate process.",
  },
  {
    href: "/theory",
    titleFr: "2. Théorie & Diagrammes interactifs",
    titleEn: "2. Theory & Interactive Diagrams",
    bodyFr: "Consultez les équations KaTeX encadrées, la courbe de solubilité Na₂CO₃–H₂O (avec point déplaçable β/σ), la nucléation ΔG(r) et la MSMPR.",
    bodyEn: "Browse boxed KaTeX equations, the interactive Na₂CO₃–H₂O solubility curve (live β/σ), ΔG(r) nucleation, and MSMPR PSD.",
  },
  {
    href: "/process",
    titleFr: "3. Procédé étape par étape & 3D",
    titleEn: "3. Step-by-Step Process & 3D",
    bodyFr: "Cliquez sur n'importe quel équipement du PFD (ST-002 → ST-001) pour manipuler son animation 3D dédiée, modifier ses paramètres et exporter sa fiche CSV/PDF.",
    bodyEn: "Click any unit on the PFD (ST-002 → ST-001) to inspect its dedicated 3D animation, edit parameters, and export its CSV/PDF sheet.",
  },
  {
    href: "/simulation",
    titleFr: "4. Simulation complète & Usine 3D",
    titleEn: "4. Full Simulation & 3D Plant",
    bodyFr: "Basculez entre la Voie A (Process III) et la Voie B (Aspen B1–B5), observez les flux colorés en 3D et sauvegardez jusqu'à plusieurs scénarios en base PostgreSQL.",
    bodyEn: "Switch between Pathway A (Process III) and Pathway B (Aspen B1–B5), observe live color-coded 3D material flow, and save scenarios to PostgreSQL.",
  },
  {
    href: "/comparison",
    titleFr: "6. Validation Aspen Plus & Import CSV/XLSX",
    titleEn: "6. Aspen Plus Validation & CSV/XLSX Import",
    bodyFr: "Comparez le modèle interne avec Aspen Plus ELECNRTL (parité, MAPE/RMSE/R², warning UCR02.32 SALT2) ou importez votre propre export Stream Summary.",
    bodyEn: "Compare the engine against Aspen Plus ELECNRTL (parity plot, MAPE/RMSE/R², UCR02.32 SALT2 warning) or upload your own Stream Summary CSV/XLSX.",
  },
];

export function GuidedTour() {
  const { tourOpen, setTourOpen, lang } = useApp();
  const [step, setStep] = useState(0);
  const router = useRouter();

  if (!tourOpen) return null;
  const s = STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="panel-card w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-warm)] bg-[var(--surface)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[var(--accent)]" />
            <span className="font-display text-xs font-extrabold uppercase text-[var(--brown-900)]">
              {lang === "fr" ? "Visite guidée" : "Guided Tour"} ({step + 1}/{STEPS.length})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(false)}
            className="rounded-lg p-1 hover:bg-[var(--surface-2)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <h3 className="font-display text-base font-extrabold text-[var(--brown-900)]">
            {lang === "fr" ? s.titleFr : s.titleEn}
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text)]">
            {lang === "fr" ? s.bodyFr : s.bodyEn}
          </p>
          <div className="mt-4 flex gap-1.5">
            {STEPS.map((_, idx) => (
              <div
                key={idx}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{
                  background: idx <= step ? "var(--accent)" : "var(--surface-2)",
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-warm)] bg-[var(--surface)] px-5 py-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((i) => Math.max(0, i - 1))}
            className="flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-[var(--brown-700)] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            {lang === "fr" ? "Précédent" : "Back"}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                router.push(s.href);
                setTourOpen(false);
              }}
              className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3 py-1.5 text-xs font-bold text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
            >
              {lang === "fr" ? "Ouvrir" : "Open"}
            </button>
            <button
              type="button"
              onClick={() => {
                if (step < STEPS.length - 1) {
                  setStep((i) => i + 1);
                  router.push(STEPS[step + 1].href);
                } else {
                  setTourOpen(false);
                  setStep(0);
                }
              }}
              className="btn-trona flex items-center gap-1 px-4 py-1.5 text-xs"
            >
              {step < STEPS.length - 1
                ? lang === "fr"
                  ? "Suivant"
                  : "Next"
                : lang === "fr"
                ? "Terminer"
                : "Finish"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
