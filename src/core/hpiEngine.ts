import {
  CleanedStationData,
  DatasetStatistics,
  DatasetValidationReport,
  ProcessedDataset,
  RawStationRow,
  StandardType,
} from '../types/water';
import {
  COLUMN_TO_METAL_MAP,
  CORE_METALS,
  METALS_METADATA,
  classifyHpi,
  getStandardLimits,
  getUnitWeights,
} from './standards';

/**
 * Calculates HPI (Heavy Metal Pollution Index) and dominant metal
 * exactly following the Google Colab Notebook methodology (Cells 12, 19).
 *
 * Qi = (|Mi| / Si) * 100
 * Wi = 1 / Si
 * Weighted Sum = sum(Wi * Qi)
 * Total Weight = sum(Wi)
 * HPI = Weighted Sum / Total Weight
 * Dominant Metal = metal with maximum (Wi * Qi)
 */
export function calculateHpiForConcentrations(
  concentrations: Record<string, number | null | undefined>,
  standard: StandardType
): {
  hpi: number;
  dominantMetal: string;
  dominantContribution: number;
  contributions: Record<string, number>;
  subIndices: Record<string, number>;
} {
  const limits = getStandardLimits(standard);
  let weightedSum = 0;
  let weightTotal = 0;
  const contributions: Record<string, number> = {};
  const subIndices: Record<string, number> = {};

  for (const [metal, Mi] of Object.entries(concentrations)) {
    if (Mi === null || Mi === undefined || isNaN(Mi) || !(metal in limits)) {
      continue;
    }
    const Si = limits[metal];
    if (!Si || Si <= 0) continue;

    // Sub-index Qi
    const Qi = (Math.abs(Mi) / Si) * 100;
    // Unit weight Wi
    const Wi = 1 / Si;

    const term = Wi * Qi;
    weightedSum += term;
    weightTotal += Wi;
    contributions[metal] = term;
    subIndices[metal] = Qi;
  }

  if (weightTotal === 0) {
    return {
      hpi: 0,
      dominantMetal: 'None',
      dominantContribution: 0,
      contributions: {},
      subIndices: {},
    };
  }

  const hpi = weightedSum / weightTotal;

  // Find dominant metal (highest Wi * Qi contribution)
  let dominantMetal = 'None';
  let maxContribution = -1;
  for (const [metal, contrib] of Object.entries(contributions)) {
    if (contrib > maxContribution) {
      maxContribution = contrib;
      dominantMetal = metal;
    }
  }

  return {
    hpi,
    dominantMetal,
    dominantContribution: maxContribution,
    contributions,
    subIndices,
  };
}

/**
 * Parses and processes raw dataset rows according to the Colab pipeline:
 * 1. Column detection & validation
 * 2. Location name imputation (block + ' (unnamed station)')
 * 3. Unit conversion (_ug_L -> _mg_L)
 * 4. BDL detection & replacement with min_detected / 2 (or 0.0005 fallback)
 * 5. Sanity checks (negatives, >50x limits)
 * 6. Dual HPI calculation (BIS & WHO)
 */

/**
 * Normalizes common real-world CSV column names into the canonical names used
 * by the existing HPI pipeline. This is only a schema/column-name layer; it
 * does not change BDL handling, unit conversion, validation, or HPI formulas.
 */
