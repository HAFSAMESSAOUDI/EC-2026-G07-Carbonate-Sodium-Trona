/**
 * Modèle de bilan de population MSMPR (Mixed Suspension Mixed Product Removal)
 * pour la cristallisation du monohydrate Na2CO3·H2O.
 *
 * Equations (cours §8) :
 *   n(L) = n0 * exp(-L / (G * tau))
 *   n0   = B / G
 *   L_D  = 3 * G * tau   (taille dominante massique)
 *   L_50 ≈ 3.67 * G * tau (médiane massique)
 *   B    = kb * sigma^b * M_T^j
 *   G    = kg * sigma^g
 */

import { ASPEN_PSD_CLASSES_UM } from "./constants";

export interface MSMPRInput {
  sigma: number; // sursaturation relative (sans unité)
  magmaDensity_kg_m3: number; // M_T
  tau_h: number; // temps de séjour (h)
  kb_nucleation: number; // #/(m3·s)
  b_exp: number;
  j_exp: number;
  kg_growth_um_h: number; // µm/h
  g_exp: number;
  seedingEnabled: boolean;
}

export interface PSDClassResult {
  rangeLabel: string;
  min_um: number;
  max_um: number;
  mid_um: number;
  n_L: number; // densité de population relative (#/m4 normalisée)
  massFrac_pct: number; // fraction massique différentielle (%)
  cumMass_pct: number; // fraction massique cumulée (%)
}

export interface MSMPRResult {
  B_per_m3_s: number;
  G_um_h: number;
  G_m_s: number;
  n0_per_m4: number;
  G_tau_um: number;
  L_D_um: number; // taille dominante = 3 G τ
  L_50_um: number; // médiane massique ≈ 3.67 G τ
  L_mean_um: number; // moyenne en nombre = G τ
  cv_pct: number; // coefficient de variation théorique MSMPR ≈ 50%
  classes: PSDClassResult[];
  curve: Array<{ L_um: number; ln_nL: number; nL_norm: number; massDist: number; cumMass: number }>;
}

export function solveMSMPR(input: MSMPRInput): MSMPRResult {
  const sigmaEff = Math.max(0.005, Math.min(0.45, input.sigma));
  const MT = Math.max(1.0, input.magmaDensity_kg_m3);
  const tau_h = Math.max(0.1, input.tau_h);
  const tau_s = tau_h * 3600;

  // En présence d'ensemencement, la nucléation secondaire parasite est atténuée
  const seedFactor = input.seedingEnabled ? 0.65 : 1.35;

  const G_um_h = input.kg_growth_um_h * Math.pow(sigmaEff, input.g_exp) * (input.seedingEnabled ? 1.15 : 0.85);
  const G_m_s = (G_um_h * 1e-6) / 3600;
  const B_per_m3_s =
    seedFactor * input.kb_nucleation * Math.pow(sigmaEff, input.b_exp) * Math.pow(MT / 250.0, input.j_exp);

  const n0_per_m4 = G_m_s > 1e-18 ? B_per_m3_s / G_m_s : 0;
  const G_tau_um = Math.max(5.0, G_um_h * tau_h);

  const L_mean_um = G_tau_um;
  const L_D_um = 3 * G_tau_um;
  const L_50_um = 3.67 * G_tau_um;

  // Poids massique pour MSMPR proportionnel à L^3 * exp(-L / (G*tau))
  const rawWeights = ASPEN_PSD_CLASSES_UM.map((c) => {
    const x = c.mid / G_tau_um;
    const width = c.max - c.min;
    const massW = Math.pow(x, 3) * Math.exp(-x) * width;
    const nL = n0_per_m4 * Math.exp(-x);
    return { c, massW, nL };
  });

  const sumW = rawWeights.reduce((acc, w) => acc + w.massW, 0) || 1;
  let cum = 0;
  const classes: PSDClassResult[] = rawWeights.map((w) => {
    const frac = (w.massW / sumW) * 100;
    cum += frac;
    return {
      rangeLabel: `${w.c.min.toFixed(1)}–${w.c.max.toFixed(1)}`,
      min_um: w.c.min,
      max_um: w.c.max,
      mid_um: w.c.mid,
      n_L: Number(w.nL.toExponential(3)),
      massFrac_pct: Number(frac.toFixed(2)),
      cumMass_pct: Number(Math.min(100, cum).toFixed(2)),
    };
  });

  // Courbe lissée sur 0..800 µm (40 points)
  const curve: MSMPRResult["curve"] = [];
  let maxMass = 1e-9;
  const rawCurve = [];
  for (let i = 0; i <= 40; i++) {
    const L_um = (800 * i) / 40;
    const x = L_um / G_tau_um;
    const nL_norm = Math.exp(-x);
    const mW = Math.pow(x, 3) * Math.exp(-x);
    if (mW > maxMass) maxMass = mW;
    rawCurve.push({ L_um, x, nL_norm, mW });
  }
  const cumDenom = 6; // integral 0..inf of x^3 e^-x dx = 3! = 6
  for (const p of rawCurve) {
    // Incomplete gamma P(4, x) = 1 - e^-x (1 + x + x^2/2 + x^3/6)
    const cumMass = 100 * (1 - Math.exp(-p.x) * (1 + p.x + (p.x * p.x) / 2 + Math.pow(p.x, 3) / cumDenom));
    curve.push({
      L_um: Math.round(p.L_um),
      ln_nL: Number(Math.log(Math.max(1e-12, p.nL_norm)).toFixed(3)),
      nL_norm: Number(p.nL_norm.toFixed(4)),
      massDist: Number(((p.mW / maxMass) * 100).toFixed(2)),
      cumMass: Number(Math.max(0, Math.min(100, cumMass)).toFixed(2)),
    });
  }

  return {
    B_per_m3_s: B_per_m3_s,
    G_um_h,
    G_m_s,
    n0_per_m4,
    G_tau_um,
    L_D_um,
    L_50_um,
    L_mean_um,
    cv_pct: 50.0,
    classes,
    curve,
  };
}
