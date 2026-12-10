export type StandardType = 'BIS' | 'WHO';

export type HpiClassification = 'Excellent/Good' | 'Moderately Polluted' | 'Poor/Critical';

export interface MetalStandardLimits {
  [key: string]: number | undefined;
  Pb: number; // Lead (mg/L)
  Cd: number; // Cadmium (mg/L)
  Cr: number; // Chromium (mg/L)
  As: number; // Arsenic (mg/L)
  Fe: number; // Iron (mg/L)
  Cu: number; // Copper (mg/L)
  Zn: number; // Zinc (mg/L)
  Ni: number; // Nickel (mg/L)
  Mn: number; // Manganese (mg/L)
  Se?: number; // Selenium (mg/L)
  U?: number; // Uranium (mg/L)
}

export interface MetalInfo {
  symbol: string;
  name: string;
  bisLimit: number; // mg/L
  whoLimit: number; // mg/L
  unit: string;
  healthEffects: string;
  commonSources: string;
  remediation: string;
  atomicNumber: number;
}

export interface RawStationRow {
  [key: string]: string | number | undefined | null;
}

export interface CleanedStationData {
  id: string;
  index: number;
  longitude: number;
  latitude: number;
  block: string;
  location: string;
  // Raw and cleaned concentrations in mg/L
  Cr_mg_L: number;
  Mn_mg_L: number;
  Fe_mg_L: number;
  Ni_mg_L: number;
  Cu_mg_L: number;
  Zn_mg_L: number;
  As_mg_L: number;
  Cd_mg_L: number;
  Pb_mg_L: number;
  Se_mg_L?: number;
  U_mg_L?: number;
  // Computed values
  hpi: number;
  classification: HpiClassification;
  dominantMetal: string;
  dominantMetalName: string;
  dominantContribution: number;
  contributions: Record<string, number>;
  subIndices: Record<string, number>;
  hpiByStandard: {
    BIS: {
      hpi: number;
      classification: HpiClassification;
      dominantMetal: string;
    };
    WHO: {
      hpi: number;
      classification: HpiClassification;
      dominantMetal: string;
    };
  };
}

export interface DatasetValidationReport {
  isValid: boolean;
  totalRows: number;
  validRows: number;
  columnsFound: string[];
  missingColumns: string[];
  bdlReplacements: Array<{
    column: string;
    replacedCount: number;
    proxyValue: number;
    rule: string;
  }>;
  unitConversions: Array<{
    originalColumn: string;
    targetColumn: string;
    conversionFactor: number;
  }>;
  sanityCheckNotes: Array<{
    column: string;
    negatives: number;
    outliers50x: number;
    threshold50x: number;
    status: 'pass' | 'warning' | 'alert';
    message: string;
  }>;
  unnamedLocationCount: number;
  warnings: string[];
  errors: string[];
}

export interface DatasetStatistics {
  count: number;
  meanHpi: number;
  stdHpi: number;
  minHpi: number;
  maxHpi: number;
  medianHpi: number;
  p25Hpi: number;
  p75Hpi: number;
  goodCount: number;
  moderateCount: number;
  poorCount: number;
  dominantMetalCounts: Record<string, number>;
  metalsSummary: Record<
    string,
    {
      mean: number;
      std: number;
      min: number;
      p25: number;
      median: number;
      p75: number;
      max: number;
      unit: string;
    }
  >;
}

export interface ProcessedDataset {
  filename: string;
  uploadDate: string;
  standard: StandardType;
  stations: CleanedStationData[];
  validationReport: DatasetValidationReport;
  stats: DatasetStatistics;
  bounds: {
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
    centerLon: number;
    centerLat: number;
  };
}

export interface IdwPointResult {
  latitude: number;
  longitude: number;
  isMeasured: boolean;
  stationName?: string;
  block?: string;
  hpi: number;
  classification: HpiClassification;
  dominantMetal: string;
  dominantMetalName: string;
  nearestStationDistanceKm: number;
  nearestStationName: string;
  confidence: 'High' | 'Medium' | 'Low';
  standardUsed: StandardType;
  notes: string;
}

export interface IdwGridData {
  lonCoords: number[];
  latCoords: number[];
  hpiGrid: number[][]; // [latIndex][lonIndex]
  dominantGrid: string[][];
  bounds: {
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
  };
  gridResolution: number;
}