function normalizeColumnName(column: string): string {
  const raw = column.trim();
  const normalized = raw
    .toLowerCase()
    .replace(/[µμ]/g, 'u')
    .replace(/[°º]/g, '')
    .replace(/[()\[\]{}]/g, ' ')
    .replace(/[\-\/]/g, ' ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const unit = /(^|\s)(ug|µg|microgram|micrograms)(\s|$)/i.test(normalized)
    ? 'ug'
    : /(^|\s)(mg|milligram|milligrams)(\s|$)/i.test(normalized)
      ? 'mg'
      : 'mg';

  const metalAliases: Array<[string, string]> = [
    ['chromium', 'Cr'], ['cr', 'Cr'],
    ['manganese', 'Mn'], ['mn', 'Mn'],
    ['selenium', 'Se'], ['se', 'Se'],
    ['cadmium', 'Cd'], ['cd', 'Cd'],
    ['arsenic', 'As'], ['as', 'As'],
    ['mercury', 'Hg'], ['hg', 'Hg'],
    ['nickel', 'Ni'], ['ni', 'Ni'],
    ['copper', 'Cu'], ['cu', 'Cu'],
    ['manganese', 'Mn'], ['mn', 'Mn'],
    ['iron', 'Fe'], ['fe', 'Fe'],
    ['zinc', 'Zn'], ['zn', 'Zn'],
    ['lead', 'Pb'], ['pb', 'Pb'],
    ['uranium', 'U'],
  ];

  for (const [alias, metal] of metalAliases) {
    const pattern = new RegExp(`(^|\\s)${alias}(\\s|$)`, 'i');
    if (pattern.test(normalized)) return `${metal}_${unit}_L`;
  }

  // Single-letter U is only accepted when the whole column is the symbol or
  // an explicit uranium measurement column, avoiding accidental matches.
  if (/^(u)(\s|$)/i.test(normalized) || /\buranium\b/i.test(normalized)) {
    return `U_${unit}_L`;
  }

  const compact = normalized.replace(/[^a-z0-9]+/g, '');
  if (/^(latitude|lat|ycoord|ycoordinate|y)$/.test(compact)) return 'latitude';
  if (/^(longitude|lon|long|lng|xcoord|xcoordinate|x)$/.test(compact)) return 'longitude';
  if (/^(location|station|site|samplelocation|stationname|sitename)$/.test(compact)) return 'location';
  if (/^(block|district|zone|area|region)$/.test(compact)) return 'block';

  return raw;
}

function normalizeRawRows(rawRows: RawStationRow[]): { rows: RawStationRow[]; originalColumns: string[] } {
  const originalColumns = Array.from(new Set(rawRows.flatMap((row) => Object.keys(row))));
  const rows = rawRows.map((row) => {
    const normalized: RawStationRow = {};
    for (const [column, value] of Object.entries(row)) {
      const target = normalizeColumnName(column);
      // Prefer the first non-empty value if two aliases map to the same canonical field.
      if (normalized[target] === undefined || normalized[target] === null || String(normalized[target]).trim() === '') {
        normalized[target] = value;
      }
    }
    return normalized;
  });
  return { rows, originalColumns };
}

export function processRawWaterDataset(
  rawRows: RawStationRow[],
  filename: string,
  selectedStandard: StandardType = 'BIS'
): ProcessedDataset {
  if (!rawRows || rawRows.length === 0) {
    throw new Error('Dataset contains no rows or is empty.');
  }

  // Normalize common CSV schemas before entering the existing pipeline.
  // The calculation/cleaning methodology below remains unchanged.
  const normalized = normalizeRawRows(rawRows);
  rawRows = normalized.rows;

  // Detect columns
  const firstRow = rawRows[0];
  const columnsFound = Object.keys(firstRow);

  // Check required coordinate columns
  const lonCol = columnsFound.find((c) =>
    /^(longitude|lon|long|lng|x_coord|x)$/i.test(c.trim())
  );
  const latCol = columnsFound.find((c) =>
    /^(latitude|lat|y_coord|y)$/i.test(c.trim())
  );
  const locationCol = columnsFound.find((c) =>
    /^(location|station|site|sample_location|station_name)$/i.test(c.trim())
  );
  const blockCol = columnsFound.find((c) =>
    /^(block|district|zone|area|region)$/i.test(c.trim())
  );

  const missingColumns: string[] = [];
  if (!lonCol) missingColumns.push('longitude');
  if (!latCol) missingColumns.push('latitude');

  const warnings: string[] = [];
  const errors: string[] = [];

  if (missingColumns.length > 0) {
    errors.push(`Missing mandatory spatial coordinate column(s): ${missingColumns.join(', ')}.`);
  }

  // Identify metal columns (both _mg_L and _ug_L)
  const unitConversions: Array<{
    originalColumn: string;
    targetColumn: string;
    conversionFactor: number;
  }> = [];

  // Track raw values for BDL processing
  const intermediateValues: Array<{
    rowIndex: number;
    raw: RawStationRow;
    lon: number;
    lat: number;
    block: string;
    location: string;
    metals: Record<string, string | number | null>;
  }> = [];

  let unnamedLocationCount = 0;

  rawRows.forEach((row, idx) => {
    const rawLon = lonCol ? row[lonCol] : undefined;
    const rawLat = latCol ? row[latCol] : undefined;

    const lon = parseFloat(String(rawLon ?? ''));
    const lat = parseFloat(String(rawLat ?? ''));

    if (isNaN(lon) || isNaN(lat)) {
      warnings.push(`Row ${idx + 1} has invalid or missing coordinates (lon: ${rawLon}, lat: ${rawLat}).`);
      return;
    }

    const block = String((blockCol && row[blockCol]) || 'Unassigned Zone').trim();
    let location = locationCol && row[locationCol] ? String(row[locationCol]).trim() : '';

    if (!location || location.toLowerCase() === 'nan' || location.toLowerCase() === 'null') {
      location = `${block} (unnamed station)`;
      unnamedLocationCount++;
    }

    const metals: Record<string, string | number | null> = {};

    // Loop through columns and identify metals
    for (const col of columnsFound) {
      const colTrimmed = col.trim();
      const val = row[col];

      // Check _ug_L columns
      if (/_ug_L$/i.test(colTrimmed)) {
        const metalBase = colTrimmed.replace(/_ug_L$/i, '');
        const targetCol = `${metalBase}_mg_L`;
        metals[colTrimmed] = val as string | number;

        if (!unitConversions.some((u) => u.originalColumn === colTrimmed)) {
          unitConversions.push({
            originalColumn: colTrimmed,
            targetColumn: targetCol,
            conversionFactor: 0.001,
          });
        }
      } else if (/_mg_L$/i.test(colTrimmed)) {
        metals[colTrimmed] = val as string | number;
      } else {
        // Direct metal names e.g., 'As', 'Pb', 'Fe'
        const matchedMetal = CORE_METALS.find(
          (m) => m.toLowerCase() === colTrimmed.toLowerCase()
        );
        if (matchedMetal) {
          metals[`${matchedMetal}_mg_L`] = val as string | number;
        }
      }
    }

    intermediateValues.push({
      rowIndex: idx,
      raw: row,
      lon,
      lat,
      block,
      location,
      metals,
    });
  });

  if (intermediateValues.length === 0) {
    throw new Error('No valid station records found with numeric latitude and longitude coordinates.');
  }

  // BDL Handling across all metal columns
  // Rule from notebook:
  // For each column, if val is 'BDL', find min numeric value / 2, or fallback 0.0005 if all values are BDL
  const bdlReplacements: Array<{
    column: string;
    replacedCount: number;
    proxyValue: number;
    rule: string;
  }> = [];

  const metalColumnKeys = new Set<string>();
  intermediateValues.forEach((item) => {
    Object.keys(item.metals).forEach((k) => metalColumnKeys.add(k));
  });

  const bdlProxies: Record<string, number> = {};

  metalColumnKeys.forEach((colKey) => {
    let bdlCount = 0;
    const numericVals: number[] = [];

    intermediateValues.forEach((item) => {
      const rawVal = item.metals[colKey];
      if (rawVal === null || rawVal === undefined) return;

      const strVal = String(rawVal).trim().toUpperCase();
      if (strVal === 'BDL' || strVal === '<BDL' || strVal === '<DL' || strVal === 'ND') {
        bdlCount++;
      } else {
        const num = parseFloat(strVal);
        if (!isNaN(num) && num > 0) {
          numericVals.push(num);
        }
      }
    });

    if (bdlCount > 0) {
      let proxyValue = 0.0005;
      let rule = 'Fallback proxy (all values BDL)';
      if (numericVals.length > 0) {
        const minDetected = Math.min(...numericVals);
        proxyValue = minDetected / 2;
        rule = `Minimum detected value (${minDetected}) / 2`;
      }

      bdlProxies[colKey] = proxyValue;
      bdlReplacements.push({
        column: colKey,
        replacedCount: bdlCount,
        proxyValue,
        rule,
      });
    }
  });

  // Convert and clean records into CleanedStationData
  const cleanedStations: CleanedStationData[] = [];

  intermediateValues.forEach((item, idx) => {
    const concMgL: Record<string, number> = {
      Cr: 0.0005,
      Mn: 0,
      Fe: 0,
      Ni: 0.0015,
      Cu: 0,
      Zn: 0,
      As: 0,
      Cd: 0,
      Pb: 0,
      Se: 0,
      U: 0,
    };

    // Helper to extract numeric value with BDL and unit handling
    const getVal = (metal: string): number | null => {
      const mgCol = `${metal}_mg_L`;
      const ugCol = `${metal}_ug_L`;

      // Check mg_L first
      if (mgCol in item.metals) {
        const raw = item.metals[mgCol];
        if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
          const s = String(raw).trim().toUpperCase();
          if (s === 'BDL' || s === '<BDL' || s === '<DL' || s === 'ND') {
            return bdlProxies[mgCol] ?? (metal === 'Cr' ? 0.0005 : metal === 'Ni' ? 0.0015 : 0.0005);
          }
          const num = parseFloat(s);
          if (!isNaN(num)) return num;
        }
      }

      // Check ug_L and convert to mg_L (/ 1000)
      if (ugCol in item.metals) {
        const raw = item.metals[ugCol];
        if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
          const s = String(raw).trim().toUpperCase();
          if (s === 'BDL' || s === '<BDL' || s === '<DL' || s === 'ND') {
            const proxy = bdlProxies[ugCol] ?? 0.001;
            return proxy / 1000.0;
          }
          const num = parseFloat(s);
          if (!isNaN(num)) return num / 1000.0;
        }
      }

      // Direct metal name
      if (metal in item.metals) {
        const raw = item.metals[metal];
        if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
          const num = parseFloat(String(raw));
          if (!isNaN(num)) return num;
        }
      }

      return null;
    };

    const concForHpi: Record<string, number | null> = {};

    // Populate all core metals
    CORE_METALS.forEach((m) => {
      const v = getVal(m);
      if (v !== null) {
        concMgL[m] = v;
        concForHpi[m] = v;
      } else {
        concMgL[m] = 0;
        // Do not invent missing value for HPI calculation
        warnings.push(`Station #${idx + 1} (${item.location}): ${m} measurement is missing. In accordance with data integrity principles, no value was fabricated; this parameter was omitted from summation.`);
      }
    });

    const seVal = getVal('Se');
    if (seVal !== null) concMgL.Se = seVal;
    const uVal = getVal('U');
    if (uVal !== null) concMgL.U = uVal;

    // Dual HPI Calculation for both BIS and WHO using only valid measurements
    const hpiBis = calculateHpiForConcentrations(concForHpi, 'BIS');
    const hpiWho = calculateHpiForConcentrations(concForHpi, 'WHO');

    const activeHpi = selectedStandard === 'WHO' ? hpiWho : hpiBis;

    const stationRecord: CleanedStationData = {
      id: `station_${idx + 1}_${item.lon.toFixed(3)}_${item.lat.toFixed(3)}`,
      index: idx,
      longitude: item.lon,
      latitude: item.lat,
      block: item.block,
      location: item.location,
      Cr_mg_L: concMgL.Cr,
      Mn_mg_L: concMgL.Mn,
      Fe_mg_L: concMgL.Fe,
      Ni_mg_L: concMgL.Ni,
      Cu_mg_L: concMgL.Cu,
      Zn_mg_L: concMgL.Zn,
      As_mg_L: concMgL.As,
      Cd_mg_L: concMgL.Cd,
      Pb_mg_L: concMgL.Pb,
      Se_mg_L: concMgL.Se,
      U_mg_L: concMgL.U,
      hpi: activeHpi.hpi,
      classification: classifyHpi(activeHpi.hpi),
      dominantMetal: activeHpi.dominantMetal,
      dominantMetalName: METALS_METADATA[activeHpi.dominantMetal]?.name || activeHpi.dominantMetal,
      dominantContribution: activeHpi.dominantContribution,
      contributions: activeHpi.contributions,
      subIndices: activeHpi.subIndices,
      hpiByStandard: {
        BIS: {
          hpi: hpiBis.hpi,
          classification: classifyHpi(hpiBis.hpi),
          dominantMetal: hpiBis.dominantMetal,
        },
        WHO: {
          hpi: hpiWho.hpi,
          classification: classifyHpi(hpiWho.hpi),
          dominantMetal: hpiWho.dominantMetal,
        },
      },
    };

    cleanedStations.push(stationRecord);
  });

  // Run Sanity / QA Checks
  const sanityCheckNotes: DatasetValidationReport['sanityCheckNotes'] = [];
  const currentLimits = getStandardLimits(selectedStandard);

  CORE_METALS.forEach((metal) => {
    const colKey = `${metal}_mg_L`;
    const limit = currentLimits[metal] || 0.1;
    const threshold50x = 50 * limit;

    let negativeCount = 0;
    let outlierCount = 0;

    cleanedStations.forEach((st) => {
      const val = (st as unknown as Record<string, number>)[colKey];
      if (val < 0) negativeCount++;
      if (val > threshold50x) outlierCount++;
    });

    const status =
      negativeCount > 0 ? 'alert' : outlierCount > 0 ? 'warning' : 'pass';
    const message =
      negativeCount > 0
        ? `Found ${negativeCount} negative concentration value(s).`
        : outlierCount > 0
        ? `Found ${outlierCount} value(s) exceeding 50x standard limit (${threshold50x.toFixed(3)} mg/L).`
        : `All values non-negative and within 50x limit (${threshold50x.toFixed(3)} mg/L).`;

    sanityCheckNotes.push({
      column: colKey,
      negatives: negativeCount,
      outliers50x: outlierCount,
      threshold50x,
      status,
      message,
    });
  });

  // Calculate Spatial Bounding Box
  const lons = cleanedStations.map((s) => s.longitude);
  const lats = cleanedStations.map((s) => s.latitude);

  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  const bounds = {
    minLon,
    maxLon,
    minLat,
    maxLat,
    centerLon: (minLon + maxLon) / 2,
    centerLat: (minLat + maxLat) / 2,
  };

  // Compile Dataset Summary Statistics
  const stats = calculateDatasetStatistics(cleanedStations, selectedStandard);

  const normalizedColumns = normalized.originalColumns.filter((column) => normalizeColumnName(column) !== column.trim());
  if (normalizedColumns.length > 0) {
    warnings.push(`Recognized and normalized ${normalizedColumns.length} non-canonical column name(s): ${normalizedColumns.join(', ')}.`);
  }

  const validationReport: DatasetValidationReport = {
    isValid: errors.length === 0,
    totalRows: rawRows.length,
    validRows: cleanedStations.length,
    columnsFound: normalized.originalColumns,
    missingColumns,
    bdlReplacements,
    unitConversions,
    sanityCheckNotes,
    unnamedLocationCount,
    warnings,
    errors,
  };

  return {
    filename,
    uploadDate: new Date().toISOString(),
    standard: selectedStandard,
    stations: cleanedStations,
    validationReport,
    stats,
    bounds,
  };
}

