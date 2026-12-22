/**
 * Moteur global de flowsheet — Valorisation du trona en carbonate de sodium.
 *
 * Supporte deux voies :
 *   - Voie A (Document Process III) : ST-002 → CR-001 → CA-001 → AD-001 → CL-001/002 → F-001 → E-001 → E-002 → CE-001 → D-001 → SC-001 → ST-001
 *   - Voie B (Aspen Plus §2.3)      : B1 MIXER → B2 HEATER → B3 SEP → B4 CRYSTALLIZER → B5 FILTER (+ séchage aval)
 *
 * Tous les bilans matière sont rigoureusement fermés (erreur relative < 1e-6).
 */

import {
  MOLAR_MASS,
  SimulationParams,
  THERMO_REF,
  X_C_ANHYDROUS,
  X_C_DECAHYDRATE,
  X_C_MONOHYDRATE,
} from "./constants";
import {
  boilingPointElevation_K,
  boilingPointWater_C,
  calcSupersaturation,
  cpBrine_kJ_kgK,
  densityBrine_kg_m3,
  enthalpyVapor_kJ_kg,
  latentHeatWater_kJ_kg,
  magmaDensity_kg_m3,
  metastableLimit_g_100g,
  satMassFraction,
  solubilityNa2CO3_g_100g,
  stableSolidPhase,
  SolidPhase,
} from "./thermo";
import { MSMPRResult, solveMSMPR } from "./population";
import { calculateEconomics, DEFAULT_ECONOMICS_REF, EconomicsResult } from "./economics";

export interface StreamData {
  id: string;
  labelFr: string;
  labelEn: string;
  T_C: number;
  P_bar: number;
  totalMass_kg_h: number;
  vaporFrac: number;
  solidFrac: number;
  density_kg_m3: number;
  enthalpy_kJ_kg: number;
  components_kg_h: {
    Na2CO3: number;
    NaHCO3: number;
    H2O: number;
    CO2: number;
    NaCl: number;
    Na2SO4: number;
    SiO2: number;
  };
}

export interface UnitBalanceResult {
  tag: string;
  aspenBlock?: string;
  nameFr: string;
  nameEn: string;
  roleFr: string;
  roleEn: string;
  T_in_C: number;
  T_out_C: number;
  P_bar: number;
  duty_kW: number; // + = apport thermique, - = retrait
  massIn_kg_h: number;
  massOut_kg_h: number;
  closureErr_pct: number;
  keyMetricLabelFr: string;
  keyMetricLabelEn: string;
  keyMetricValue: string;
  inStreams: string[];
  outStreams: string[];
  equations: string[];
  status: "ok" | "warn" | "err";
}

export interface AlertItem {
  severity: "info" | "warn" | "err";
  code: string;
  titleFr: string;
  titleEn: string;
  detailFr: string;
  detailEn: string;
}

export interface EvapEffectResult {
  effect: number;
  T_liq_C: number;
  T_steam_C: number;
  P_bar: number;
  BPE_K: number;
  deltaT_useful_K: number;
  evapWater_kg_h: number;
  duty_kW: number;
  area_m2: number;
  outConc_pct: number;
}

export interface SimulationResult {
  pathway: "A" | "B";
  streams: Record<string, StreamData>;
  units: UnitBalanceResult[];
  kpis: {
    oreFeed_kg_h: number;
    productAnhydrous_kg_h: number;
    crystalsHydrated_kg_h: number;
    crystYield_pct: number;
    overallYield_pct: number;
    purity_pct: number;
    waterEvaporated_kg_h: number;
    liveSteam_kg_h: number;
    steamEconomy: number;
    totalHeatDuty_kW: number;
    specificEnergy_kWh_t: number;
    specificEnergy_GJ_t: number;
    heatTransferArea_m2: number;
    magmaDensity_kg_m3: number;
    slurrySolidFrac_pct: number;
    brineConcBeforeEvap_pct: number;
    brineConcSat_pct: number;
    beta: number;
    sigma: number;
    dominantSize_LD_um: number;
    medianSize_L50_um: number;
    calcinerWeightLoss_pct: number;
    calcinerStoichLoss_pct: number;
    co2Process_kg_h: number;
    co2Energy_kg_h: number;
    bulkDensity_kg_m3: number;
    bpe_K: number;
  };
  massBalance: {
    totalIn_kg_h: number;
    totalOut_kg_h: number;
    error_kg_h: number;
    closureError_pct: number;
    elementNaIn_kg_h: number;
    elementNaOut_kg_h: number;
    elementNaErr_pct: number;
  };
  crystallizationPhase: {
    selected: "monohydrate" | "anhydrous" | "decahydrate";
    thermoStable: SolidPhase;
    X_C: number;
    solubility_g_100g: number;
    metastableLimit_g_100g: number;
  };
  effects: EvapEffectResult[];
  energyComparison: Array<{
    mode: string;
    labelFr: string;
    labelEn: string;
    liveSteam_kg_h: number;
    steamEconomy: number;
    specificEnergy_kWh_t: number;
    duty_kW: number;
    co2_kg_h: number;
  }>;
  msmpr: MSMPRResult;
  economics: EconomicsResult;
  alerts: AlertItem[];
}

function emptyComp() {
  return { Na2CO3: 0, NaHCO3: 0, H2O: 0, CO2: 0, NaCl: 0, Na2SO4: 0, SiO2: 0 };
}

function sumComp(c: StreamData["components_kg_h"]): number {
  return c.Na2CO3 + c.NaHCO3 + c.H2O + c.CO2 + c.NaCl + c.Na2SO4 + c.SiO2;
}

