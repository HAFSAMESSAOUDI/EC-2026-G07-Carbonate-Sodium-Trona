/**
 * Constantes physico-chimiques, masses molaires, compositions de référence et
 * jeux de paramètres par défaut pour la valorisation du trona.
 *
 * Sources:
 * - Process-Selection-trona-Ore.pdf (Procédé monohydrate / Process III)
 * - Simulation_TRONA_FINAL (Aspen Plus ELECNRTL)
 */

export const R_GAS_J_MOL_K = 8.314462618;
export const K_BOLTZMANN_J_K = 1.380649e-23;
export const N_AVOGADRO = 6.02214076e23;

/** Masses molaires (g/mol = kg/kmol) — IUPAC */
export const MOLAR_MASS = {
  Na2CO3: 105.9888,
  NaHCO3: 84.0066,
  H2O: 18.0153,
  CO2: 44.0095,
  NaCl: 58.4428,
  Na2SO4: 142.0421,
  SiO2: 60.0843,
  /** Trona: Na2CO3 · NaHCO3 · 2 H2O */
  TRONA: 105.9888 + 84.0066 + 2 * 18.0153, // 226.026 g/mol
  /** Monohydrate: Na2CO3 · H2O */
  MONOHYDRATE: 105.9888 + 18.0153, // 124.0041 g/mol
  /** Décahydrate: Na2CO3 · 10 H2O */
  DECAHYDRATE: 105.9888 + 10 * 18.0153, // 286.1418 g/mol
  /** Heptahydrate: Na2CO3 · 7 H2O */
  HEPTAHYDRATE: 105.9888 + 7 * 18.0153, // 232.0959 g/mol
} as const;

/** Fraction massique en Na2CO3 anhydre dans le cristal hydraté (X_C) */
export const X_C_MONOHYDRATE = MOLAR_MASS.Na2CO3 / MOLAR_MASS.MONOHYDRATE; // ≈ 0.85472
export const X_C_DECAHYDRATE = MOLAR_MASS.Na2CO3 / MOLAR_MASS.DECAHYDRATE; // ≈ 0.37041
export const X_C_ANHYDROUS = 1.0;

/** Températures de transition des phases solides du système Na2CO3-H2O (°C) */
export const TRANSITION_DECA_TO_HEPTA_C = 32.0;
export const TRANSITION_HEPTA_TO_MONO_C = 35.4;
export const TRANSITION_MONO_TO_ANHYDROUS_C = 109.0;

/** Chaleurs standard (kJ/kg) — valeurs littérature & hypothèses documentées */
export const THERMO_REF = {
  /** Enthalpie endothermique de décomposition: 2 NaHCO3 -> Na2CO3 + CO2 + H2O (~135 kJ/mol Na2CO3) */
  dH_bicarb_decomp_kJ_per_mol_rxn: 135.5,
  /** Enthalpie de vaporisation de l'eau libre / cristallisation pendant calcination */
  dH_vap_water_100C_kJ_kg: 2257.0,
  /** Enthalpie de dissolution exothermique du Na2CO3 anhydre (kJ/kg Na2CO3) */
  dH_dissolution_Na2CO3_kJ_kg: -225.0,
  /** Chaleur de cristallisation du monohydrate Na2CO3·H2O (kJ/kg cristal, exothermique -> dégagée) */
  dH_cryst_monohydrate_kJ_kg: 118.0,
  /** Chaleur de déshydratation Na2CO3·H2O -> Na2CO3 + H2O (kJ/kg H2O libérée) */
  dH_dehydration_kJ_kg_H2O: 3150.0,
  /** Densité cristalline solide du monohydrate (kg/m3) */
  rho_crystal_mono_kg_m3: 2250.0,
  /** Densité cristalline solide de Na2CO3 anhydre (kg/m3) */
  rho_crystal_anh_kg_m3: 2540.0,
  /** Densité apparente du produit final dense soda ash (g/cm3 -> kg/m3) */
  bulk_density_product_kg_m3: 1015.0,
  /** Densité de SiO2 solide (kg/m3) */
  rho_SiO2_kg_m3: 2650.0,
  /** Capacités thermiques solides approx. (kJ/(kg·K)) */
  cp_Na2CO3_kJ_kgK: 1.06,
  cp_NaHCO3_kJ_kgK: 1.04,
  cp_SiO2_kJ_kgK: 0.74,
  cp_NaCl_kJ_kgK: 0.86,
  cp_Na2SO4_kJ_kgK: 0.90,
  cp_water_kJ_kgK: 4.184,
  cp_steam_kJ_kgK: 1.996,
  cp_CO2_kJ_kgK: 0.92,
} as const;