/**
 * Recalculates HPI values for an already processed dataset when the user
 * toggles between BIS and WHO standards without altering raw cleaned values.
 */
export function recalculateDatasetStandard(
  dataset: ProcessedDataset,
  newStandard: StandardType
): ProcessedDataset {
  const updatedStations: CleanedStationData[] = dataset.stations.map((st) => {
    const targetHpi = st.hpiByStandard[newStandard];
    const concMgL: Record<string, number> = {
      Cr: st.Cr_mg_L,
      Mn: st.Mn_mg_L,
      Fe: st.Fe_mg_L,
      Ni: st.Ni_mg_L,
      Cu: st.Cu_mg_L,
      Zn: st.Zn_mg_L,
      As: st.As_mg_L,
      Cd: st.Cd_mg_L,
      Pb: st.Pb_mg_L,
      Se: st.Se_mg_L ?? 0,
      U: st.U_mg_L ?? 0,
    };

    const calculated = calculateHpiForConcentrations(concMgL, newStandard);

    return {
      ...st,
      hpi: calculated.hpi,
      classification: classifyHpi(calculated.hpi),
      dominantMetal: calculated.dominantMetal,
      dominantMetalName: METALS_METADATA[calculated.dominantMetal]?.name || calculated.dominantMetal,
      dominantContribution: calculated.dominantContribution,
      contributions: calculated.contributions,
      subIndices: calculated.subIndices,
    };
  });

  const stats = calculateDatasetStatistics(updatedStations, newStandard);

  return {
    ...dataset,
    standard: newStandard,
    stations: updatedStations,
    stats,
  };
}

