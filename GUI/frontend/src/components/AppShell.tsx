"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  BookOpen,
  Factory,
  SlidersHorizontal,
  TrendingUp,
  GitCompareArrows,
  FileBarChart2,
  Info,
  Sun,
  Moon,
  Sparkles,
  Compass,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { TronaBackground } from "./TronaBackground";
import { CrystallizationTransition } from "./CrystallizationTransition";
import { GuidedTour } from "./GuidedTour";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", key: "home" as const, icon: Home },
  { href: "/theory", key: "theory" as const, icon: BookOpen },
  { href: "/process", key: "process" as const, icon: Factory },
  { href: "/simulation", key: "simulation" as const, icon: SlidersHorizontal },
  { href: "/comparison", key: "comparison" as const, icon: GitCompareArrows },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    lang,
    setLang,
    t,
    theme,
    toggleTheme,
    reduceMotion,
    toggleReduceMotion,
    setTourOpen,
    toasts,
    dismissToast,
  } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeNav = NAV_ITEMS.find((n) => n.href === pathname) ?? NAV_ITEMS[0];

  return (
    <div className="relative flex min-h-screen w-full dot-pattern">
      {/* Persistent 3D Trona floating crystals background */}
      <TronaBackground />

      {/* Decorative concentric brown/orange corner rings matching the slide charte */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed right-0 top-0 z-0 h-56 w-56 opacity-25 dark:opacity-15"
        viewBox="0 0 220 220"
        fill="none"
      >
        <circle cx="215" cy="5" r="145" stroke="#7A3B10" strokeWidth="20" />
        <circle cx="215" cy="5" r="102" stroke="#C8742B" strokeWidth="14" />
        <circle cx="215" cy="5" r="64" stroke="#D9923F" strokeWidth="10" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 left-0 z-0 h-44 w-44 opacity-20 dark:opacity-10"
        viewBox="0 0 180 180"
        fill="none"
      >
        <circle cx="10" cy="175" r="120" stroke="#C8742B" strokeWidth="16" />
        <circle cx="10" cy="175" r="80" stroke="#7A3B10" strokeWidth="10" />
      </svg>

      {/* Route crystallization sweep transition */}
      <CrystallizationTransition />

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-[var(--border-warm)] bg-[var(--surface)]/95 backdrop-blur-md transition-all duration-300",
          collapsed ? "w-[74px]" : "w-[252px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-warm)] px-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5" onClick={() => setMobileOpen(false)}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7A3B10] shadow-md dark:bg-[#C9834A]">
              {/* Trona crystal custom geometric logo mark */}
              <svg viewBox="0 0 32 32" className="h-6 w-6 text-[#FFFAF3] dark:text-[#1B120C]" fill="currentColor">
                <polygon points="16,2 25,11 22,28 10,28 7,11" opacity="0.92" />
                <polygon points="16,2 21,12 16,28 11,12" fill="rgba(255,255,255,0.32)" />
                <polygon points="7,11 16,14 25,11 16,7" fill="rgba(255,255,255,0.2)" />
              </svg>
            </div>
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <div className="font-display truncate text-sm font-extrabold tracking-wide text-[var(--brown-900)]">
                  {t.appTitle}
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[var(--brown-700)] hover:bg-[var(--surface-2)] lg:hidden"
            aria-label={t.common.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? t.nav[key] : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200",
                  active
                    ? "bg-[#7A3B10] text-[#FFFAF3] shadow-md dark:bg-[#C9834A] dark:text-[#1B120C]"
                    : "text-[var(--text)] hover:bg-[var(--surface-2)] hover:text-[var(--brown-900)]"
                )}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {!collapsed && <span className="truncate">{t.nav[key]}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom mini card + collapse toggle */}
        <div className="border-t border-[var(--border-warm)] p-2.5">
          {!collapsed && (
            <div className="mb-2.5 rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] px-3 py-2 text-[11px] text-[var(--muted)]">
              <div className="font-bold text-[var(--brown-700)]">Na₂CO₃·H₂O</div>
              <div>T : 35,4 – 109 °C · P : 1 atm</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-warm)] bg-[var(--surface-card)] py-2 text-xs font-semibold text-[var(--brown-700)] hover:bg-[var(--surface-2)] lg:flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {!collapsed && <span>{lang === "fr" ? "Réduire" : "Collapse"}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content area */}
      <div
        className={cn(
          "relative z-10 flex min-w-0 flex-1 flex-col transition-all duration-300",
          collapsed ? "lg:pl-[74px]" : "lg:pl-[252px]"
        )}
      >
        {/* Top sticky header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[var(--border-warm)] bg-[var(--bg)]/88 px-4 backdrop-blur-md md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] p-2 text-[var(--brown-700)] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display truncate text-sm font-extrabold uppercase tracking-wide text-[var(--brown-900)] md:text-base">
                {t.nav[activeNav.key]}
              </h1>
              <p className="hidden truncate text-[11px] text-[var(--muted)] sm:block">
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* FR | EN Switcher */}
            <div className="flex items-center rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setLang("fr")}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 transition",
                  lang === "fr"
                    ? "bg-[#7A3B10] text-[#FFFAF3] dark:bg-[#C9834A] dark:text-[#1B120C]"
                    : "text-[var(--muted)] hover:text-[var(--brown-900)]"
                )}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 transition",
                  lang === "en"
                    ? "bg-[#7A3B10] text-[#FFFAF3] dark:bg-[#C9834A] dark:text-[#1B120C]"
                    : "text-[var(--muted)] hover:text-[var(--brown-900)]"
                )}
              >
                EN
              </button>
            </div>

            {/* Reduce Motion */}
            <button
              type="button"
              onClick={toggleReduceMotion}
              title={t.header.reduceMotion}
              aria-label={t.header.reduceMotion}
              className={cn(
                "flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] px-2.5 py-2 text-xs font-semibold transition",
                reduceMotion
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--surface)] text-[var(--brown-700)] hover:bg-[var(--surface-2)]"
              )}
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden xl:inline">{reduceMotion ? "FX OFF" : "FX ON"}</span>
            </button>

            {/* Guided Tour */}
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              title={t.header.guidedTour}
              aria-label={t.header.guidedTour}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] px-2.5 py-2 text-xs font-semibold text-[var(--brown-700)] transition hover:bg-[var(--surface-2)]"
            >
              <Compass className="h-4 w-4" />
              <span className="hidden md:inline">{t.header.guidedTour}</span>
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "light" ? t.header.themeDark : t.header.themeLight}
              aria-label={theme === "light" ? t.header.themeDark : t.header.themeLight}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--surface)] text-[var(--brown-700)] transition hover:bg-[var(--surface-2)]"
            >
              {theme === "light" ? <Moon className="h-4.5 w-4.5" /> : <Sun className="h-4.5 w-4.5" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main key={pathname} className="animate-crystallize-in mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-7">
          {children}
        </main>

        {/* Subtle footer */}
        <footer className="mt-auto border-t border-[var(--border-warm)] bg-[var(--surface)]/60 px-6 py-3 text-center text-[11px] text-[var(--muted)]">
          {lang === "fr"
            ? "Valorisation du Trona (Na₂CO₃·NaHCO₃·2H₂O → Na₂CO₃ dense) · Moteur numérique & validation Aspen Plus ELECNRTL"
            : "Trona Valorization (Na₂CO₃·NaHCO₃·2H₂O → Dense Na₂CO₃) · Numerical Engine & Aspen Plus ELECNRTL Validation"}
        </footer>
      </div>

      {/* Guided tour modal */}
      <GuidedTour />

      {/* Toast stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((m) => (
          <div
            key={m.id}
            onClick={() => dismissToast(m.id)}
            className={cn(
              "cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg backdrop-blur-md transition",
              m.tone === "ok" && "border-[#3F8F5B]/40 bg-[#3F8F5B] text-white",
              m.tone === "warn" && "border-[#D99A2B]/40 bg-[#D99A2B] text-[#1B120C]",
              m.tone === "err" && "border-[#B8442F]/40 bg-[#B8442F] text-white",
              m.tone === "info" && "border-[var(--brown-600)] bg-[#7A3B10] text-[#FFFAF3]"
            )}
          >
            {m.text}
          </div>
        ))}
      </div>
    </div>
  );
}
