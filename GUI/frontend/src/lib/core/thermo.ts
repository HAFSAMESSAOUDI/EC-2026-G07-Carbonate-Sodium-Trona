/**
 * Propriétés thermodynamiques et équilibres solide-liquide du système Na2CO3–H2O.
 *
 * Sources:
 * - Perry's Chemical Engineers' Handbook (solubilité Na2CO3 en g/100 g H2O)
 * - Corrélations empiriques annotées pour BPE, Cp, enthalpies et densité de saumure
 */

import {
  K_BOLTZMANN_J_K,
  TRANSITION_HEPTA_TO_MONO_C,
  TRANSITION_MONO_TO_ANHYDROUS_C,
  THERMO_REF,
} from "./constants";

export type SolidPhase = "decahydrate" | "heptahydrate" | "monohydrate" | "anhydrous";

/** Points expérimentaux de solubilité S(T) [g Na2CO3 anhydre / 100 g H2O] */
export const SOLUBILITY_POINTS: ReadonlyArray<{ T_C: number; S_g_100g: number; phase: SolidPhase }> = [
  { T_C: 0, S_g_100g: 7.0, phase: "decahydrate" },
  { T_C: 5, S_g_100g: 9.5, phase: "decahydrate" },
  { T_C: 10, S_g_100g: 12.5, phase: "decahydrate" },
  { T_C: 15, S_g_100g: 16.4, phase: "decahydrate" },
  { T_C: 20, S_g_100g: 21.5, phase: "decahydrate" },
  { T_C: 25, S_g_100g: 29.4, phase: "decahydrate" },
  { T_C: 30, S_g_100g: 39.7, phase: "decahydrate" },
  { T_C: 32, S_g_100g: 45.5, phase: "heptahydrate" },
  { T_C: 35.4, S_g_100g: 49.0, phase: "monohydrate" },
  { T_C: 40, S_g_100g: 48.5, phase: "monohydrate" },
  { T_C: 50, S_g_100g: 47.4, phase: "monohydrate" },
  { T_C: 60, S_g_100g: 46.4, phase: "monohydrate" },
  { T_C: 70, S_g_100g: 45.7, phase: "monohydrate" },
  { T_C: 80, S_g_100g: 45.1, phase: "monohydrate" },
  { T_C: 85, S_g_100g: 44.9, phase: "monohydrate" },
  { T_C: 90, S_g_100g: 44.8, phase: "monohydrate" },
  { T_C: 100, S_g_100g: 44.7, phase: "monohydrate" },
  { T_C: 109, S_g_100g: 44.5, phase: "anhydrous" },
  { T_C: 120, S_g_100g: 42.1, phase: "anhydrous" },
  { T_C: 140, S_g_100g: 38.5, phase: "anhydrous" },
];

/** Interpolation linéaire par morceaux de la solubilité Na2CO3 (g / 100 g H2O) */
export function solubilityNa2CO3_g_100g(T_C: number): number {
  // Domaine monohydrate : mêmes points que python/modele_trona.py
  const ref = [[35.4, 49.7], [40, 49.0], [50, 47.5], [60, 46.6], [70, 46.0], [80, 45.8], [90, 45.6], [100, 45.5], [109, 45.3], [120, 45.2]];
  const pts = [...SOLUBILITY_POINTS.filter((p) => p.T_C < 35.4), ...ref.map(([T_C, S_g_100g]) => ({ T_C, S_g_100g }))];
  if (T_C <= pts[0].T_C) return pts[0].S_g_100g;
  if (T_C >= pts[pts.length - 1].T_C) return pts[pts.length - 1].S_g_100g;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (T_C >= a.T_C && T_C <= b.T_C) {
      const f = (T_C - a.T_C) / (b.T_C - a.T_C);
      return a.S_g_100g + f * (b.S_g_100g - a.S_g_100g);
    }
  }
  return 45.0;
}

