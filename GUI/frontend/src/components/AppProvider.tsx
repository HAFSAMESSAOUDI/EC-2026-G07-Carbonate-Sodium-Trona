"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import frDict from "@/lib/i18n/fr.json";
import enDict from "@/lib/i18n/en.json";
import {
  DEFAULT_PROCESS_III_PARAMS,
  DEFAULT_ASPEN_PARAMS,
  runFlowsheet,
  SimulationParams,
  SimulationResult,
} from "@/lib/core";
import type { Lang } from "@/lib/utils";

type Theme = "light" | "dark";
type Dict = typeof frDict;

interface ToastMsg {
  id: number;
  text: string;
  tone: "ok" | "warn" | "err" | "info";
}

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  theme: Theme;
  toggleTheme: () => void;
  reduceMotion: boolean;
  toggleReduceMotion: () => void;
  tourOpen: boolean;
  setTourOpen: (v: boolean) => void;
  params: SimulationParams;
  setParams: React.Dispatch<React.SetStateAction<SimulationParams>>;
  applyPreset: (preset: "process_iii" | "aspen") => void;
  simResult: SimulationResult;
  isSimulating: boolean;
  runServerSimulation: (opts?: { logRun?: boolean; scenarioName?: string; paramsOverride?: SimulationParams }) => Promise<SimulationResult | null>;
  toast: (text: string, tone?: ToastMsg["tone"]) => void;
  toasts: ToastMsg[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("fr");
  const [theme, setTheme] = useState<Theme>("light");
  const [reduceMotion, setReduceMotion] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PROCESS_III_PARAMS);
  const [simResult, setSimResult] = useState<SimulationResult>(() =>
    runFlowsheet(DEFAULT_PROCESS_III_PARAMS)
  );
  const [isSimulating, setIsSimulating] = useState(false);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate preferences from localStorage safely
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("trona_lang");
      if (savedLang === "fr" || savedLang === "en") setLangState(savedLang);
      const savedTheme = localStorage.getItem("trona_theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
      } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
        setTheme("dark");
      }
      const savedMotion = localStorage.getItem("trona_reduce_motion");
      if (savedMotion === "true") {
        setReduceMotion(true);
      } else if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setReduceMotion(true);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("reduce-motion", reduceMotion);
    root.setAttribute("lang", lang);
    try {
      localStorage.setItem("trona_theme", theme);
      localStorage.setItem("trona_lang", lang);
      localStorage.setItem("trona_reduce_motion", String(reduceMotion));
    } catch {
      // Ignore
    }
  }, [theme, reduceMotion, lang]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const toggleTheme = useCallback(() => setTheme((prev) => (prev === "light" ? "dark" : "light")), []);
  const toggleReduceMotion = useCallback(() => setReduceMotion((prev) => !prev), []);

  const toast = useCallback((text: string, tone: ToastMsg["tone"] = "ok") => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((m) => m.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((m) => m.id !== id));
  }, []);

  // Recompute fast local preview immediately when params change, then verify against server API
  const runServerSimulation = useCallback(
    async (opts?: { logRun?: boolean; scenarioName?: string; paramsOverride?: SimulationParams }) => {
      const target = opts?.paramsOverride ?? params;
      setIsSimulating(true);
      try {
        const res = await fetch("/api/simulate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            params: target,
            logRun: Boolean(opts?.logRun),
            scenarioName: opts?.scenarioName,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: "Validation error" }));
          toast(err.error ?? "Erreur de simulation", "err");
          return null;
        }
        const data = (await res.json()) as { result: SimulationResult };
        setSimResult(data.result);
        return data.result;
      } catch {
        // Fallback local result keeps app smooth offline
        const local = runFlowsheet(target);
        setSimResult(local);
        return local;
      } finally {
        setIsSimulating(false);
      }
    },
    [params, toast]
  );

  // Instant preview + debounced authoritative API calculation on param changes
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setSimResult(runFlowsheet(params));
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runServerSimulation({ paramsOverride: params });
    }, 360);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const applyPreset = useCallback(
    (preset: "process_iii" | "aspen") => {
      const p = preset === "aspen" ? DEFAULT_ASPEN_PARAMS : DEFAULT_PROCESS_III_PARAMS;
      setParams({ ...p, composition: { ...p.composition } });
      toast(
        lang === "fr"
          ? preset === "aspen"
            ? "Preset Aspen Plus (Voie B) chargé"
            : "Preset Process III (Voie A) chargé"
          : preset === "aspen"
          ? "Aspen Plus preset (Pathway B) loaded"
          : "Process III preset (Pathway A) loaded",
        "info"
      );
    },
    [lang, toast]
  );

  const t = useMemo(() => (lang === "fr" ? frDict : enDict), [lang]);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      theme,
      toggleTheme,
      reduceMotion,
      toggleReduceMotion,
      tourOpen,
      setTourOpen,
      params,
      setParams,
      applyPreset,
      simResult,
      isSimulating,
      runServerSimulation,
      toast,
      toasts,
      dismissToast,
    }),
    [
      lang,
      setLang,
      t,
      theme,
      toggleTheme,
      reduceMotion,
      toggleReduceMotion,
      tourOpen,
      params,
      applyPreset,
      simResult,
      isSimulating,
      runServerSimulation,
      toast,
      toasts,
      dismissToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