/**
 * Calculates descriptive statistics (mean, std, min, 25%, 50%, 75%, max)
 * matching pandas describe() output in Colab notebook Cell 25.
 */
export function calculateDatasetStatistics(
  stations: CleanedStationData[],
  standard: StandardType
): DatasetStatistics {
  const n = stations.length;
  if (n === 0) {
    return {
      count: 0,
      meanHpi: 0,
      stdHpi: 0,
      minHpi: 0,
      maxHpi: 0,
      medianHpi: 0,
      p25Hpi: 0,
      p75Hpi: 0,
      goodCount: 0,
      moderateCount: 0,
      poorCount: 0,
      dominantMetalCounts: {},
      metalsSummary: {},
    };
  }

  const hpis = stations.map((s) => s.hpi).sort((a, b) => a - b);
  const meanHpi = hpis.reduce((acc, v) => acc + v, 0) / n;
  const variance = hpis.reduce((acc, v) => acc + Math.pow(v - meanHpi, 2), 0) / (n > 1 ? n - 1 : 1);
  const stdHpi = Math.sqrt(variance);

  const getPercentile = (sortedArr: number[], p: number) => {
    const index = (p / 100) * (sortedArr.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index - lower;
    return sortedArr[lower] * (1 - weight) + sortedArr[upper] * weight;
  };

  const minHpi = hpis[0];
  const maxHpi = hpis[n - 1];
  const medianHpi = getPercentile(hpis, 50);
  const p25Hpi = getPercentile(hpis, 25);
  const p75Hpi = getPercentile(hpis, 75);

  let goodCount = 0;
  let moderateCount = 0;
  let poorCount = 0;
  const dominantMetalCounts: Record<string, number> = {};

  stations.forEach((s) => {
    if (s.classification === 'Excellent/Good') goodCount++;
    else if (s.classification === 'Moderately Polluted') moderateCount++;
    else poorCount++;

    const dom = s.dominantMetal;
    dominantMetalCounts[dom] = (dominantMetalCounts[dom] || 0) + 1;
  });

  // Calculate descriptive stats for each heavy metal
  const metalsSummary: DatasetStatistics['metalsSummary'] = {};
  const metalKeys = ['Cr_mg_L', 'Mn_mg_L', 'Fe_mg_L', 'Ni_mg_L', 'Cu_mg_L', 'Zn_mg_L', 'As_mg_L', 'Cd_mg_L', 'Pb_mg_L'];

  metalKeys.forEach((key) => {
    const vals = stations
      .map((s) => (s as unknown as Record<string, number>)[key])
      .filter((v) => v !== undefined && !isNaN(v))
      .sort((a, b) => a - b);

    if (vals.length > 0) {
      const metalMean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const metalVar =
        vals.reduce((a, b) => a + Math.pow(b - metalMean, 2), 0) /
        (vals.length > 1 ? vals.length - 1 : 1);
      const metalStd = Math.sqrt(metalVar);

      metalsSummary[key] = {
        mean: metalMean,
        std: metalStd,
        min: vals[0],
        p25: getPercentile(vals, 25),
        median: getPercentile(vals, 50),
        p75: getPercentile(vals, 75),
        max: vals[vals.length - 1],
        unit: 'mg/L',
      };
    }
  });

  return {
    count: n,
    meanHpi,
    stdHpi,
    minHpi,
    maxHpi,
    medianHpi,
    p25Hpi,
    p75Hpi,
    goodCount,
    moderateCount,
    poorCount,
    dominantMetalCounts,
    metalsSummary,
  };
}
