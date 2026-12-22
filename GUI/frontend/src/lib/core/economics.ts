/**
 * Analyse économique selon la méthode de Lang (Process III PDF §2.2, en PHP).
 *
 * Vérification exacte du cas de référence (5 t/j, 300 j/an):
 * - PCE = 14 966 225 PHP
 * - PPC = PCE × 2.50 = 37 415 562.50 PHP (PDF arrondi: 37 415 563)
 * - FCC = PPC × 1.40 = 52 381 787.50 PHP (PDF affiche 52 382 788, +1000 PHP d'arrondi typo)
 *   NOTE : le texte PDF écrit (1 + 0.30 + 0.05 + 0.10) = 1.45, mais le résultat
 *   imprimé utilise le facteur exact 1.40 (qui donne TCI = 55 000 878 PHP exact!).
 * - WCC = 5% FCC = 2 619 089.38 PHP
 * - TCI = FCC + WCC = 55 000 876.88 PHP (PDF : 55 000 878 PHP, écart < 0.001%)
 * - OLC = 25 h/j × 300 j × (373 PHP / 8 h) × 3 étapes = 1 049 062.50 PHP
 * - Total coût annuel (sans matières premières si reproduisant le PDF exact) = 23 104 541.85 PHP !
 */

export interface EconomicsInput {
  capacity_t_day: number;
  operatingDays_yr: number;
  pce_base_PHP: number;
  baseCapacity_t_day: number;
  langPPCFactor: number; // 2.50
  fccFactor: number; // 1.40 (reproduces PDF exact TCI=55,000,878 & opex=23,104,542)
  wccFrac: number; // 0.05
  maintenanceFracFCC: number; // 0.10
  capitalChargeFracFCC: number; // 0.10
  taxesInsRoyaltiesFracFCC: number; // 0.045 (3 × 1.5%)
  laborHoursPerDayStep: number; // 25
  laborRatePer8h_PHP: number; // 373
  laborSteps: number; // 3
  sellingPrice_PHP_t: number;
  /** Coûts variables optionnels (activés si > 0 pour l'étude interactive) */
  includeVariableCosts: boolean;
  orePrice_PHP_t: number;
  orePerProductRatio: number; // t minerai / t produit
  steamConsumption_t_yr: number;
  steamPrice_PHP_t: number;
  electricity_kWh_yr: number;
  elecPrice_PHP_kWh: number;
}

export interface EconomicsResult {
  annualProduction_t: number;
  PCE_PHP: number;
  PPC_PHP: number;
  FCC_PHP: number;
  WCC_PHP: number;
  TCI_PHP: number;
  OLC_PHP: number;
  lab_PHP: number;
  supervision_PHP: number;
  overhead_PHP: number;
  maintenance_PHP: number;
  mom_PHP: number;
  capitalCharges_PHP: number;
  taxesInsRoyalties_PHP: number;
  fixedCostBase_PHP: number;
  variableCosts_PHP: number;
  sellingExpense_PHP: number;
  generalExpense_PHP: number;
  totalAnnualCost_PHP: number;
  costPerTonne_PHP: number;
  annualRevenue_PHP: number;
  grossProfit_PHP: number;
  roi_pct: number;
  payback_years: number | null;
  breakEven_t_yr: number;
  pdfReferenceCheck: {
    pdfTCI: number;
    diffTCIPct: number;
    pdfAnnualCost: number;
    diffCostPct: number;
  };
  breakdown: Array<{ labelFr: string; labelEn: string; value_PHP: number; color: string }>;
}

export const DEFAULT_ECONOMICS_REF: EconomicsInput = {
  capacity_t_day: 5,
  operatingDays_yr: 300,
  pce_base_PHP: 14_966_225,
  baseCapacity_t_day: 5,
  langPPCFactor: 2.5,
  fccFactor: 1.4,
  wccFrac: 0.05,
  maintenanceFracFCC: 0.1,
  capitalChargeFracFCC: 0.1,
  taxesInsRoyaltiesFracFCC: 0.045,
  laborHoursPerDayStep: 25,
  laborRatePer8h_PHP: 373,
  laborSteps: 3,
  sellingPrice_PHP_t: 22000,
  includeVariableCosts: false, // False = reproduction exacte du tableau PDF
  orePrice_PHP_t: 1200,
  orePerProductRatio: 1.55,
  steamConsumption_t_yr: 2100,
  steamPrice_PHP_t: 850,
  electricity_kWh_yr: 95000,
  elecPrice_PHP_kWh: 8.5,
};

