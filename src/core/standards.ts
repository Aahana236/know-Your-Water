import { MetalInfo, MetalStandardLimits, StandardType, HpiClassification } from '../types/water';

/**
 * Water Quality Standards as specified in the HPI methodology notebook:
 *
 * WHO: World Health Organization Guidelines
 * BIS: Bureau of Indian Standards IS 10500:2012 (Default for this project)
 */
export const STANDARDS_WHO: MetalStandardLimits = {
  Pb: 0.01,
  Cd: 0.003,
  Cr: 0.05,
  As: 0.01,
  Fe: 0.3,
  Cu: 2.0,
  Zn: 3.0,
  Ni: 0.07,
  Mn: 0.4,
};

export const STANDARDS_BIS: MetalStandardLimits = {
  Pb: 0.01,
  Cd: 0.003,
  Cr: 0.05,
  As: 0.01,
  Fe: 0.3,
  Cu: 0.05,
  Zn: 5.0,
  Ni: 0.02,
  Mn: 0.1,
};

export const CORE_METALS = ['Cr', 'Mn', 'Fe', 'Ni', 'Cu', 'Zn', 'As', 'Cd', 'Pb'] as const;

export const COLUMN_TO_METAL_MAP: Record<string, string> = {
  Cr_mg_L: 'Cr',
  Mn_mg_L: 'Mn',
  Fe_mg_L: 'Fe',
  Ni_mg_L: 'Ni',
  Cu_mg_L: 'Cu',
  Zn_mg_L: 'Zn',
  As_mg_L: 'As',
  Cd_mg_L: 'Cd',
  Pb_mg_L: 'Pb',
  Se_mg_L: 'Se',
  U_mg_L: 'U',
};

export const METALS_METADATA: Record<string, MetalInfo> = {
  Pb: {
    symbol: 'Pb',
    name: 'Lead',
    atomicNumber: 82,
    bisLimit: 0.01,
    whoLimit: 0.01,
    unit: 'mg/L',
    healthEffects:
      'Neurotoxic; damages brain development in children, causes hypertension, kidney dysfunction, and cognitive impairment.',
    commonSources: 'Leaded pipe plumbing, industrial effluents, battery recycling, urban runoff.',
    remediation: 'Reverse Osmosis (RO), ion exchange, activated carbon filter, coagulation-filtration.',
  },
  Cd: {
    symbol: 'Cd',
    name: 'Cadmium',
    atomicNumber: 48,
    bisLimit: 0.003,
    whoLimit: 0.003,
    unit: 'mg/L',
    healthEffects:
      'Highly cumulative toxin; causes renal damage, bone demineralization (Itai-itai disease), and is classified as a human carcinogen.',
    commonSources: 'Electroplating, nickel-cadmium batteries, phosphate fertilizers, industrial wastewater.',
    remediation: 'Reverse osmosis, chemical precipitation, synthetic zeolite adsorption.',
  },
  Cr: {
    symbol: 'Cr',
    name: 'Chromium',
    atomicNumber: 24,
    bisLimit: 0.05,
    whoLimit: 0.05,
    unit: 'mg/L',
    healthEffects:
      'Hexavalent chromium Cr(VI) is a potent carcinogen; causes skin ulcers, liver damage, and gastrointestinal irritation.',
    commonSources: 'Tanneries, metal finishing, pigment manufacturing, chrome plating.',
    remediation: 'Reduction of Cr(VI) to Cr(III) followed by precipitation, RO, strong-base ion exchange.',
  },
  As: {
    symbol: 'As',
    name: 'Arsenic',
    atomicNumber: 33,
    bisLimit: 0.01,
    whoLimit: 0.01,
    unit: 'mg/L',
    healthEffects:
      'Group 1 carcinogen; chronic exposure causes arsenicosis, skin hyperkeratosis, peripheral neuropathy, and vascular disorders.',
    commonSources: 'Natural geochemical leaching from alluvial aquifers, pesticide residues, mining tailings.',
    remediation: 'Activated alumina adsorption, iron-oxide coated sand, membrane filtration (RO).',
  },
  Fe: {
    symbol: 'Fe',
    name: 'Iron',
    atomicNumber: 26,
    bisLimit: 0.3,
    whoLimit: 0.3,
    unit: 'mg/L',
    healthEffects:
      'Secondary aesthetic parameter; imparts rusty color, metallic taste, stains laundry, can promote iron bacteria biofilm growth.',
    commonSources: 'Geological minerals (siderite, hematite), acid mine drainage, corrosion of cast-iron distribution pipes.',
    remediation: 'Aeration followed by sand filtration, greensand filtration (manganese dioxide), water softening.',
  },
  Cu: {
    symbol: 'Cu',
    name: 'Copper',
    atomicNumber: 29,
    bisLimit: 0.05,
    whoLimit: 2.0,
    unit: 'mg/L',
    healthEffects:
      'Essential nutrient in trace amounts; excessive levels cause acute gastrointestinal distress, nausea, and long-term liver/kidney damage.',
    commonSources: 'Corrosion of household copper plumbing, algicide usage, electrical industrial runoff.',
    remediation: 'Ion exchange, distillation, reverse osmosis, pH adjustment/corrosion control.',
  },
  Zn: {
    symbol: 'Zn',
    name: 'Zinc',
    atomicNumber: 30,
    bisLimit: 5.0,
    whoLimit: 3.0,
    unit: 'mg/L',
    healthEffects:
      'Produces astringent taste, opalescence, and can interfere with copper absorption at elevated levels.',
    commonSources: 'Galvanized iron pipes, brass fixtures, industrial discharges, tire wear dust.',
    remediation: 'Cation exchange water softener, reverse osmosis, hydroxide precipitation.',
  },
  Ni: {
    symbol: 'Ni',
    name: 'Nickel',
    atomicNumber: 28,
    bisLimit: 0.02,
    whoLimit: 0.07,
    unit: 'mg/L',
    healthEffects:
      'Allergenic contact dermatitis ("nickel itch"), respiratory symptoms, potential nephrotoxicity.',
    commonSources: 'Plating works, stainless steel scrap leaching, battery manufacturing.',
    remediation: 'Adsorption, ion exchange, reverse osmosis.',
  },
  Mn: {
    symbol: 'Mn',
    name: 'Manganese',
    atomicNumber: 25,
    bisLimit: 0.1,
    whoLimit: 0.4,
    unit: 'mg/L',
    healthEffects:
      'Neurotoxic in high chronic doses; may affect neurological development in children, causes black turbidity and laundry staining.',
    commonSources: 'Naturally occurring rock minerals, landfill leachate, metallurgical processes.',
    remediation: 'Potassium permanganate oxidation, catalytic media (Birm / Greensand), aeration.',
  },
  Se: {
    symbol: 'Se',
    name: 'Selenium',
    atomicNumber: 34,
    bisLimit: 0.01,
    whoLimit: 0.04,
    unit: 'mg/L',
    healthEffects: 'Selenosis, hair and nail brittleness, peripheral neuropathy.',
    commonSources: 'Agricultural runoff from seleniferous soils, mining, smelting.',
    remediation: 'Activated alumina, reverse osmosis, ion exchange.',
  },
  U: {
    symbol: 'U',
    name: 'Uranium',
    atomicNumber: 92,
    bisLimit: 0.03,
    whoLimit: 0.03,
    unit: 'mg/L',
    healthEffects: 'Chemical nephrotoxicity (kidney toxicity) and radiation hazard at high concentrations.',
    commonSources: 'Granitic bedrock leaching, phosphate fertilizer runoff.',
    remediation: 'Anion exchange resin, reverse osmosis.',
  },
};