/** 16 classes granulométriques Aspen CIPSD (SiO2, 19.8 → 800 µm) */
export const ASPEN_PSD_CLASSES_UM: ReadonlyArray<{ min: number; max: number; mid: number }> = [
  { min: 19.8, max: 25.0, mid: 22.4 },
  { min: 25.0, max: 31.6, mid: 28.3 },
  { min: 31.6, max: 40.0, mid: 35.8 },
  { min: 40.0, max: 50.4, mid: 45.2 },
  { min: 50.4, max: 63.5, mid: 57.0 },
  { min: 63.5, max: 80.0, mid: 71.8 },
  { min: 80.0, max: 100.8, mid: 90.4 },
  { min: 100.8, max: 127.0, mid: 113.9 },
  { min: 127.0, max: 160.0, mid: 143.5 },
  { min: 160.0, max: 201.6, mid: 180.8 },
  { min: 201.6, max: 254.0, mid: 227.8 },
  { min: 254.0, max: 320.0, mid: 287.0 },
  { min: 320.0, max: 403.2, mid: 361.6 },
  { min: 403.2, max: 508.0, mid: 455.6 },
  { min: 508.0, max: 640.0, mid: 574.0 },
  { min: 640.0, max: 800.0, mid: 720.0 },
];

export interface OreComposition {
  Na2CO3: number; // fraction massique (%)
  NaHCO3: number;
  H2O: number;
  NaCl: number;
  Na2SO4: number;
  SiO2: number;
  insolubles: number;
}

export interface SimulationParams {
  presetName: "process_iii" | "aspen" | "custom";
  /** Voie A = Calcination → Dissolution (Process III) ; Voie B = Dissolution directe (Aspen B1-B5) */
  pathway: "A" | "B";
  /** Alimentation */
  oreFlow_kg_h: number;
  feedTemp_C: number;
  composition: OreComposition;
  /** Calcination CA-001 (voie A) */
  calcinerTemp_C: number;
  bicarbConversion: number; // 0..1
  /** Dissolution AD-001 / B1-B2 */
  dissolutionMode: "fixed_water" | "target_conc";
  waterFlow_kg_h: number;
  targetBrineConc_pct: number; // % massique Na2CO3
  dissolverTemp_C: number;
  /** Clarification / Filtration CL-001, CL-002, F-001 / B3 */
  insolubleRemovalEff: number; // 0..1
  activatedCarbonDose_kg_t: number; // kg / t minerai
  /** Évaporation E-001 / E-002 */
  evapMode: "multi_effect" | "mvr";
  numEffects: 1 | 2 | 3;
  steamTemp_C: number; // vapeur vive
  overallU_W_m2K: number;
  evapThermalEff: number; // 0.8..0.99
  /** Cristallisation E-002 / B4 */
  crystTemp_C: number;
  crystPressure_bar: number;
  evapFraction: number; // fraction d'eau évaporée dans l'ensemble évap+crist (0.1..0.85)
  saltSelection: "auto" | "monohydrate" | "anhydrous" | "decahydrate";
  purgeRatio: number; // fraction de liqueur mère purgée (0..0.5)
  residenceTime_h: number; // tau (h)
  /** Cinétique MSMPR */
  kb_nucleation: number; // #/(m3·s)
  b_exp: number;
  j_exp: number;
  kg_growth_um_h: number; // µm/h
  g_exp: number;
  seedingEnabled: boolean;
  /** Séparation solide-liquide CE-001 / B5 */
  solidSplit: number; // 0..1 (Aspen 0.98)
  fluidSplit: number; // 0..1 (filtre vers filtrat, Aspen 0.95 -> cake moisture ~5%+)
  cakeMoisture_pct: number; // 2..12 %
  /** Séchage D-001 */
  dryerTemp_C: number;
  finalMoisture_pct: number; // %
  /** Criblage SC-001 */
  screenCutMin_um: number;
  screenCutMax_um: number;
  /** Économie */
  plantCapacity_t_day: number;
  operatingDays_yr: number;
  orePrice_PHP_t: number;
  steamPrice_PHP_t: number;
  elecPrice_PHP_kWh: number;
  sellingPrice_PHP_t: number;
}

/** Composition Process III (§2.1, normalisée à 100 % lors du bilan — somme brute = 101.8 %) */
export const PRESET_PROCESS_III_COMP: OreComposition = {
  Na2CO3: 45.0,
  NaHCO3: 35.0,
  H2O: 18.0,
  NaCl: 2.0,
  Na2SO4: 1.5,
  SiO2: 0.1,
  insolubles: 0.2,
};

/** Composition Aspen Plus (§2.3, flux 11 = 1000 kg/h exactement) */
export const PRESET_ASPEN_COMP: OreComposition = {
  Na2CO3: 42.2,
  NaHCO3: 33.45,
  H2O: 14.85,
  NaCl: 1.0,
  Na2SO4: 0.5,
  SiO2: 8.0,
  insolubles: 0.0,
};