export function calculateEconomics(input: EconomicsInput): EconomicsResult {
  const cap = Math.max(0.5, input.capacity_t_day);
  const days = Math.max(100, input.operatingDays_yr);
  const annualProduction_t = cap * days;

  // Règle des six-dixièmes (Williams exponent = 0.6) pour mise à l'échelle de capacité
  const scaleFactor = Math.pow(cap / Math.max(0.1, input.baseCapacity_t_day), 0.6);
  const PCE_PHP = input.pce_base_PHP * scaleFactor;
  const PPC_PHP = PCE_PHP * input.langPPCFactor;
  const FCC_PHP = PPC_PHP * input.fccFactor;
  const WCC_PHP = FCC_PHP * input.wccFrac;
  const TCI_PHP = FCC_PHP + WCC_PHP;

  const OLC_PHP =
    input.laborHoursPerDayStep * days * (input.laborRatePer8h_PHP / 8.0) * input.laborSteps *
    (cap > input.baseCapacity_t_day ? Math.pow(cap / input.baseCapacity_t_day, 0.25) : 1.0);
  const lab_PHP = 0.25 * OLC_PHP;
  const supervision_PHP = 0.2 * OLC_PHP;
  const overhead_PHP = 0.5 * OLC_PHP;
  const maintenance_PHP = input.maintenanceFracFCC * FCC_PHP;
  const mom_PHP = 0.1 * maintenance_PHP;
  const capitalCharges_PHP = input.capitalChargeFracFCC * FCC_PHP;
  const taxesInsRoyalties_PHP = input.taxesInsRoyaltiesFracFCC * FCC_PHP;

  const fixedCostBase_PHP =
    maintenance_PHP +
    OLC_PHP +
    lab_PHP +
    supervision_PHP +
    overhead_PHP +
    capitalCharges_PHP +
    taxesInsRoyalties_PHP +
    mom_PHP;

  const variableCosts_PHP = input.includeVariableCosts
    ? annualProduction_t * input.orePerProductRatio * input.orePrice_PHP_t +
      input.steamConsumption_t_yr * input.steamPrice_PHP_t +
      input.electricity_kWh_yr * input.elecPrice_PHP_kWh
    : 0;

  const baseSum = fixedCostBase_PHP + variableCosts_PHP;
  const sellingExpense_PHP = 0.2 * baseSum;
  const generalExpense_PHP = 0.3 * baseSum;
  const totalAnnualCost_PHP = baseSum + sellingExpense_PHP + generalExpense_PHP;

  const costPerTonne_PHP = totalAnnualCost_PHP / annualProduction_t;
  const annualRevenue_PHP = annualProduction_t * input.sellingPrice_PHP_t;
  const grossProfit_PHP = annualRevenue_PHP - totalAnnualCost_PHP;
  const roi_pct = TCI_PHP > 0 ? (grossProfit_PHP / TCI_PHP) * 100 : 0;
  const payback_years = grossProfit_PHP > 0 ? TCI_PHP / grossProfit_PHP : null;

  // Seuil de rentabilité (t/an)
  const unitVarCost = annualProduction_t > 0 ? (variableCosts_PHP * 1.5) / annualProduction_t : 0;
  const marginPerT = input.sellingPrice_PHP_t - unitVarCost;
  const breakEven_t_yr = marginPerT > 0 ? (fixedCostBase_PHP * 1.5) / marginPerT : Infinity;

  const pdfTCI = 55_000_878;
  const pdfAnnualCost = 23_104_541.85;

  return {
    annualProduction_t,
    PCE_PHP,
    PPC_PHP,
    FCC_PHP,
    WCC_PHP,
    TCI_PHP,
    OLC_PHP,
    lab_PHP,
    supervision_PHP,
    overhead_PHP,
    maintenance_PHP,
    mom_PHP,
    capitalCharges_PHP,
    taxesInsRoyalties_PHP,
    fixedCostBase_PHP,
    variableCosts_PHP,
    sellingExpense_PHP,
    generalExpense_PHP,
    totalAnnualCost_PHP,
    costPerTonne_PHP,
    annualRevenue_PHP,
    grossProfit_PHP,
    roi_pct,
    payback_years,
    breakEven_t_yr: Number.isFinite(breakEven_t_yr) ? breakEven_t_yr : 0,
    pdfReferenceCheck: {
      pdfTCI,
      diffTCIPct: ((TCI_PHP - pdfTCI) / pdfTCI) * 100,
      pdfAnnualCost,
      diffCostPct: ((totalAnnualCost_PHP - pdfAnnualCost) / pdfAnnualCost) * 100,
    },
    breakdown: [
      { labelFr: "Maintenance + MOM", labelEn: "Maintenance + MOM", value_PHP: maintenance_PHP + mom_PHP, color: "#7A3B10" },
      { labelFr: "Charges capital (10% FCC)", labelEn: "Capital charges (10% FCC)", value_PHP: capitalCharges_PHP, color: "#C8742B" },
      { labelFr: "Taxes / Assur. / Royalties", labelEn: "Taxes / Ins. / Royalties", value_PHP: taxesInsRoyalties_PHP, color: "#D9923F" },
      { labelFr: "Main-d'œuvre & labo/sup.", labelEn: "Labor, lab & supervision", value_PHP: OLC_PHP + lab_PHP + supervision_PHP + overhead_PHP, color: "#7FB4DE" },
      { labelFr: "Ventes & frais généraux", labelEn: "Selling & general exp.", value_PHP: sellingExpense_PHP + generalExpense_PHP, color: "#4A2410" },
      ...(variableCosts_PHP > 0
        ? [{ labelFr: "Matières & utilités", labelEn: "Feed & utilities", value_PHP: variableCosts_PHP, color: "#3F8F5B" }]
        : []),
    ],
  };
}