/**
 * Returns the standard limits for the given standard type
 */
export function getStandardLimits(standard: StandardType): MetalStandardLimits {
  return standard === 'WHO' ? STANDARDS_WHO : STANDARDS_BIS;
}

/**
 * Computes the unit weight Wi = 1 / Si for each metal
 */
export function getUnitWeights(standard: StandardType): Record<string, number> {
  const limits = getStandardLimits(standard);
  const weights: Record<string, number> = {};
  for (const [metal, limit] of Object.entries(limits)) {
    if (limit && limit > 0) {
      weights[metal] = 1 / limit;
    }
  }
  return weights;
}

/**
 * Classifies HPI score based on standard thresholds:
 * HPI < 15: Excellent / Good (Low Pollution)
 * 15 <= HPI <= 30: Moderately Polluted
 * HPI > 30: Poor / Critical Pollution
 */
export function classifyHpi(hpi: number): HpiClassification {
  if (hpi < 15) {
    return 'Excellent/Good';
  } else if (hpi <= 30) {
    return 'Moderately Polluted';
  } else {
    return 'Poor/Critical';
  }
}

/**
 * Color codes for HPI classifications
 */
export const HPI_COLORS = {
  'Excellent/Good': {
    primary: '#10b981', // green-500
    bg: '#ecfdf5',
    text: '#065f46',
    border: '#a7f3d0',
    label: 'Good / Safe',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  'Moderately Polluted': {
    primary: '#f59e0b', // amber-500
    bg: '#fffbeb',
    text: '#92400e',
    border: '#fde68a',
    label: 'Moderate / Warning',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  'Poor/Critical': {
    primary: '#ef4444', // red-500
    bg: '#fef2f2',
    text: '#991b1b',
    border: '#fecaca',
    label: 'Poor / Critical',
    badge: 'bg-rose-100 text-rose-800 border-rose-300',
  },
};
