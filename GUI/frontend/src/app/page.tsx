"use client";
import { useEffect, useState } from "react";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Factory,
  FlaskConical,
  GitCompareArrows,
  Layers,
  Mountain,
  PieChart as PieIcon,
  SlidersHorizontal,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useApp } from "@/components/AppProvider";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { MARKET_APPLICATIONS } from "@/lib/core";

const COMPOSITION_BADGES = [
  { label: "Na₂CO₃", pct: 42.2, color: "#7A3B10" },
  { label: "NaHCO₃", pct: 33.45, color: "#C8742B" },
  { label: "H₂O", pct: 14.85, color: "#7FB4DE" },
  { label: "NaCl", pct: 1.0, color: "#D9923F" },
  { label: "Na₂SO₄", pct: 0.5, color: "#8E4A1B" },
  { label: "SiO₂", pct: 8.0, color: "#7C6552" },
];

export default function HomePage() {
  const { lang, t } = useApp();
  const [ref, setRef] = useState({ yield_: 0, purity: 0, energy: 0 });
  useEffect(() => { fetch("/api/base").then((r) => r.json()).then(setRef).catch(() => {}); }, []);

  const modules = [
    {
      href: "/theory",
      icon: BookOpen,
      titleFr: "Théorie & Équations",
      titleEn: "Theory & Equations",
      descFr: "Solubilité Na₂CO₃–H₂O, sursaturation, nucléation, MSMPR.",
      descEn: "Na₂CO₃–H₂O solubility, supersaturation, nucleation, MSMPR.",
    },
    {
      href: "/process",
      icon: Factory,
      titleFr: "Procédé 3D étape par étape",
      titleEn: "Step-by-Step 3D Process",
      descFr: "PFD interactif, 11 scènes 3D Three.js, bilans unitaires et export CSV/PDF.",
      descEn: "Interactive PFD, 11 Three.js 3D scenes, unit balances, CSV/PDF export.",
    },
    {
      href: "/simulation",
      icon: SlidersHorizontal,
      titleFr: "Simulation interactive",
      titleEn: "Interactive Simulation",
      descFr: "Tous paramètres éditables, usine 3D animée, alertes & scénarios PostgreSQL.",
      descEn: "All parameters editable, animated 3D plant, alerts & PostgreSQL scenarios.",
    },
    {
      href: "/sensitivity",
      icon: TrendingUp,
      titleFr: "Étude de sensibilité",
      titleEn: "Sensitivity Analysis",
      descFr: "Balayages 1D, heatmap 2D, Tornado, Monte-Carlo et optimiseur sous contrainte.",
      descEn: "1D sweeps, 2D heatmap, Tornado, Monte-Carlo & constrained optimizer.",
    },
    {
      href: "/comparison",
      icon: GitCompareArrows,
      titleFr: "Aspen Plus / Modèle",
      titleEn: "Aspen Plus / Model",
      descFr: "Validation ELECNRTL, import CSV/XLSX, parité et explication warning UCR02.32.",
      descEn: "ELECNRTL validation, CSV/XLSX import, parity plot & UCR02.32 analysis.",
    },
    {
      href: "/results",
      icon: Layers,
      titleFr: "Économie & Exports",
      titleEn: "Economics & Exports",
      descFr: "Méthode de Lang (PHP), énergie 1/2/3 effets vs MVR, sécurité, ZIP & PDF A4.",
      descEn: "Lang method (PHP), 1/2/3-effect vs MVR energy, safety, ZIP & A4 PDF.",
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* HERO SECTION faithful to « LE TRONA : UN MINÉRAL NATUREL » */}
      <section className="panel-warm relative overflow-hidden p-6 md:p-10">
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--brown-600)]/40 bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-bold text-[var(--brown-700)]">
              <FlaskConical className="h-3.5 w-3.5 text-[var(--accent)]" />
              {t.home.badge}
            </div>

            <h2 className="font-display text-3xl font-extrabold uppercase leading-[1.08] tracking-tight text-[var(--brown-900)] md:text-5xl">
              {t.home.heroTitle}
            </h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="formula-pill font-mono text-sm md:text-base">
                Na₂CO₃·NaHCO₃·2H₂O
              </span>
              <span className="text-lg font-extrabold text-[var(--accent)]">→</span>
              <span className="formula-pill font-mono text-sm md:text-base">
                Na₂CO₃·H₂O
              </span>
              <span className="text-lg font-extrabold text-[var(--accent)]">→</span>
              <span className="formula-pill font-mono text-sm md:text-base">
                Na₂CO₃ (dense)
              </span>
            </div>

            <p className="max-w-2xl border-l-4 border-[var(--accent)] pl-4 text-sm leading-relaxed text-[var(--text)] md:text-base">
              {t.home.heroDesc}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/simulation" className="btn-trona inline-flex items-center gap-2 px-5 py-3 text-sm">
                {t.home.ctaSim}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/process"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[var(--brown-600)] bg-[var(--surface-card)] px-5 py-3 text-sm font-bold text-[var(--brown-900)] transition hover:bg-[var(--surface-2)]"
              >
                <Factory className="h-4 w-4 text-[var(--accent)]" />
                {t.home.ctaProcess}
              </Link>
              <Link
                href="/theory"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-[var(--brown-700)] underline-offset-4 hover:underline"
              >
                {t.home.ctaTheory}
              </Link>
            </div>
          </div>

          {/* Circular framed Trona specimen cutout matching the slide aesthetic */}
          <div className="flex justify-center lg:col-span-5">
            <div className="animate-trona-float relative flex h-[280px] w-[280px] items-center justify-center rounded-full border-[10px] border-[#7A3B10] bg-gradient-to-br from-[#FFFAF3] via-[#FBEBD6] to-[#E8CFAE] p-4 shadow-2xl dark:border-[#C9834A] md:h-[340px] md:w-[340px]">
              {/* Outer concentric ring */}
              <div className="pointer-events-none absolute -inset-4 rounded-full border-2 border-dashed border-[var(--accent)]/50" />
              <div className="relative h-full w-full overflow-hidden rounded-full bg-white flex items-center justify-center">
                <Image
                  src="/images/trona-mineral.png"
                  alt={lang === "fr" ? "Spécimen naturel de minéral trona" : "Natural trona mineral specimen"}
                  width={420}
                  height={420}
                  priority
                  className="h-[92%] w-[92%] object-contain mix-blend-multiply drop-shadow-md"
                />
              </div>
              <div className="absolute -bottom-3 rounded-full border-2 border-[var(--border-warm)] bg-[#4A2410] px-4 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FFFAF3] shadow-lg dark:bg-[#E0A15A] dark:text-[#1B120C]">
                Trona · Evap.
              </div>
            </div>
          </div>
        </div>

        {/* Bottom composition banner strip matching the slide charte */}
        <div className="relative z-10 mt-8 rounded-2xl border border-[var(--border-warm)] bg-[var(--surface-card)] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-[var(--brown-900)]">
              {t.home.compBanner}
            </span>
            <span className="text-[11px] text-[var(--muted)]">
              Process-Selection-trona-Ore.pdf (normalisé à 100 % au bilan)
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
            {COMPOSITION_BADGES.map((c) => (
              <div
                key={c.label}
                className="flex flex-col items-center rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-2.5 py-2.5 text-center transition hover:-translate-y-0.5 hover:shadow"
              >
                <span className="mb-1 h-2 w-10 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="font-mono text-xs font-extrabold text-[var(--brown-900)]">{c.label}</span>
                <span className="text-sm font-extrabold tabular-nums text-[var(--accent)]">
                  ≈ {c.pct.toString().replace(".", lang === "fr" ? "," : ".")} %
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4 Animated KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel-card flex items-center gap-4 p-5">
          <div className="icon-badge flex h-12 w-12 shrink-0 items-center justify-center">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t.home.kpiYield}
            </div>
            <div className="font-display text-2xl font-extrabold text-[var(--brown-900)]">
              <AnimatedCounter value={ref.yield_} digits={1} suffix=" %" />
            </div>
          </div>
        </div>

        <div className="panel-card flex items-center gap-4 p-5">
          <div className="icon-badge flex h-12 w-12 shrink-0 items-center justify-center">
            <FlaskConical className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t.home.kpiPurity}
            </div>
            <div className="font-display text-2xl font-extrabold text-[var(--ok)]">
              <AnimatedCounter value={ref.purity} digits={1} suffix=" %" />
            </div>
          </div>
        </div>

        <div className="panel-card flex items-center gap-4 p-5">
          <div className="icon-badge flex h-12 w-12 shrink-0 items-center justify-center">
            <Mountain className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t.home.kpiTemp}
            </div>
            <div className="font-display text-xl font-extrabold text-[var(--brown-900)]">
              35,4 – 109 °C
            </div>
          </div>
        </div>

        <div className="panel-card flex items-center gap-4 p-5">
          <div className="icon-badge flex h-12 w-12 shrink-0 items-center justify-center">
            <Zap className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t.home.kpiEnergy}
            </div>
            <div className="font-display text-2xl font-extrabold text-[var(--accent)]">
              <AnimatedCounter value={ref.energy} digits={2} suffix=" kWh/kg" />
            </div>
          </div>
        </div>
      </section>

      {/* Mineral context + photographic visuals + Market donut */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="panel-card flex flex-col justify-between overflow-hidden lg:col-span-7">
          <div className="relative h-56 w-full overflow-hidden md:h-64">
            <Image
              src="/images/trona-deposit.png"
              alt={t.home.depositCaption}
              fill
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#4A2410]/80 via-[#4A2410]/15 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 text-[#FFFAF3]">
              <div className="font-display text-lg font-extrabold uppercase">
                {t.home.mineralTitle}
              </div>
              <p className="text-xs text-[#FBEBD6]">{t.home.depositCaption}</p>
            </div>
          </div>
          <div className="grid gap-4 p-5 sm:grid-cols-12 sm:items-center">
            <div className="space-y-2 sm:col-span-8">
              <p className="border-l-2 border-[var(--accent)] pl-3 text-sm leading-relaxed text-[var(--text)]">
                {t.home.mineralDesc}
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold">
                <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-[var(--brown-700)]">
                  T : 40–300 °C
                </span>
                <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-[var(--brown-700)]">
                  P : 1 atm
                </span>
                <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-[var(--brown-700)]">
                  ρ : 0,99–1,04 g/cm³
                </span>
                <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-[var(--brown-700)]">
                  L₅₀ ≈ 250 µm
                </span>
              </div>
            </div>
            <div className="relative h-32 overflow-hidden rounded-xl border border-[var(--border-warm)] sm:col-span-4">
              <Image
                src="/images/soda-ash-crystals.png"
                alt={t.home.crystalsCaption}
                fill
                className="object-cover"
              />
            </div>
          </div>
        </div>

        {/* Market applications donut */}
        <div className="panel-card flex flex-col p-5 lg:col-span-5">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="icon-badge flex h-9 w-9 items-center justify-center">
              <PieIcon className="h-4.5 w-4.5" />
            </div>
            <h3 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
              {t.home.appsTitle}
            </h3>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={MARKET_APPLICATIONS.map((m) => ({
                    name: lang === "fr" ? m.labelFr : m.labelEn,
                    value: m.pct,
                    color: m.color,
                  }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {MARKET_APPLICATIONS.map((m) => (
                    <Cell key={m.key} fill={m.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [`${v}%`, "Part"]}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid var(--border-warm)",
                    background: "var(--surface-card)",
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {MARKET_APPLICATIONS.map((m) => (
              <div key={m.key} className="flex items-center justify-between rounded-lg bg-[var(--surface)] px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 font-medium">
                  <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                  {lang === "fr" ? m.labelFr : m.labelEn}
                </span>
                <strong className="tabular-nums text-[var(--brown-900)]">{m.pct} %</strong>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Module Directory */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="h-6 w-1.5 rounded-full bg-[var(--accent)]" />
          <h3 className="font-display text-lg font-extrabold uppercase text-[var(--brown-900)]">
            {t.home.exploreTitle}
          </h3>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map(({ href, icon: Icon, titleFr, titleEn, descFr, descEn }) => (
            <Link
              key={href}
              href={href}
              className="panel-card group flex flex-col justify-between p-5 transition hover:-translate-y-1 hover:border-[var(--accent)]"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="icon-badge flex h-10 w-10 items-center justify-center transition group-hover:scale-105">
                    <Icon className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-[var(--muted)] transition group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
                </div>
                <h4 className="font-display text-sm font-extrabold uppercase text-[var(--brown-900)]">
                  {lang === "fr" ? titleFr : titleEn}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                  {lang === "fr" ? descFr : descEn}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