/** Détermine la phase solide thermodynamiquement stable à la température T_C */
export function stableSolidPhase(T_C: number): SolidPhase {
  if (T_C < 32.0) return "decahydrate";
  if (T_C < TRANSITION_HEPTA_TO_MONO_C) return "heptahydrate";
  if (T_C <= TRANSITION_MONO_TO_ANHYDROUS_C) return "monohydrate";
  return "anhydrous";
}

/** Fraction massique à saturation X_L = S / (100 + S) (source : cours) */
export function satMassFraction(T_C: number): number {
  const S = solubilityNa2CO3_g_100g(T_C);
  return S / (100 + S);
}

/** Largeur typique de zone métastable (g Na2CO3 / 100 g H2O) — corrélation indicative */
export function metastableLimit_g_100g(T_C: number, seeded = true): number {
  const base = solubilityNa2CO3_g_100g(T_C);
  // Zone métastable plus étroite en présence d'ensemencement
  const margin = seeded ? 3.5 : 7.5;
  return base + margin;
}

/** Solubilité indicative du NaHCO3 (g / 100 g H2O) */
export function solubilityNaHCO3_g_100g(T_C: number): number {
  const t = Math.max(0, Math.min(100, T_C));
  return 6.9 + 0.142 * t + 0.0005 * t * t;
}

/** Solubilité KCl (g / 100 g H2O) — diagramme de phases du cours */
export function solubilityKCl_g_100g(T_C: number): number {
  return 28.0 + 0.285 * Math.max(0, Math.min(100, T_C));
}

/** Solubilité MgSO4 (g anhydre / 100 g H2O) — diagramme du cours (epsomite/hexahydrate/kieserite) */
export function solubilityMgSO4_g_100g(T_C: number): number {
  const t = Math.max(0, Math.min(100, T_C));
  if (t <= 48.3) return 26.0 + 0.49 * t; // MgSO4·7H2O
  if (t <= 67.5) return 49.7 + 0.43 * (t - 48.3); // MgSO4·6H2O
  return 58.0 - 0.16 * (t - 67.5); // MgSO4·H2O (légèrement rétrograde)
}

/** Calculs de sursaturation (source : cours §2) */
export function calcSupersaturation(C: number, Cs: number, T_C: number) {
  const safeCs = Math.max(1e-6, Cs);
  const beta = C / safeCs;
  const sigma = (C - safeCs) / safeCs;
  const deltaC = C - safeCs;
  const T_K = T_C + 273.15;
  const deltaMu_J = beta > 0 ? K_BOLTZMANN_J_K * T_K * Math.log(beta) : 0;
  return { beta, sigma, deltaC, deltaMu_J };
}

/** Enthalpie libre de nucléation primaire homogène ΔG(r), r*, ΔG* (source : cours §3) */
export function calcNucleationCurve(
  sigma: number,
  T_C = 85,
  gamma_J_m2 = 0.045,
  v_m3 = 9.15e-29 // volume moléculaire Na2CO3·H2O approx.
) {
  const T_K = T_C + 273.15;
  const beta = Math.max(1.005, 1 + Math.max(0.005, sigma));
  const deltaMu = K_BOLTZMANN_J_K * T_K * Math.log(beta);
  const rStar_m = (2 * gamma_J_m2 * v_m3) / deltaMu;
  const rStar_nm = rStar_m * 1e9;
  const dGStar_J = (16 * Math.PI * Math.pow(gamma_J_m2, 3) * Math.pow(v_m3, 2)) / (3 * Math.pow(deltaMu, 2));
  const dGStar_kT = dGStar_J / (K_BOLTZMANN_J_K * T_K);

  const rMax_nm = Math.min(25, Math.max(2.5, rStar_nm * 2.4));
  const points: Array<{ r_nm: number; dG_kT: number; vol_kT: number; surf_kT: number }> = [];
  const N = 45;
  for (let i = 1; i <= N; i++) {
    const r_nm = (rMax_nm * i) / N;
    const r = r_nm * 1e-9;
    const vol = -((4 / 3) * Math.PI * Math.pow(r, 3) * deltaMu) / v_m3;
    const surf = 4 * Math.PI * Math.pow(r, 2) * gamma_J_m2;
    points.push({
      r_nm: Number(r_nm.toFixed(3)),
      dG_kT: Number(((vol + surf) / (K_BOLTZMANN_J_K * T_K)).toFixed(2)),
      vol_kT: Number((vol / (K_BOLTZMANN_J_K * T_K)).toFixed(2)),
      surf_kT: Number((surf / (K_BOLTZMANN_J_K * T_K)).toFixed(2)),
    });
  }
  return { rStar_nm, dGStar_kT, deltaMu_J: deltaMu, points };
}