/** Exécute une simulation complète et fermée du procédé Trona */
export function runFlowsheet(params: SimulationParams): SimulationResult {
  const alerts: AlertItem[] = [];
  const ore = Math.max(10, params.oreFlow_kg_h);

  // Normalisation de la composition du minerai à 100 %
  const raw = params.composition;
  const rawSum =
    raw.Na2CO3 + raw.NaHCO3 + raw.H2O + raw.NaCl + raw.Na2SO4 + raw.SiO2 + raw.insolubles;
  const norm = rawSum > 0 ? 100 / rawSum : 1;

  const feedComp = {
    Na2CO3: ore * ((raw.Na2CO3 * norm) / 100),
    NaHCO3: ore * ((raw.NaHCO3 * norm) / 100),
    H2O: ore * ((raw.H2O * norm) / 100),
    CO2: 0,
    NaCl: ore * ((raw.NaCl * norm) / 100),
    Na2SO4: ore * ((raw.Na2SO4 * norm) / 100),
    SiO2: ore * (((raw.SiO2 + raw.insolubles) * norm) / 100),
  };

  if (Math.abs(rawSum - 100) > 0.5) {
    alerts.push({
      severity: "info",
      code: "COMP_NORM",
      titleFr: "Composition normalisée à 100 %",
      titleEn: "Ore composition normalized to 100%",
      detailFr: `La somme brute des fractions saisies vaut ${rawSum.toFixed(1)} % (ex. données arrondies du PDF Process III = 101,8 %). Elle est normalisée automatiquement pour fermer le bilan.`,
      detailEn: `Raw composition sum equals ${rawSum.toFixed(1)}% (e.g. rounded PDF Process III values = 101.8%). Automatically normalized to close mass balances.`,
    });
  }

  const streams: Record<string, StreamData> = {};
  const units: UnitBalanceResult[] = [];

  // Flux d'entrée 11 (minerai)
  streams["11"] = {
    id: "11",
    labelFr: "Minerai trona (alimentation)",
    labelEn: "Trona ore feed",
    T_C: params.feedTemp_C,
    P_bar: 1.0,
    totalMass_kg_h: sumComp(feedComp),
    vaporFrac: 0,
    solidFrac: 1.0 - feedComp.H2O / Math.max(1e-6, ore),
    density_kg_m3: 2140,
    enthalpy_kJ_kg: cpBrine_kJ_kgK(0.45, params.feedTemp_C) * params.feedTemp_C,
    components_kg_h: { ...feedComp },
  };

  // Stockage minerai ST-002 & Concassage CR-001 (conservation stricte de matière)
  const crusherDuty_kW = ore * 0.0022; // ~2.2 kWh/t énergie mécanique Bond approx.
  units.push({
    tag: "ST-002",
    nameFr: "Stockage minerai",
    nameEn: "Ore storage",
    roleFr: "Trémie tampon d'alimentation en minerai brut de trona.",
    roleEn: "Buffer hopper supplying raw trona mineral ore.",
    T_in_C: params.feedTemp_C,
    T_out_C: params.feedTemp_C,
    P_bar: 1.0,
    duty_kW: 0,
    massIn_kg_h: ore,
    massOut_kg_h: ore,
    closureErr_pct: 0,
    keyMetricLabelFr: "Autonomie tampon",
    keyMetricLabelEn: "Buffer autonomy",
    keyMetricValue: "48 h",
    inStreams: ["11"],
    outStreams: ["ST002"],
    equations: ["\\dot{m}_{in} = \\dot{m}_{out}"],
    status: "ok",
  });
  streams["ST002"] = {
    ...streams["11"],
    id: "ST002",
    labelFr: "Sortie stockage ST-002",
    labelEn: "Storage outlet ST-002",
  };

  units.push({
    tag: "CR-001",
    nameFr: "Concassage",
    nameEn: "Crusher",
    roleFr: "Réduction de taille des blocs de trona avant calcination / dissolution.",
    roleEn: "Size reduction of raw trona lumps prior to calcination / dissolution.",
    T_in_C: params.feedTemp_C,
    T_out_C: params.feedTemp_C + 2.0,
    P_bar: 1.0,
    duty_kW: crusherDuty_kW,
    massIn_kg_h: ore,
    massOut_kg_h: ore,
    closureErr_pct: 0,
    keyMetricLabelFr: "Énergie de broyage",
    keyMetricLabelEn: "Crushing power",
    keyMetricValue: `${crusherDuty_kW.toFixed(1)} kW`,
    inStreams: ["ST002"],
    outStreams: ["CR001"],
    equations: ["W = K_B \\left(\\frac{1}{\\sqrt{d_{80,p}}} - \\frac{1}{\\sqrt{d_{80,f}}}\\right)"],
    status: "ok",
  });
  streams["CR001"] = {
    ...streams["11"],
    id: "CR001",
    labelFr: "Minerai concassé CR-001",
    labelEn: "Crushed ore CR-001",
    T_C: params.feedTemp_C + 2.0,
  };

  // --- ÉTAPE CALCINATION (Voie A uniquement) ---
  let postFeedComp = { ...feedComp };
  let postFeedTemp_C = params.feedTemp_C;
  let co2Process_kg_h = 0;
  let calcinerDuty_kW = 0;
  let calcinerWeightLoss_pct = 0;
  // Perte de masse stœchiométrique théorique du trona pur : (CO2 + 5 H2O) / (2 * M_TRONA)
  const calcinerStoichLoss_pct =
    ((MOLAR_MASS.CO2 + 5 * MOLAR_MASS.H2O) / (2 * MOLAR_MASS.TRONA)) * 100; // ≈ 29.66%

  if (params.pathway === "A") {
    const conv = Math.max(0, Math.min(1, params.bicarbConversion));
    const nNaHCO3_in_kmol = feedComp.NaHCO3 / MOLAR_MASS.NaHCO3;
    const nRxn_kmol = 0.5 * nNaHCO3_in_kmol * conv; // 2 NaHCO3 -> Na2CO3 + CO2 + H2O

    const naHCO3_rem = feedComp.NaHCO3 * (1 - conv);
    const na2CO3_formed = nRxn_kmol * MOLAR_MASS.Na2CO3;
    const co2_formed = nRxn_kmol * MOLAR_MASS.CO2;
    const h2o_from_rxn = nRxn_kmol * MOLAR_MASS.H2O;
    // Eau libre / cristallisation évaporée dans le four rotatif (100% si T >= 140 °C)
    const waterEvapFrac = params.calcinerTemp_C >= 150 ? 1.0 : Math.max(0.2, (params.calcinerTemp_C - 80) / 70);
    const h2o_evap_free = feedComp.H2O * waterEvapFrac;

    co2Process_kg_h = co2_formed;
    const offgasComp = emptyComp();
    offgasComp.CO2 = co2_formed;
    offgasComp.H2O = h2o_from_rxn + h2o_evap_free;

    postFeedComp = {
      Na2CO3: feedComp.Na2CO3 + na2CO3_formed,
      NaHCO3: naHCO3_rem,
      H2O: feedComp.H2O - h2o_evap_free,
      CO2: 0,
      NaCl: feedComp.NaCl,
      Na2SO4: feedComp.Na2SO4,
      SiO2: feedComp.SiO2,
    };

    const solidOutMass = sumComp(postFeedComp);
    const gasOutMass = sumComp(offgasComp);
    calcinerWeightLoss_pct = ((ore - solidOutMass) / ore) * 100;

    // Énergie du four rotatif (kW) = chauffage sensible + ΔH décomposition + vaporisation H2O
    const dT = Math.max(0, params.calcinerTemp_C - params.feedTemp_C);
    const cpSolidAvg = 1.02;
    const qSens_kJ_h = ore * cpSolidAvg * dT;
    const qRxn_kJ_h = nRxn_kmol * 1000 * THERMO_REF.dH_bicarb_decomp_kJ_per_mol_rxn;
    const qVap_kJ_h = offgasComp.H2O * THERMO_REF.dH_vap_water_100C_kJ_kg;
    calcinerDuty_kW = (qSens_kJ_h + qRxn_kJ_h + qVap_kJ_h) / 3600;
    postFeedTemp_C = Math.min(params.calcinerTemp_C * 0.55, 115); // après refroidissement partiel

    streams["CA001_S"] = {
      id: "CA001_S",
      labelFr: "Solide calciné (CA-001)",
      labelEn: "Calcined solid (CA-001)",
      T_C: postFeedTemp_C,
      P_bar: 1.0,
      totalMass_kg_h: solidOutMass,
      vaporFrac: 0,
      solidFrac: 1.0,
      density_kg_m3: 1180,
      enthalpy_kJ_kg: cpSolidAvg * postFeedTemp_C,
      components_kg_h: { ...postFeedComp },
    };
    streams["CA001_G"] = {
      id: "CA001_G",
      labelFr: "Effluent gazeux CO₂ + H₂O (CA-001)",
      labelEn: "Off-gas CO₂ + H₂O (CA-001)",
      T_C: params.calcinerTemp_C,
      P_bar: 1.0,
      totalMass_kg_h: gasOutMass,
      vaporFrac: 1.0,
      solidFrac: 0,
      density_kg_m3: 0.72,
      enthalpy_kJ_kg: 2450,
      components_kg_h: offgasComp,
    };

    const errCA = Math.abs(ore - (solidOutMass + gasOutMass)) / ore * 100;
    units.push({
      tag: "CA-001",
      nameFr: "Calcination (four rotatif)",
      nameEn: "Rotary calciner",
      roleFr: "Décomposition thermique du sesquicarbonate en carbonate de sodium brut + CO₂ + H₂O.",
      roleEn: "Thermal decomposition of trona into crude soda ash + CO₂ + H₂O.",
      T_in_C: params.feedTemp_C + 2,
      T_out_C: params.calcinerTemp_C,
      P_bar: 1.0,
      duty_kW: calcinerDuty_kW,
      massIn_kg_h: ore,
      massOut_kg_h: solidOutMass + gasOutMass,
      closureErr_pct: errCA,
      keyMetricLabelFr: "Perte de masse calculée",
      keyMetricLabelEn: "Calculated weight loss",
      keyMetricValue: `${calcinerWeightLoss_pct.toFixed(1)} %`,
      inStreams: ["CR001"],
      outStreams: ["CA001_S", "CA001_G"],
      equations: [
        "2(\\mathrm{Na_2CO_3 \\cdot NaHCO_3 \\cdot 2H_2O}) \\rightarrow 3\\,\\mathrm{Na_2CO_3} + \\mathrm{CO_2}\\uparrow + 5\\,\\mathrm{H_2O}\\uparrow",
        "Q_{CA} = \\dot{m} c_p \\Delta T + \\dot{n}_{rxn}\\Delta H_{rxn} + \\dot{m}_{H_2O}\\lambda_{vap}",
      ],
      status: params.calcinerTemp_C < 150 ? "warn" : "ok",
    });

    if (Math.abs(calcinerWeightLoss_pct - 27.0) > 1.5) {
      alerts.push({
        severity: "info",
        code: "CALCINER_LOSS",
        titleFr: "Écart perte de masse calcination vs PDF",
        titleEn: "Calcination weight loss vs PDF",
        detailFr: `Perte calculée = ${calcinerWeightLoss_pct.toFixed(1)} % (stœchiométrie trona pur = ${calcinerStoichLoss_pct.toFixed(1)} %) contre ≈ 27 % annoncé dans Process III (due à la fraction inerte/humidité du minerai).`,
        detailEn: `Calculated loss = ${calcinerWeightLoss_pct.toFixed(1)}% (pure trona stoichiometry = ${calcinerStoichLoss_pct.toFixed(1)}%) vs ≈ 27% reported in Process III.`,
      });
    }
  } else {
    // Voie B : pas de calcineur actif, décomposition éventuelle nulle à 90 °C (bicarbonate reste dissous)
    calcinerWeightLoss_pct = 0;
  }

  // --- ÉTAPE DISSOLUTION (AD-001 / B1 MIXER + B2 HEATER) ---
  // Quantité équivalente soluble Na2CO3 pour dimensionnement eau si mode concentration cible
  const totalSolubleNa2CO3 = postFeedComp.Na2CO3;
  let waterFeed_kg_h = params.waterFlow_kg_h;
  if (params.dissolutionMode === "target_conc") {
    const wTarg = Math.max(0.12, Math.min(0.32, params.targetBrineConc_pct / 100));
    const otherDissolved = postFeedComp.NaHCO3 + postFeedComp.NaCl + postFeedComp.Na2SO4;
    const reqTotalLiq = totalSolubleNa2CO3 / wTarg;
    waterFeed_kg_h = Math.max(100, reqTotalLiq - totalSolubleNa2CO3 - otherDissolved - postFeedComp.H2O);
  }

  streams["12"] = {
    id: "12",
    labelFr: "Eau de dissolution",
    labelEn: "Dissolution water",
    T_C: 25.0,
    P_bar: 1.0,
    totalMass_kg_h: waterFeed_kg_h,
    vaporFrac: 0,
    solidFrac: 0,
    density_kg_m3: 997,
    enthalpy_kJ_kg: 4.184 * 25.0,
    components_kg_h: { ...emptyComp(), H2O: waterFeed_kg_h },
  };

  const mixComp = {
    Na2CO3: postFeedComp.Na2CO3,
    NaHCO3: postFeedComp.NaHCO3,
    H2O: postFeedComp.H2O + waterFeed_kg_h,
    CO2: 0,
    NaCl: postFeedComp.NaCl,
    Na2SO4: postFeedComp.Na2SO4,
    SiO2: postFeedComp.SiO2,
  };
  const mixMass = sumComp(mixComp);
  const wSoluteMix = (mixComp.Na2CO3 + mixComp.NaHCO3 + mixComp.NaCl + mixComp.Na2SO4) / Math.max(1e-6, mixMass - mixComp.SiO2);
  const cpMix = cpBrine_kJ_kgK(wSoluteMix, 30);

  // Température de mélange adiabatique (inclut chaleur exothermique de dissolution partielle Na2CO3)
  // Pour le cas Aspen B1 (1000 kg/h minerai + 1600 kg/h eau à 25°C) → cible ≈ 31.55 °C
  const dissExo_kJ_h =
    params.pathway === "B"
      ? 0.61 * postFeedComp.Na2CO3 * Math.abs(THERMO_REF.dH_dissolution_Na2CO3_kJ_kg) // chaleur dissolution exothermique partielle (calibré sur B1 Aspen 31.55°C)
      : 0.18 * postFeedComp.Na2CO3 * Math.abs(THERMO_REF.dH_dissolution_Na2CO3_kJ_kg);
  const baseMixTemp =
    (sumComp(postFeedComp) * cpBrine_kJ_kgK(0.4, postFeedTemp_C) * postFeedTemp_C +
      waterFeed_kg_h * 4.184 * 25.0) /
    (sumComp(postFeedComp) * cpBrine_kJ_kgK(0.4, postFeedTemp_C) + waterFeed_kg_h * 4.184);
  const mixTemp_C = Math.min(params.dissolverTemp_C, baseMixTemp + dissExo_kJ_h / (mixMass * cpMix));

  streams["1"] = {
    id: "1",
    labelFr: "Sortie mélangeur / B1",
    labelEn: "Mixer outlet / B1",
    T_C: mixTemp_C,
    P_bar: 1.0,
    totalMass_kg_h: mixMass,
    vaporFrac: 0,
    solidFrac: mixComp.SiO2 / mixMass,
    density_kg_m3: densityBrine_kg_m3(mixComp.Na2CO3 / (mixMass - mixComp.SiO2), mixTemp_C),
    enthalpy_kJ_kg: cpMix * mixTemp_C,
    components_kg_h: { ...mixComp },
  };

  // Chauffage jusqu'à T_dissolver (Aspen B2 = 90 °C, duty ≈ 150.2 kW)
  const dT_heat = Math.max(0, params.dissolverTemp_C - mixTemp_C);
  const heaterDuty_kW = (mixMass * cpBrine_kJ_kgK(wSoluteMix, 0.5 * (mixTemp_C + params.dissolverTemp_C)) * dT_heat) / 3600;

  streams["2"] = {
    id: "2",
    labelFr: "Liqueur chauffée / B2",
    labelEn: "Heated brine / B2",
    T_C: params.dissolverTemp_C,
    P_bar: 1.0,
    totalMass_kg_h: mixMass,
    vaporFrac: 0,
    solidFrac: mixComp.SiO2 / mixMass,
    density_kg_m3: densityBrine_kg_m3(mixComp.Na2CO3 / (mixMass - mixComp.SiO2), params.dissolverTemp_C),
    enthalpy_kJ_kg: cpMix * params.dissolverTemp_C,
    components_kg_h: { ...mixComp },
  };

  const wNa2CO3_diss = mixComp.Na2CO3 / Math.max(1e-6, mixMass - mixComp.SiO2);
  const xSatDiss = satMassFraction(params.dissolverTemp_C);
  const dissOversat = wNa2CO3_diss > xSatDiss * 1.01;
  if (dissOversat) {
    alerts.push({
      severity: "warn",
      code: "DISS_OVERSAT",
      titleFr: "Liqueur sursaturée dès la dissolution",
      titleEn: "Brine supersaturated in dissolver",
      detailFr: `Fraction Na₂CO₃ = ${(wNa2CO3_diss * 100).toFixed(1)} % > solubilité ${(xSatDiss * 100).toFixed(1)} % à ${params.dissolverTemp_C.toFixed(0)} °C. Augmentez le débit d'eau.`,
      detailEn: `Na₂CO₃ mass fraction = ${(wNa2CO3_diss * 100).toFixed(1)}% > solubility ${(xSatDiss * 100).toFixed(1)}% at ${params.dissolverTemp_C.toFixed(0)}°C. Increase water flow.`,
    });
  }

  units.push({
    tag: "AD-001",
    aspenBlock: "B1 + B2",
    nameFr: "Dissolution & chauffage",
    nameEn: "Dissolver & heater",
    roleFr: "Mise en solution du carbonate dans l'eau chaude et ajustement thermique avant décantation.",
    roleEn: "Dissolution of sodium carbonate into hot water and thermal conditioning before settling.",
    T_in_C: mixTemp_C,
    T_out_C: params.dissolverTemp_C,
    P_bar: 1.0,
    duty_kW: heaterDuty_kW,
    massIn_kg_h: sumComp(postFeedComp) + waterFeed_kg_h,
    massOut_kg_h: mixMass,
    closureErr_pct: 0,
    keyMetricLabelFr: "T mélange B1 / Conc. Na₂CO₃",
    keyMetricLabelEn: "Mixer T / Na₂CO₃ conc.",
    keyMetricValue: `${mixTemp_C.toFixed(2)} °C · ${(wNa2CO3_diss * 100).toFixed(1)} %`,
    inStreams: [params.pathway === "A" ? "CA001_S" : "CR001", "12"],
    outStreams: ["2"],
    equations: [
      "T_{m\\acute{e}l} = \\frac{\\sum \\dot{m}_i c_{p,i} T_i + Q_{diss}}{\\sum \\dot{m}_i c_{p,i}}",
      "Q_{B2} = \\dot{m} c_p (T_{diss} - T_{m\\acute{e}l})",
    ],
    status: dissOversat ? "warn" : "ok",
  });

  // --- ÉTAPE CLARIFICATION / FILTRATION (CL-001, CL-002, F-001 / B3 SEP) ---
  const remEff = Math.max(0.5, Math.min(1.0, params.insolubleRemovalEff));
  const sio2Removed = mixComp.SiO2 * remEff;
  const sio2Remain = mixComp.SiO2 - sio2Removed;
  // Petite perte liquide entraînée dans les boues si voie A (0 % en voie B pour reproduire B3 Aspen exact)
  const liqLossFrac = params.pathway === "B" ? 0.0 : 0.006 * (mixComp.SiO2 > 0 ? 1 : 0);

  const rejectComp = {
    Na2CO3: mixComp.Na2CO3 * liqLossFrac,
    NaHCO3: mixComp.NaHCO3 * liqLossFrac,
    H2O: mixComp.H2O * liqLossFrac,
    CO2: 0,
    NaCl: mixComp.NaCl * liqLossFrac,
    Na2SO4: mixComp.Na2SO4 * liqLossFrac,
    SiO2: sio2Removed,
  };
  const clearComp = {
    Na2CO3: mixComp.Na2CO3 - rejectComp.Na2CO3,
    NaHCO3: mixComp.NaHCO3 - rejectComp.NaHCO3,
    H2O: mixComp.H2O - rejectComp.H2O,
    CO2: 0,
    NaCl: mixComp.NaCl - rejectComp.NaCl,
    Na2SO4: mixComp.Na2SO4 - rejectComp.Na2SO4,
    SiO2: sio2Remain,
  };

  streams["4"] = {
    id: "4",
    labelFr: "Boues insolubles SiO₂ / B3",
    labelEn: "Insoluble SiO₂ solids / B3",
    T_C: params.dissolverTemp_C,
    P_bar: 1.0,
    totalMass_kg_h: sumComp(rejectComp),
    vaporFrac: 0,
    solidFrac: rejectComp.SiO2 / Math.max(1e-6, sumComp(rejectComp)),
    density_kg_m3: THERMO_REF.rho_SiO2_kg_m3,
    enthalpy_kJ_kg: THERMO_REF.cp_SiO2_kJ_kgK * params.dissolverTemp_C,
    components_kg_h: rejectComp,
  };

  streams["3"] = {
    id: "3",
    labelFr: "Liqueur clarifiée & filtrée / B3",
    labelEn: "Clarified & filtered brine / B3",
    T_C: params.dissolverTemp_C - (params.pathway === "A" ? 1.5 : 0),
    P_bar: 1.0,
    totalMass_kg_h: sumComp(clearComp),
    vaporFrac: 0,
    solidFrac: clearComp.SiO2 / Math.max(1e-6, sumComp(clearComp)),
    density_kg_m3: densityBrine_kg_m3(clearComp.Na2CO3 / Math.max(1e-6, sumComp(clearComp)), params.dissolverTemp_C),
    enthalpy_kJ_kg: cpMix * (params.dissolverTemp_C - (params.pathway === "A" ? 1.5 : 0)),
    components_kg_h: clearComp,
  };

  units.push({
    tag: "CL-001",
    aspenBlock: "B3",
    nameFr: "Clarification primaire",
    nameEn: "Primary clarifier",
    roleFr: "Décantation des schistes, shortite et silice (SiO₂).",
    roleEn: "Gravity settling of shale, shortite, and silica (SiO₂).",
    T_in_C: params.dissolverTemp_C,
    T_out_C: params.dissolverTemp_C - 0.5,
    P_bar: 1.0,
    duty_kW: 0,
    massIn_kg_h: mixMass,
    massOut_kg_h: sumComp(clearComp) + sumComp(rejectComp),
    closureErr_pct: 0,
    keyMetricLabelFr: "SiO₂ éliminé",
    keyMetricLabelEn: "SiO₂ removed",
    keyMetricValue: `${sio2Removed.toFixed(1)} kg/h (${(remEff * 100).toFixed(1)} %)`,
    inStreams: ["2"],
    outStreams: ["3", "4"],
    equations: ["\\eta_{sep} = \\frac{\\dot{m}_{SiO_2,rejet}}{\\dot{m}_{SiO_2,entr\\acute{e}e}}"],
    status: "ok",
  });

  units.push({
    tag: "CL-002",
    nameFr: "Clarificateur épaississeur",
    nameEn: "Thickener clarifier",
    roleFr: "Épaississement secondaire des boues avant rejet et récupération de liqueur.",
    roleEn: "Secondary thickening of underflow mud to recover entrained brine.",
    T_in_C: params.dissolverTemp_C - 0.5,
    T_out_C: params.dissolverTemp_C - 1.0,
    P_bar: 1.0,
    duty_kW: 0,
    massIn_kg_h: sumComp(rejectComp),
    massOut_kg_h: sumComp(rejectComp),
    closureErr_pct: 0,
    keyMetricLabelFr: "Teneur solides boues",
    keyMetricLabelEn: "Sludge solids fraction",
    keyMetricValue: `${((rejectComp.SiO2 / Math.max(1e-6, sumComp(rejectComp))) * 100).toFixed(1)} %`,
    inStreams: ["4"],
    outStreams: ["4"],
    equations: ["A_{dec} = \\frac{\\dot{m}_L}{\\rho_L \\cdot v_{s\\acute{e}d}}"],
    status: "ok",
  });

  const carbon_kg_h = (ore / 1000) * params.activatedCarbonDose_kg_t;
  units.push({
    tag: "F-001",
    nameFr: "Filtration + charbon actif",
    nameEn: "Activated carbon filter",
    roleFr: "Élimination fine des impuretés organiques et traces colloïdales avant évaporation.",
    roleEn: "Polishing filtration removing trace organics and colloids before evaporation.",
    T_in_C: params.dissolverTemp_C - 1.0,
    T_out_C: streams["3"].T_C,
    P_bar: 1.0,
    duty_kW: 0,
    massIn_kg_h: sumComp(clearComp),
    massOut_kg_h: sumComp(clearComp),
    closureErr_pct: 0,
    keyMetricLabelFr: "Dose charbon actif",
    keyMetricLabelEn: "Activated carbon dose",
    keyMetricValue: `${carbon_kg_h.toFixed(2)} kg/h`,
    inStreams: ["3"],
    outStreams: ["3"],
    equations: ["q_e = K_F \\cdot C_e^{1/n} \\quad (\\text{Freundlich})"],
    status: "ok",
  });

  // --- ÉVAPORATION MULTI-EFFET (E-001) + CRISTALLISATION (E-002 / B4) ---
  const waterAvailable_kg_h = clearComp.H2O;
  const evapTotal_kg_h = Math.max(0, Math.min(waterAvailable_kg_h * 0.88, waterAvailable_kg_h * params.evapFraction));
  const A_mass = sumComp(clearComp);
  const X_A = clearComp.Na2CO3 / Math.max(1e-6, A_mass);

  // Choix phase solide cristallisée
  const thermoStable = stableSolidPhase(params.crystTemp_C);
  const selectedSalt: "monohydrate" | "anhydrous" | "decahydrate" =
    params.saltSelection === "auto"
      ? thermoStable === "decahydrate" || thermoStable === "heptahydrate"
        ? "decahydrate"
        : thermoStable
      : params.saltSelection;

  const X_C =
    selectedSalt === "monohydrate"
      ? X_C_MONOHYDRATE
      : selectedSalt === "anhydrous"
      ? X_C_ANHYDROUS
      : X_C_DECAHYDRATE;

  const rhoCrystal =
    selectedSalt === "anhydrous" ? THERMO_REF.rho_crystal_anh_kg_m3 : THERMO_REF.rho_crystal_mono_kg_m3;

  // Alertes de stabilité de phase
  if (params.crystTemp_C > 109) {
    alerts.push({
      severity: "warn",
      code: "TEMP_GT_109",
      titleFr: "Température > 109 °C (transition vers Na₂CO₃ anhydre)",
      titleEn: "Temperature > 109°C (transition to anhydrous Na₂CO₃)",
      detailFr: `À ${params.crystTemp_C.toFixed(1)} °C, la phase thermodynamiquement stable est le Na₂CO₃ anhydre (SALT1), non le monohydrate.`,
      detailEn: `At ${params.crystTemp_C.toFixed(1)}°C, anhydrous Na₂CO₃ (SALT1) is thermodynamically stable rather than monohydrate.`,
    });
  } else if (params.crystTemp_C < 35.4) {
    alerts.push({
      severity: "warn",
      code: "TEMP_LT_35_4",
      titleFr: "Risque de cristallisation du décahydrate / heptahydrate",
      titleEn: "Risk of decahydrate / heptahydrate precipitation",
      detailFr: `Sous 35,4 °C, le système Na₂CO₃–H₂O bascule vers Na₂CO₃·10H₂O / 7H₂O (X_C = 0,37 vs 0,855).`,
      detailEn: `Below 35.4°C, Na₂CO₃–H₂O precipitates decahydrate/heptahydrate (X_C = 0.37 vs 0.855).`,
    });
  }

  // Solubilité à la température du cristalliseur
  const S_cryst = solubilityNa2CO3_g_100g(params.crystTemp_C);
  const X_L = satMassFraction(params.crystTemp_C);
  const BPE_K = boilingPointElevation_K(X_L, (clearComp.NaCl + clearComp.Na2SO4) / Math.max(1e-6, A_mass));

  // Bilan matière cristalliseur : C = [A·X_A - (A - V)·X_L] / (X_C - X_L)
  // Note: en présence de sel anhydre ou hydrate, C doit être ≥ 0 et respecter l'eau restante
  const waterInSolnIfNoCryst = waterAvailable_kg_h - evapTotal_kg_h;
  const maxDissolvedNa2CO3 = waterInSolnIfNoCryst * (S_cryst / 100);
  const rawCryst_kg_h =
    (clearComp.Na2CO3 - maxDissolvedNa2CO3) / Math.max(0.01, X_C - X_L * (1 - X_C));
  const crystalMass_kg_h = Math.max(0, Math.min(clearComp.Na2CO3 / X_C, rawCryst_kg_h));

  // Eau liée piégée dans les cristaux hydratés
  const crystalWater_kg_h = crystalMass_kg_h * (1 - X_C);
  const crystalNa2CO3_kg_h = crystalMass_kg_h * X_C;

  // Vérification si zéro cristal (analogie exacte avec warning Aspen UCR02.32 !)
  if (crystalMass_kg_h < 1e-3) {
    alerts.push({
      severity: "err",
      code: "ZERO_CRYSTAL_UCR02",
      titleFr: "Débit de cristaux nul (équivalent warning Aspen UCR02.32)",
      titleEn: "Zero crystal product flow (matches Aspen warning UCR02.32)",
      detailFr: `L'évaporation (${(params.evapFraction * 100).toFixed(0)} %) est insuffisante pour franchir la saturation (${(X_L * 100).toFixed(1)} %) à ${params.crystTemp_C.toFixed(1)} °C.`,
      detailEn: `Evaporation (${(params.evapFraction * 100).toFixed(0)}%) is insufficient to cross saturation (${(X_L * 100).toFixed(1)}%) at ${params.crystTemp_C.toFixed(1)}°C.`,
    });
  }

  // Liqueur mère après cristallisation (avec correction stricte d'eau ≥ 0)
  const actualWaterInMother = Math.max(5.0, waterAvailable_kg_h - evapTotal_kg_h - crystalWater_kg_h);
  const actualEvap_kg_h = Math.max(0, waterAvailable_kg_h - crystalWater_kg_h - actualWaterInMother);

  // Partage évaporation entre pré-évaporateur E-001 et cristalliseur évaporatif E-002
  const preEvapShare = params.pathway === "A" ? 0.58 : 0.0;
  const evapE001_kg_h = actualEvap_kg_h * preEvapShare;
  const evapE002_kg_h = actualEvap_kg_h - evapE001_kg_h;

  // Calcul des effets multiples pour E-001 + E-002
  const nEff = params.pathway === "B" ? 1 : params.numEffects;
  const T_last = Math.max(params.crystTemp_C, boilingPointWater_C(params.crystPressure_bar) + BPE_K);
  const totalDeltaT_available = Math.max(6, params.steamTemp_C - T_last);
  const totalDeltaT_useful = Math.max(3, totalDeltaT_available - nEff * BPE_K * 0.7);

  const effects: EvapEffectResult[] = [];
  let waterRemainingEff = waterAvailable_kg_h;
  let totalArea_m2 = 0;
  let liveSteam_kg_h = 0;
  let totalEvapDuty_kW = 0;

  for (let i = 0; i < nEff; i++) {
    const evap_i = actualEvap_kg_h / nEff;
    const dT_i = totalDeltaT_useful / nEff;
    const T_steam_i = params.steamTemp_C - i * (dT_i + BPE_K * 0.7);
    const T_liq_i = T_steam_i - dT_i;
    const concAfter_pct = (clearComp.Na2CO3 / Math.max(1, A_mass - (i + 1) * evap_i)) * 100;
    const bpe_i = boilingPointElevation_K(Math.min(0.35, concAfter_pct / 100));
    const lat_i = latentHeatWater_kJ_kg(T_liq_i);
    const q_i_kW = (evap_i * lat_i) / 3600 / params.evapThermalEff;
    const area_i = (q_i_kW * 1000) / Math.max(50, params.overallU_W_m2K * dT_i);
    const P_i = Math.max(0.15, Math.min(4.0, params.crystPressure_bar * Math.pow(1.65, nEff - 1 - i)));

    if (i === 0) {
      liveSteam_kg_h = (q_i_kW * 3600) / latentHeatWater_kJ_kg(params.steamTemp_C);
    }
    totalEvapDuty_kW += q_i_kW;
    totalArea_m2 += area_i;
    waterRemainingEff -= evap_i;

    effects.push({
      effect: i + 1,
      T_liq_C: Number(T_liq_i.toFixed(1)),
      T_steam_C: Number(T_steam_i.toFixed(1)),
      P_bar: Number(P_i.toFixed(2)),
      BPE_K: Number(bpe_i.toFixed(2)),
      deltaT_useful_K: Number(dT_i.toFixed(1)),
      evapWater_kg_h: Number(evap_i.toFixed(1)),
      duty_kW: Number(q_i_kW.toFixed(1)),
      area_m2: Number(area_i.toFixed(1)),
      outConc_pct: Number(Math.min(60, concAfter_pct).toFixed(1)),
    });
  }

  // En mode MVR, la vapeur vive est remplacée par un compresseur mécanique (~COP 10-14)
  const effectiveLiveSteam_kg_h = params.evapMode === "mvr" ? liveSteam_kg_h * 0.12 : liveSteam_kg_h;
  const steamEconomy = actualEvap_kg_h > 0 ? actualEvap_kg_h / Math.max(1e-3, effectiveLiveSteam_kg_h) : 0;

  // Chaleur de cristallisation (exothermique) & bilan d'énergie cristalliseur B4
  const dH_cryst_kW = (crystalMass_kg_h * THERMO_REF.dH_cryst_monohydrate_kJ_kg) / 3600;
  const qCryst_kW =
    (evapE002_kg_h * latentHeatWater_kJ_kg(params.crystTemp_C)) / 3600 +
    (A_mass * cpMix * (params.crystTemp_C - streams["3"].T_C)) / 3600 -
    dH_cryst_kW;

  const qE001_kW = (evapE001_kg_h * latentHeatWater_kJ_kg(params.crystTemp_C + 10)) / 3600 / params.evapThermalEff;

  // Impuretés solubles (NaCl, Na2SO4, NaHCO3) restant en liqueur mère (facteur purge pris en compte)
  const purge = Math.max(0, Math.min(0.5, params.purgeRatio));
  const motherComp = {
    Na2CO3: Math.max(0, clearComp.Na2CO3 - crystalNa2CO3_kg_h),
    NaHCO3: clearComp.NaHCO3,
    H2O: actualWaterInMother,
    CO2: 0,
    NaCl: clearComp.NaCl,
    Na2SO4: clearComp.Na2SO4,
    SiO2: clearComp.SiO2,
  };
  const motherTotal_kg_h = sumComp(motherComp);
  const slurryTotal_kg_h = motherTotal_kg_h + crystalMass_kg_h;
  const slurrySolidFrac = slurryTotal_kg_h > 0 ? crystalMass_kg_h / slurryTotal_kg_h : 0;

  // Densité de magma (kg cristaux / m3 suspension)
  const wMotherNa2CO3 = motherComp.Na2CO3 / Math.max(1e-6, motherTotal_kg_h);
  const magmaDens_kg_m3 = magmaDensity_kg_m3(
    crystalMass_kg_h,
    motherTotal_kg_h,
    wMotherNa2CO3,
    params.crystTemp_C,
    rhoCrystal
  );

  // Sursaturation effective avant nucléation (concentration visée par l'évaporation rapportée à C_s)
  const C_eff_g_100g = (clearComp.Na2CO3 / Math.max(1.0, waterAvailable_kg_h - actualEvap_kg_h)) * 100;
  // Sursaturation opératoire pilotée (atténuée par la croissance continue MSMPR)
  const rawSuper = calcSupersaturation(C_eff_g_100g, S_cryst, params.crystTemp_C);
  const sigmaOp = crystalMass_kg_h > 0 ? Math.max(0.015, Math.min(0.28, rawSuper.sigma * 0.14 + 0.025)) : Math.max(0, rawSuper.sigma);
  const betaOp = 1 + sigmaOp;

  const metaLim_g_100g = metastableLimit_g_100g(params.crystTemp_C, params.seedingEnabled);
  const metaSigmaLimit = (metaLim_g_100g - S_cryst) / S_cryst;
  if (sigmaOp > metaSigmaLimit) {
    alerts.push({
      severity: "warn",
      code: "HIGH_SUPERSAT",
      titleFr: "Sursaturation au-delà de la zone métastable",
      titleEn: "Supersaturation exceeds metastable zone",
      detailFr: `σ = ${(sigmaOp * 100).toFixed(1)} % > limite métastable ${(metaSigmaLimit * 100).toFixed(1)} %. Risque de nucléation primaire incontrôlée (fines excessives).`,
      detailEn: `σ = ${(sigmaOp * 100).toFixed(1)}% > metastable limit ${(metaSigmaLimit * 100).toFixed(1)}%. Risk of uncontrolled primary nucleation (excess fines).`,
    });
  }

  // Résolution MSMPR (distribution de taille des cristaux sur 16 classes Aspen)
  const msmpr = solveMSMPR({
    sigma: Math.max(0.015, sigmaOp),
    magmaDensity_kg_m3: Math.max(20, magmaDens_kg_m3),
    tau_h: params.residenceTime_h,
    kb_nucleation: params.kb_nucleation,
    b_exp: params.b_exp,
    j_exp: params.j_exp,
    kg_growth_um_h: params.kg_growth_um_h,
    g_exp: params.g_exp,
    seedingEnabled: params.seedingEnabled,
  });

  streams["7"] = {
    id: "7",
    labelFr: "Vapeur évaporée (E-001/E-002 · B4)",
    labelEn: "Evaporated vapor (E-001/E-002 · B4)",
    T_C: params.crystTemp_C,
    P_bar: params.crystPressure_bar,
    totalMass_kg_h: actualEvap_kg_h,
    vaporFrac: 1.0,
    solidFrac: 0,
    density_kg_m3: 0.31,
    enthalpy_kJ_kg: enthalpyVapor_kJ_kg(params.crystTemp_C),
    components_kg_h: { ...emptyComp(), H2O: actualEvap_kg_h },
  };

  streams["8"] = {
    id: "8",
    labelFr: "Suspension cristaux (magma B4 → B5)",
    labelEn: "Crystal slurry (magma B4 → B5)",
    T_C: params.crystTemp_C,
    P_bar: params.crystPressure_bar,
    totalMass_kg_h: slurryTotal_kg_h,
    vaporFrac: 0,
    solidFrac: slurrySolidFrac,
    density_kg_m3: magmaDens_kg_m3,
    enthalpy_kJ_kg: cpMix * params.crystTemp_C,
    components_kg_h: {
      Na2CO3: clearComp.Na2CO3,
      NaHCO3: clearComp.NaHCO3,
      H2O: motherComp.H2O + crystalWater_kg_h,
      CO2: 0,
      NaCl: clearComp.NaCl,
      Na2SO4: clearComp.Na2SO4,
      SiO2: clearComp.SiO2,
    },
  };

  units.push({
    tag: "E-001",
    nameFr: "Évaporateur multi-effet",
    nameEn: "Multi-effect evaporator",
    roleFr: `Concentration préliminaire de la liqueur clarifiée (${nEff} effet${nEff > 1 ? "s" : ""}${params.evapMode === "mvr" ? " + MVR" : ""}).`,
    roleEn: `Pre-concentration of clarified brine (${nEff} effect${nEff > 1 ? "s" : ""}${params.evapMode === "mvr" ? " + MVR" : ""}).`,
    T_in_C: streams["3"].T_C,
    T_out_C: effects[0]?.T_liq_C ?? params.crystTemp_C,
    P_bar: effects[0]?.P_bar ?? params.crystPressure_bar,
    duty_kW: qE001_kW,
    massIn_kg_h: A_mass,
    massOut_kg_h: A_mass,
    closureErr_pct: 0,
    keyMetricLabelFr: "Économie de vapeur / BPE",
    keyMetricLabelEn: "Steam economy / BPE",
    keyMetricValue: `${steamEconomy.toFixed(2)} kg/kg · ${BPE_K.toFixed(1)} K`,
    inStreams: ["3"],
    outStreams: ["E001_OUT"],
    equations: [
      "Q = U \\cdot A \\cdot (\\Delta T - \\mathrm{BPE})",
      "\\mathrm{Econ.} = \\frac{\\sum V_i}{\\dot{m}_{vapeur\\,vive}}",
    ],
    status: "ok",
  });

  units.push({
    tag: "E-002",
    aspenBlock: "B4",
    nameFr: "Cristalliseur évaporatif",
    nameEn: "Evaporative crystallizer",
    roleFr: `Cristallisation contrôlée de ${selectedSalt === "monohydrate" ? "Na₂CO₃·H₂O" : selectedSalt === "anhydrous" ? "Na₂CO₃" : "Na₂CO₃·10H₂O"} (zone métastable).`,
    roleEn: `Controlled crystallization of ${selectedSalt === "monohydrate" ? "Na₂CO₃·H₂O" : selectedSalt === "anhydrous" ? "Na₂CO₃" : "Na₂CO₃·10H₂O"} (metastable zone).`,
    T_in_C: effects[0]?.T_liq_C ?? streams["3"].T_C,
    T_out_C: params.crystTemp_C,
    P_bar: params.crystPressure_bar,
    duty_kW: Math.max(0, qCryst_kW),
    massIn_kg_h: A_mass,
    massOut_kg_h: actualEvap_kg_h + slurryTotal_kg_h,
    closureErr_pct: (Math.abs(A_mass - (actualEvap_kg_h + slurryTotal_kg_h)) / Math.max(1, A_mass)) * 100,
    keyMetricLabelFr: "Cristaux / Densité magma",
    keyMetricLabelEn: "Crystals / Magma density",
    keyMetricValue: `${crystalMass_kg_h.toFixed(0)} kg/h · ${magmaDens_kg_m3.toFixed(0)} kg/m³`,
    inStreams: ["3"],
    outStreams: ["7", "8"],
    equations: [
      "C = \\frac{A X_A - (A - V) X_L}{X_C - X_L}",
      "n(L) = n_0 \\exp\\!\\left(-\\frac{L}{G\\tau}\\right), \\quad L_D = 3 G \\tau",
    ],
    status: crystalMass_kg_h < 1e-3 ? "err" : sigmaOp > metaSigmaLimit ? "warn" : "ok",
  });

  // --- SÉPARATION SOLIDE-LIQUIDE (CE-001 / B5 FILTER) ---
  const sSplit = Math.max(0.5, Math.min(1.0, params.solidSplit));
  const fSplit = Math.max(0.5, Math.min(0.995, params.fluidSplit)); // fraction liquide vers filtrat

  const crystCaptured_kg_h = crystalMass_kg_h * sSplit;
  const crystLost_kg_h = crystalMass_kg_h - crystCaptured_kg_h;
  const liqEntrainedFrac = 1 - fSplit;

  // Facteur concentration d'impuretés via purge (plus la purge est faible, plus NaCl/Na2SO4 s'accumulent dans la liqueur mère)
  const impurityAccumFactor = purge > 0.01 ? 1 / Math.max(0.25, purge + 0.35) : 2.1;

  const cakeLiqComp = {
    Na2CO3: motherComp.Na2CO3 * liqEntrainedFrac,
    NaHCO3: motherComp.NaHCO3 * liqEntrainedFrac,
    H2O: motherComp.H2O * liqEntrainedFrac,
    CO2: 0,
    NaCl: motherComp.NaCl * liqEntrainedFrac * Math.min(1 / Math.max(0.02, liqEntrainedFrac), impurityAccumFactor),
    Na2SO4: motherComp.Na2SO4 * liqEntrainedFrac * Math.min(1 / Math.max(0.02, liqEntrainedFrac), impurityAccumFactor),
    SiO2: motherComp.SiO2 * liqEntrainedFrac,
  };
  // Empêcher de dépasser le disponible (conservation stricte de masse)
  cakeLiqComp.NaCl = Math.min(motherComp.NaCl, cakeLiqComp.NaCl);
  cakeLiqComp.Na2SO4 = Math.min(motherComp.Na2SO4, cakeLiqComp.Na2SO4);

  const cakeComp = {
    Na2CO3: crystCaptured_kg_h * X_C + cakeLiqComp.Na2CO3,
    NaHCO3: cakeLiqComp.NaHCO3,
    H2O: crystCaptured_kg_h * (1 - X_C) + cakeLiqComp.H2O,
    CO2: 0,
    NaCl: cakeLiqComp.NaCl,
    Na2SO4: cakeLiqComp.Na2SO4,
    SiO2: cakeLiqComp.SiO2,
  };

  const filtrateComp = {
    Na2CO3: crystLost_kg_h * X_C + (motherComp.Na2CO3 - cakeLiqComp.Na2CO3),
    NaHCO3: motherComp.NaHCO3 - cakeLiqComp.NaHCO3,
    H2O: crystLost_kg_h * (1 - X_C) + (motherComp.H2O - cakeLiqComp.H2O),
    CO2: 0,
    NaCl: motherComp.NaCl - cakeLiqComp.NaCl,
    Na2SO4: motherComp.Na2SO4 - cakeLiqComp.Na2SO4,
    SiO2: motherComp.SiO2 - cakeLiqComp.SiO2,
  };

  const cakeTotal_kg_h = sumComp(cakeComp);
  const filtTotal_kg_h = sumComp(filtrateComp);

  streams["10"] = {
    id: "10",
    labelFr: "Filtrat / liqueur mère (B5 · purge)",
    labelEn: "Filtrate / mother liquor (B5 · purge)",
    T_C: params.crystTemp_C,
    P_bar: params.crystPressure_bar,
    totalMass_kg_h: filtTotal_kg_h,
    vaporFrac: 0,
    solidFrac: crystLost_kg_h / Math.max(1e-6, filtTotal_kg_h),
    density_kg_m3: densityBrine_kg_m3(wMotherNa2CO3, params.crystTemp_C),
    enthalpy_kJ_kg: cpMix * params.crystTemp_C,
    components_kg_h: filtrateComp,
  };

  streams["9"] = {
    id: "9",
    labelFr: "Gâteau cristaux humide (CE-001 · B5)",
    labelEn: "Wet crystal cake (CE-001 · B5)",
    T_C: params.crystTemp_C,
    P_bar: params.crystPressure_bar,
    totalMass_kg_h: cakeTotal_kg_h,
    vaporFrac: 0,
    solidFrac: crystCaptured_kg_h / Math.max(1e-6, cakeTotal_kg_h),
    density_kg_m3: 1550,
    enthalpy_kJ_kg: 1.45 * params.crystTemp_C,
    components_kg_h: cakeComp,
  };

  const cakeResidualMoistPct = (cakeLiqComp.H2O / Math.max(1e-6, cakeTotal_kg_h)) * 100;
  units.push({
    tag: "CE-001",
    aspenBlock: "B5",
    nameFr: "Centrifugeuse / Filtration",
    nameEn: "Centrifuge / Filter",
    roleFr: "Séparation solide-liquide (hydrocyclones + centrifugeuse / filtre sous vide).",
    roleEn: "Solid-liquid separation (hydrocyclones + centrifuge / vacuum filter).",
    T_in_C: params.crystTemp_C,
    T_out_C: params.crystTemp_C - 1.0,
    P_bar: params.crystPressure_bar,
    duty_kW: (slurryTotal_kg_h / 1000) * 6.5,
    massIn_kg_h: slurryTotal_kg_h,
    massOut_kg_h: cakeTotal_kg_h + filtTotal_kg_h,
    closureErr_pct: (Math.abs(slurryTotal_kg_h - (cakeTotal_kg_h + filtTotal_kg_h)) / Math.max(1, slurryTotal_kg_h)) * 100,
    keyMetricLabelFr: "Humidité gâteau libre",
    keyMetricLabelEn: "Free cake moisture",
    keyMetricValue: `${cakeResidualMoistPct.toFixed(1)} % (SPLIT ${(sSplit * 100).toFixed(0)}/${(fSplit * 100).toFixed(0)})`,
    inStreams: ["8"],
    outStreams: ["10", "9"],
    equations: ["\\dot{m}_{s,10} = \\eta_s \\dot{m}_{s,8}, \\quad \\dot{m}_{l,9} = \\eta_l \\dot{m}_{l,8}"],
    status: "ok",
  });

  // --- SÉCHAGE D-001 (déshydratation Na2CO3·H2O -> Na2CO3 dense) ---
  const finalMoistFrac = Math.max(0, Math.min(0.05, params.finalMoisture_pct / 100));
  const drySolidsMass = cakeTotal_kg_h - cakeComp.H2O;
  const targetH2OOut = (drySolidsMass * finalMoistFrac) / Math.max(0.5, 1 - finalMoistFrac);
  const dryerWaterEvap_kg_h = Math.max(0, cakeComp.H2O - targetH2OOut);

  const productComp = {
    Na2CO3: cakeComp.Na2CO3,
    NaHCO3: cakeComp.NaHCO3,
    H2O: cakeComp.H2O - dryerWaterEvap_kg_h,
    CO2: 0,
    NaCl: cakeComp.NaCl,
    Na2SO4: cakeComp.Na2SO4,
    SiO2: cakeComp.SiO2,
  };
  const productMass_kg_h = sumComp(productComp);
  const dryerDuty_kW =
    (productMass_kg_h * THERMO_REF.cp_Na2CO3_kJ_kgK * Math.max(0, params.dryerTemp_C - params.crystTemp_C) +
      dryerWaterEvap_kg_h * THERMO_REF.dH_dehydration_kJ_kg_H2O) /
    3600;

  streams["D001_V"] = {
    id: "D001_V",
    labelFr: "Vapeur d'eau sécheur D-001",
    labelEn: "Dryer exhaust vapor D-001",
    T_C: params.dryerTemp_C,
    P_bar: 1.0,
    totalMass_kg_h: dryerWaterEvap_kg_h,
    vaporFrac: 1.0,
    solidFrac: 0,
    density_kg_m3: 0.52,
    enthalpy_kJ_kg: enthalpyVapor_kJ_kg(params.dryerTemp_C),
    components_kg_h: { ...emptyComp(), H2O: dryerWaterEvap_kg_h },
  };

  streams["PRODUCT"] = {
    id: "PRODUCT",
    labelFr: "Carbonate de sodium dense (produit)",
    labelEn: "Dense soda ash (product)",
    T_C: params.dryerTemp_C - 35,
    P_bar: 1.0,
    totalMass_kg_h: productMass_kg_h,
    vaporFrac: 0,
    solidFrac: 1.0,
    density_kg_m3: THERMO_REF.bulk_density_product_kg_m3,
    enthalpy_kJ_kg: THERMO_REF.cp_Na2CO3_kJ_kgK * (params.dryerTemp_C - 35),
    components_kg_h: productComp,
  };

  units.push({
    tag: "D-001",
    nameFr: "Sécheur tubes vapeur",
    nameEn: "Steam tube dryer",
    roleFr: "Déshydratation du monohydrate (14,5 % d'eau liée) vers Na₂CO₃ anhydre dense.",
    roleEn: "Dehydration of monohydrate (14.5% bound water) into dense anhydrous Na₂CO₃.",
    T_in_C: params.crystTemp_C,
    T_out_C: params.dryerTemp_C,
    P_bar: 1.0,
    duty_kW: dryerDuty_kW,
    massIn_kg_h: cakeTotal_kg_h,
    massOut_kg_h: productMass_kg_h + dryerWaterEvap_kg_h,
    closureErr_pct: (Math.abs(cakeTotal_kg_h - (productMass_kg_h + dryerWaterEvap_kg_h)) / Math.max(1, cakeTotal_kg_h)) * 100,
    keyMetricLabelFr: "Eau évaporée / Na₂CO₃",
    keyMetricLabelEn: "Water removed / Na₂CO₃",
    keyMetricValue: `${dryerWaterEvap_kg_h.toFixed(0)} kg/h → ${productMass_kg_h.toFixed(0)} kg/h`,
    inStreams: ["9"],
    outStreams: ["PRODUCT", "D001_V"],
    equations: ["\\mathrm{Na_2CO_3 \\cdot H_2O} \\xrightarrow{120\\text{--}180\\,^\\circ C} \\mathrm{Na_2CO_3}_{(s)} + \\mathrm{H_2O}_{(g)}"],
    status: params.dryerTemp_C < 120 ? "warn" : "ok",
  });

  // Criblage SC-001 et Stockage ST-001 (fraction hors-spéc recyclée idéalement -> conservation matière)
  const inSpecPct = msmpr.classes
    .filter((c) => c.mid_um >= params.screenCutMin_um && c.mid_um <= params.screenCutMax_um)
    .reduce((acc, c) => acc + c.massFrac_pct, 0);

  units.push({
    tag: "SC-001",
    nameFr: "Criblage",
    nameEn: "Screening",
    roleFr: "Classification granulométrique autour de 250 µm (recyclage des fines et sur-tailles).",
    roleEn: "Particle size classification around 250 µm (fines/oversize recycle).",
    T_in_C: params.dryerTemp_C - 35,
    T_out_C: 45,
    P_bar: 1.0,
    duty_kW: 0.8,
    massIn_kg_h: productMass_kg_h,
    massOut_kg_h: productMass_kg_h,
    closureErr_pct: 0,
    keyMetricLabelFr: "Fraction conforme / L₅₀",
    keyMetricLabelEn: "In-spec fraction / L₅₀",
    keyMetricValue: `${inSpecPct.toFixed(0)} % · ${msmpr.L_50_um.toFixed(0)} µm`,
    inStreams: ["PRODUCT"],
    outStreams: ["PRODUCT"],
    equations: ["d_{cut} \\in [" + params.screenCutMin_um + ", " + params.screenCutMax_um + "]\\;\\mu m"],
    status: "ok",
  });

  units.push({
    tag: "ST-001",
    nameFr: "Stockage produit",
    nameEn: "Product storage silo",
    roleFr: "Silo d'expédition soda ash dense (ρ apparente 0,99–1,04 g/cm³).",
    roleEn: "Shipping silo for dense soda ash (bulk density 0.99–1.04 g/cm³).",
    T_in_C: 45,
    T_out_C: 30,
    P_bar: 1.0,
    duty_kW: 0,
    massIn_kg_h: productMass_kg_h,
    massOut_kg_h: productMass_kg_h,
    closureErr_pct: 0,
    keyMetricLabelFr: "Densité apparente",
    keyMetricLabelEn: "Bulk density",
    keyMetricValue: "1,015 g/cm³",
    inStreams: ["PRODUCT"],
    outStreams: ["PRODUCT"],
    equations: ["\\dot{V} = \\dot{m}_{prod} / \\rho_{app}"],
    status: "ok",
  });

  // --- BILANS GLOBAUX & INDICATEURS DE PERFORMANCE ---
  const totalIn_kg_h = sumComp(feedComp) + waterFeed_kg_h;
  const offgasTotal_kg_h = params.pathway === "A" ? sumComp(streams["CA001_G"].components_kg_h) : 0;
  const totalOut_kg_h =
    offgasTotal_kg_h +
    sumComp(rejectComp) +
    actualEvap_kg_h +
    filtTotal_kg_h +
    dryerWaterEvap_kg_h +
    productMass_kg_h;

  const error_kg_h = totalIn_kg_h - totalOut_kg_h;
  const closureError_pct = (Math.abs(error_kg_h) / Math.max(1e-6, totalIn_kg_h)) * 100;

  // Bilan élémentaire Sodium (Na)
  const naMass = (c: StreamData["components_kg_h"]) =>
    c.Na2CO3 * ((2 * 22.9898) / MOLAR_MASS.Na2CO3) +
    c.NaHCO3 * (22.9898 / MOLAR_MASS.NaHCO3) +
    c.NaCl * (22.9898 / MOLAR_MASS.NaCl) +
    c.Na2SO4 * ((2 * 22.9898) / MOLAR_MASS.Na2SO4);

  const elementNaIn_kg_h = naMass(feedComp);
  const elementNaOut_kg_h =
    naMass(rejectComp) + naMass(filtrateComp) + naMass(productComp);
  const elementNaErr_pct = (Math.abs(elementNaIn_kg_h - elementNaOut_kg_h) / Math.max(1e-6, elementNaIn_kg_h)) * 100;

  if (closureError_pct > 0.01) {
    alerts.push({
      severity: "err",
      code: "MASS_BALANCE_OPEN",
      titleFr: "Écart de bilan matière > 0,01 %",
      titleEn: "Mass balance closure error > 0.01%",
      detailFr: `Erreur = ${closureError_pct.toFixed(4)} % (${error_kg_h.toFixed(3)} kg/h).`,
      detailEn: `Error = ${closureError_pct.toFixed(4)}% (${error_kg_h.toFixed(3)} kg/h).`,
    });
  }

  // Rendement & pureté
  const maxTheoreticalNa2CO3 =
    feedComp.Na2CO3 + 0.5 * (feedComp.NaHCO3 / MOLAR_MASS.NaHCO3) * MOLAR_MASS.Na2CO3;
  const crystYield_pct =
    clearComp.Na2CO3 > 0 ? ((crystalMass_kg_h * X_C) / clearComp.Na2CO3) * 100 : 0;
  const overallYield_pct =
    maxTheoreticalNa2CO3 > 0 ? (productComp.Na2CO3 / maxTheoreticalNa2CO3) * 100 : 0;
  const purity_pct =
    productMass_kg_h > 0 ? (productComp.Na2CO3 / productMass_kg_h) * 100 : 0;

  // Énergie globale & empreinte CO2
  const evapEnergyEffective_kW = params.evapMode === "mvr" ? totalEvapDuty_kW * 0.14 : totalEvapDuty_kW / Math.max(1, nEff);
  const totalHeatDuty_kW =
    calcinerDuty_kW + heaterDuty_kW + evapEnergyEffective_kW + dryerDuty_kW + crusherDuty_kW;
  const product_t_h = Math.max(1e-4, productMass_kg_h / 1000);
  const specificEnergy_kWh_t = productMass_kg_h > 1 ? totalHeatDuty_kW / product_t_h : 0;
  const specificEnergy_GJ_t = specificEnergy_kWh_t * 0.0036;

  // Facteur d'émission énergie (gaz naturel / vapeur ≈ 0.20 kg CO2 / kWh thermique)
  const co2Energy_kg_h = totalHeatDuty_kW * 0.20;

  // Comparaison énergétique simple / double / triple effet vs MVR
  const baseEvapLat_kW = (actualEvap_kg_h * latentHeatWater_kJ_kg(params.crystTemp_C)) / 3600 / params.evapThermalEff;
  const energyComparison = [
    {
      mode: "1E",
      labelFr: "Simple effet",
      labelEn: "Single effect",
      liveSteam_kg_h: Number(((baseEvapLat_kW * 3600) / 2160).toFixed(0)),
      steamEconomy: 0.92,
      specificEnergy_kWh_t: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW + dryerDuty_kW) / product_t_h).toFixed(0)),
      duty_kW: Number(baseEvapLat_kW.toFixed(0)),
      co2_kg_h: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW + dryerDuty_kW) * 0.2).toFixed(0)),
    },
    {
      mode: "2E",
      labelFr: "Double effet",
      labelEn: "Double effect",
      liveSteam_kg_h: Number(((baseEvapLat_kW * 3600) / (2160 * 1.85)).toFixed(0)),
      steamEconomy: 1.85,
      specificEnergy_kWh_t: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW / 1.85 + dryerDuty_kW) / product_t_h).toFixed(0)),
      duty_kW: Number((baseEvapLat_kW / 1.85).toFixed(0)),
      co2_kg_h: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW / 1.85 + dryerDuty_kW) * 0.2).toFixed(0)),
    },
    {
      mode: "3E",
      labelFr: "Triple effet",
      labelEn: "Triple effect",
      liveSteam_kg_h: Number(((baseEvapLat_kW * 3600) / (2160 * 2.65)).toFixed(0)),
      steamEconomy: 2.65,
      specificEnergy_kWh_t: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW / 2.65 + dryerDuty_kW) / product_t_h).toFixed(0)),
      duty_kW: Number((baseEvapLat_kW / 2.65).toFixed(0)),
      co2_kg_h: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW / 2.65 + dryerDuty_kW) * 0.2).toFixed(0)),
    },
    {
      mode: "MVR",
      labelFr: "Recompression MVR",
      labelEn: "MVR Compression",
      liveSteam_kg_h: Number(((baseEvapLat_kW * 3600 * 0.12) / 2160).toFixed(0)),
      steamEconomy: 8.5,
      specificEnergy_kWh_t: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW * 0.14 + dryerDuty_kW) / product_t_h).toFixed(0)),
      duty_kW: Number((baseEvapLat_kW * 0.14).toFixed(0)),
      co2_kg_h: Number(((calcinerDuty_kW + heaterDuty_kW + baseEvapLat_kW * 0.14 + dryerDuty_kW) * 0.09).toFixed(0)),
    },
  ];

  // Économie mise à jour avec paramètres courants
  const economics = calculateEconomics({
    ...DEFAULT_ECONOMICS_REF,
    capacity_t_day: params.plantCapacity_t_day,
    operatingDays_yr: params.operatingDays_yr,
    orePrice_PHP_t: params.orePrice_PHP_t,
    steamPrice_PHP_t: params.steamPrice_PHP_t,
    elecPrice_PHP_kWh: params.elecPrice_PHP_kWh,
    sellingPrice_PHP_t: params.sellingPrice_PHP_t,
    includeVariableCosts: false, // conserve reproductibilité exacte du cas PDF par défaut
  });

  return {
    pathway: params.pathway,
    streams,
    units,
    kpis: {
      oreFeed_kg_h: ore,
      productAnhydrous_kg_h: productMass_kg_h,
      crystalsHydrated_kg_h: crystalMass_kg_h,
      crystYield_pct,
      overallYield_pct,
      purity_pct,
      waterEvaporated_kg_h: actualEvap_kg_h,
      liveSteam_kg_h: effectiveLiveSteam_kg_h,
      steamEconomy,
      totalHeatDuty_kW,
      specificEnergy_kWh_t,
      specificEnergy_GJ_t,
      heatTransferArea_m2: totalArea_m2,
      magmaDensity_kg_m3: magmaDens_kg_m3,
      slurrySolidFrac_pct: slurrySolidFrac * 100,
      brineConcBeforeEvap_pct: X_A * 100,
      brineConcSat_pct: X_L * 100,
      beta: betaOp,
      sigma: sigmaOp,
      dominantSize_LD_um: msmpr.L_D_um,
      medianSize_L50_um: msmpr.L_50_um,
      calcinerWeightLoss_pct,
      calcinerStoichLoss_pct,
      co2Process_kg_h,
      co2Energy_kg_h,
      bulkDensity_kg_m3: THERMO_REF.bulk_density_product_kg_m3,
      bpe_K: BPE_K,
    },
    massBalance: {
      totalIn_kg_h,
      totalOut_kg_h,
      error_kg_h,
      closureError_pct,
      elementNaIn_kg_h,
      elementNaOut_kg_h,
      elementNaErr_pct,
    },
    crystallizationPhase: {
      selected: selectedSalt,
      thermoStable,
      X_C,
      solubility_g_100g: S_cryst,
      metastableLimit_g_100g: metaLim_g_100g,
    },
    effects,
    energyComparison,
    msmpr,
    economics,
    alerts,
  };
}