export const DEFAULT_PROCESS_III_PARAMS: SimulationParams = {
  presetName: "process_iii",
  pathway: "A",
  oreFlow_kg_h: 1000,
  feedTemp_C: 25,
  composition: { ...PRESET_PROCESS_III_COMP },
  calcinerTemp_C: 220,
  bicarbConversion: 0.98,
  dissolutionMode: "target_conc",
  waterFlow_kg_h: 1600,
  targetBrineConc_pct: 28.0,
  dissolverTemp_C: 90,
  insolubleRemovalEff: 0.995,
  activatedCarbonDose_kg_t: 1.5,
  evapMode: "multi_effect",
  numEffects: 2,
  steamTemp_C: 135,
  overallU_W_m2K: 1650,
  evapThermalEff: 0.92,
  crystTemp_C: 85,
  crystPressure_bar: 0.5,
  evapFraction: 0.70,
  saltSelection: "monohydrate",
  purgeRatio: 0.12,
  residenceTime_h: 2.0,
  kb_nucleation: 1.4e7,
  b_exp: 1.5,
  j_exp: 0.65,
  kg_growth_um_h: 128,
  g_exp: 1.15,
  seedingEnabled: true,
  solidSplit: 0.98,
  fluidSplit: 0.95,
  cakeMoisture_pct: 4.0,
  dryerTemp_C: 150,
  finalMoisture_pct: 0.3,
  screenCutMin_um: 100,
  screenCutMax_um: 600,
  plantCapacity_t_day: 5,
  operatingDays_yr: 300,
  orePrice_PHP_t: 1200,
  steamPrice_PHP_t: 850,
  elecPrice_PHP_kWh: 8.5,
  sellingPrice_PHP_t: 22000,
};

export const DEFAULT_ASPEN_PARAMS: SimulationParams = {
  ...DEFAULT_PROCESS_III_PARAMS,
  presetName: "aspen",
  pathway: "B",
  oreFlow_kg_h: 1000,
  feedTemp_C: 25,
  composition: { ...PRESET_ASPEN_COMP },
  dissolutionMode: "fixed_water",
  waterFlow_kg_h: 1600,
  dissolverTemp_C: 90,
  insolubleRemovalEff: 1.0,
  numEffects: 1,
  evapFraction: 0.655,
  crystTemp_C: 85,
  crystPressure_bar: 0.5,
  saltSelection: "monohydrate", // Aspen V14 : SALT2 = Na2CO3.H2O
  purgeRatio: 0.0,
  solidSplit: 0.98,
  fluidSplit: 0.95,
  cakeMoisture_pct: 5.0,
  dryerTemp_C: 150,
};

/** Données sécurité & environnement (tables 5–7 du document Process III) */
export const SAFETY_TABLE_DATA = [
  { substance: "Trona (minerai brut)", formula: "Na2CO3·NaHCO3·2H2O", health: 4, aquatic: 2, floraFauna: 2, degradationShort: 0, degradationLong: 0, hazardNoteFr: "Irritant oculaire et respiratoire (poussière alcaline)", hazardNoteEn: "Eye and respiratory irritant (alkaline dust)" },
  { substance: "Carbonate de sodium (dense)", formula: "Na2CO3", health: 2, aquatic: 2, floraFauna: 1, degradationShort: 0, degradationLong: 0, hazardNoteFr: "pH élevé (11,3 à 1%) ; corrosive pour les yeux", hazardNoteEn: "High pH (11.3 at 1%); severe eye irritant" },
  { substance: "Bicarbonate de sodium", formula: "NaHCO3", health: 1, aquatic: 1, floraFauna: 0, degradationShort: 0, degradationLong: 0, hazardNoteFr: "Faible toxicité ; tampon doux", hazardNoteEn: "Low toxicity; mild buffer" },
  { substance: "Chlorure de sodium (impureté)", formula: "NaCl", health: 1, aquatic: 2, floraFauna: 1, degradationShort: 0, degradationLong: 0, hazardNoteFr: "Salinité élevée dans les rejets aqueux", hazardNoteEn: "High salinity in aqueous effluent" },
  { substance: "Dioxyde de carbone (sous-produit)", formula: "CO2", health: 1, aquatic: 0, floraFauna: 0, degradationShort: 0, degradationLong: 0, hazardNoteFr: "Gaz à effet de serre ; risque asphyxie en espace confiné", hazardNoteEn: "Greenhouse gas; asphyxiation risk in confined space" },
] as const;

/** Répartition du marché mondial du carbonate de sodium */
export const MARKET_APPLICATIONS = [
  { key: "glass", pct: 50, color: "#C8742B", labelFr: "Verre", labelEn: "Glass" },
  { key: "chemicals", pct: 25, color: "#7A3B10", labelFr: "Chimie", labelEn: "Chemicals" },
  { key: "detergents", pct: 12, color: "#D9923F", labelFr: "Détergents", labelEn: "Detergents" },
  { key: "paper", pct: 7, color: "#7FB4DE", labelFr: "Papier & pâte", labelEn: "Paper & pulp" },
  { key: "water", pct: 6, color: "#3F8F5B", labelFr: "Traitement de l'eau", labelEn: "Water treatment" },
] as const;