/** Coefficient d'activité selon Debye-Hückel (source : cours §2) */
export function gammaDebyeHuckel(z: number, ionicStrength: number, alpha = 0.509): number {
  const log10Gamma = -alpha * z * z * Math.sqrt(Math.max(0, ionicStrength));
  return Math.pow(10, log10Gamma);
}

/** Pression de vapeur saturante de l'eau pure (bar) — Antoine */
export function vaporPressureWater_bar(T_C: number): number {
  const A = 5.11564;
  const B = 1687.537;
  const C = 230.17;
  return Math.pow(10, A - B / (T_C + C));
}

/** Température d'ébullition de l'eau pure (°C) à P_bar — Antoine inversé */
export function boilingPointWater_C(P_bar: number): number {
  const P = Math.max(0.05, Math.min(20, P_bar));
  const A = 5.11564;
  const B = 1687.537;
  const C = 230.17;
  return B / (A - Math.log10(P)) - C;
}

/** Élévation du point d'ébullition BPE (K) d'une saumure Na2CO3 (corrélation empirique Dühring) */
export function boilingPointElevation_K(w_Na2CO3: number, w_salts = 0): number {
  const wTot = Math.max(0, Math.min(0.45, w_Na2CO3 + w_salts));
  // À w ≈ 0.30 (saturation), BPE ≈ 6.2–7.5 K pour Na2CO3 aq
  return 11.5 * wTot + 36.0 * wTot * wTot;
}

/** Chaleur latente de vaporisation de l'eau λ(T) en kJ/kg (corrélation Watson simplifiée) */
export function latentHeatWater_kJ_kg(T_C: number): number {
  const Tc = 373.95;
  const t = Math.max(0, Math.min(220, T_C));
  return 2257.0 * Math.pow((Tc - t) / (Tc - 100), 0.38);
}

/** Enthalpie de vapeur saturée H_V (kJ/kg, réf. liquide 0°C) */
export function enthalpyVapor_kJ_kg(T_C: number): number {
  return THERMO_REF.cp_water_kJ_kgK * T_C + latentHeatWater_kJ_kg(T_C);
}

/** Capacité thermique massique d'une saumure Na2CO3 (kJ/(kg·K)) — corrélation linéaire */
export function cpBrine_kJ_kgK(w_solute: number, T_C = 60): number {
  const w = Math.max(0, Math.min(0.5, w_solute));
  const cpBase = 4.184 - 2.65 * w;
  return Math.max(2.1, cpBase + 0.0005 * (T_C - 25));
}

/** Masse volumique d'une liqueur Na2CO3 (kg/m3) — corrélation empirique */
export function densityBrine_kg_m3(w_solute: number, T_C = 60): number {
  const w = Math.max(0, Math.min(0.42, w_solute));
  const rho25 = 997.0 + 1080.0 * w;
  return Math.max(940, rho25 - 0.48 * (T_C - 25));
}

/** Densité apparente d'une suspension (magma, kg/m3) = m_solid / V_suspension */
export function magmaDensity_kg_m3(
  massSolid_kg_h: number,
  massLiquid_kg_h: number,
  w_liquid: number,
  T_C: number,
  rhoSolid: number = THERMO_REF.rho_crystal_mono_kg_m3
): number {
  const rhoL = densityBrine_kg_m3(w_liquid, T_C);
  const vSolid = massSolid_kg_h / rhoSolid;
  const vLiq = massLiquid_kg_h / rhoL;
  const vTot = vSolid + vLiq;
  return vTot > 1e-9 ? massSolid_kg_h / vTot : 0;
}
