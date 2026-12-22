import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type Lang = "fr" | "en";

/** Format a number with locale-specific decimal separator (comma in FR, dot in EN). */
export function formatNum(value: number | null | undefined, digits = 2, lang: Lang = "fr"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Safe filename containing only letters, digits, spaces, dots, underscores, hyphens */
export function safeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9 ._-]/g, "_").replace(/\s+/g, " ").trim();
}
