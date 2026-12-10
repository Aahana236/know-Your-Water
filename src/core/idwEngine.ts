import {
  CleanedStationData,
  IdwGridData,
  IdwPointResult,
  ProcessedDataset,
  StandardType,
} from '../types/water';
import { METALS_METADATA, classifyHpi } from './standards';

/**
 * Calculates Haversine distance in kilometers between two geographic coordinates
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Performs IDW (Inverse Distance Weighting) spatial interpolation
 * matching Colab notebook Cell 27:
 *
 * def idw_interpolate(x, y, values, xi, yi, power=2):
 *     distances = np.sqrt((x - xi)**2 + (y - yi)**2)
 *     if np.any(distances == 0):
 *         return values[np.argmin(distances)]
 *     weights = 1 / (distances ** power)
 *     return np.sum(weights * values) / np.sum(weights)
 */
export function performIdwQuery(
  latitude: number,
  longitude: number,
  dataset: ProcessedDataset,
  power: number = 2
): IdwPointResult {
  const stations = dataset.stations;
  if (!stations || stations.length === 0) {
    throw new Error('No monitoring stations available in dataset for interpolation.');
  }

  // Find distances to all stations
  let exactMatchStation: CleanedStationData | null = null;
  let nearestStation = stations[0];
  let minDistanceKm = Infinity;

  const stationDistances = stations.map((st) => {
    // Coordinate degree distance
    const degDist = Math.sqrt(
      Math.pow(st.longitude - longitude, 2) + Math.pow(st.latitude - latitude, 2)
    );
    // Real-world km distance
    const distKm = calculateHaversineDistanceKm(
      latitude,
      longitude,
      st.latitude,
      st.longitude
    );

    if (distKm < minDistanceKm) {
      minDistanceKm = distKm;
      nearestStation = st;
    }

    // If within ~50 meters (0.0005 deg), consider it an exact sample location
    if (degDist < 0.0005 || distKm < 0.05) {
      exactMatchStation = st;
    }

    return {
      station: st,
      degDist,
      distKm,
    };
  });

  // Case 1: Exact sample point exists -> Observed / Measured HPI
  if (exactMatchStation) {
    const st = exactMatchStation as CleanedStationData;
    return {
      latitude: st.latitude,
      longitude: st.longitude,
      isMeasured: true,
      stationName: st.location,
      block: st.block,
      hpi: st.hpi,
      classification: st.classification,
      dominantMetal: st.dominantMetal,
      dominantMetalName: st.dominantMetalName,
      nearestStationDistanceKm: 0,
      nearestStationName: st.location,
      confidence: 'High',
      standardUsed: dataset.standard,
      notes: `Observed ground-truth physical water sample verified at station "${st.location}" (${st.block}).`,
    };
  }

  // Case 2: In-between stations -> IDW Estimated HPI
  let weightSum = 0;
  let weightedHpi = 0;

  // We also interpolate metal contributions to estimate the local dominant metal
  const weightedMetalContributions: Record<string, number> = {};

  stationDistances.forEach(({ station, degDist }) => {
    const safeDist = Math.max(degDist, 0.0001);
    const weight = 1 / Math.pow(safeDist, power);

    weightSum += weight;
    weightedHpi += weight * station.hpi;

    Object.entries(station.contributions).forEach(([metal, contrib]) => {
      weightedMetalContributions[metal] =
        (weightedMetalContributions[metal] || 0) + weight * contrib;
    });
  });

  const estimatedHpi = weightedHpi / (weightSum > 0 ? weightSum : 1);

  // Find estimated dominant metal
  let dominantMetal = nearestStation.dominantMetal;
  let maxWeightContrib = -1;
  Object.entries(weightedMetalContributions).forEach(([metal, weightedVal]) => {
    if (weightedVal > maxWeightContrib) {
      maxWeightContrib = weightedVal;
      dominantMetal = metal;
    }
  });

  // Determine estimation confidence based on proximity to nearest station
  let confidence: 'High' | 'Medium' | 'Low' = 'High';
  if (minDistanceKm > 8) {
    confidence = 'Low';
  } else if (minDistanceKm > 3.5) {
    confidence = 'Medium';
  }

  return {
    latitude,
    longitude,
    isMeasured: false,
    hpi: estimatedHpi,
    classification: classifyHpi(estimatedHpi),
    dominantMetal,
    dominantMetalName: METALS_METADATA[dominantMetal]?.name || dominantMetal,
    nearestStationDistanceKm: minDistanceKm,
    nearestStationName: `${nearestStation.location} (${nearestStation.block})`,
    confidence,
    standardUsed: dataset.standard,
    notes: `IDW Geostatistical Spatial Interpolation (p=${power}) calculated using ${stations.length} surrounding monitoring stations. Nearest physical station is ${nearestStation.location} located ${minDistanceKm.toFixed(2)} km away.`,
  };
}

/**
 * Computes a 2D regular grid of IDW HPI values across the dataset bounds
 * for rendering the continuous pollution heatmap surface.
 */
export function generateIdwGrid(
  dataset: ProcessedDataset,
  resolution: number = 40,
  power: number = 2
): IdwGridData {
  const { minLon, maxLon, minLat, maxLat } = dataset.bounds;
  const lonPadding = Math.max((maxLon - minLon) * 0.15, 0.02);
  const latPadding = Math.max((maxLat - minLat) * 0.15, 0.02);

  const startLon = minLon - lonPadding;
  const endLon = maxLon + lonPadding;
  const startLat = minLat - latPadding;
  const endLat = maxLat + latPadding;

  const lonStep = (endLon - startLon) / (resolution - 1);
  const latStep = (endLat - startLat) / (resolution - 1);

  const lonCoords: number[] = [];
  const latCoords: number[] = [];

  for (let i = 0; i < resolution; i++) {
    lonCoords.push(startLon + i * lonStep);
    latCoords.push(startLat + i * latStep);
  }

  const stations = dataset.stations;
  const hpiGrid: number[][] = [];
  const dominantGrid: string[][] = [];

  for (let r = 0; r < resolution; r++) {
    const lat = latCoords[r];
    const rowHpis: number[] = [];
    const rowDoms: string[] = [];

    for (let c = 0; c < resolution; c++) {
      const lon = lonCoords[c];

      // Quick IDW point calculation
      let exactHpi: number | null = null;
      let exactDom: string = 'Cd';

      let sumWeights = 0;
      let sumWeightedHpi = 0;
      const metalContribs: Record<string, number> = {};

      for (let s = 0; s < stations.length; s++) {
        const st = stations[s];
        const distSq =
          Math.pow(st.longitude - lon, 2) + Math.pow(st.latitude - lat, 2);

        if (distSq < 0.0000002) {
          exactHpi = st.hpi;
          exactDom = st.dominantMetal;
          break;
        }

        const dist = Math.sqrt(distSq);
        const w = 1 / Math.pow(dist, power);
        sumWeights += w;
        sumWeightedHpi += w * st.hpi;

        Object.entries(st.contributions).forEach(([m, val]) => {
          metalContribs[m] = (metalContribs[m] || 0) + w * val;
        });
      }

      if (exactHpi !== null) {
        rowHpis.push(exactHpi);
        rowDoms.push(exactDom);
      } else {
        const estHpi = sumWeightedHpi / (sumWeights > 0 ? sumWeights : 1);
        rowHpis.push(estHpi);

        let topMetal = 'Cd';
        let maxVal = -1;
        Object.entries(metalContribs).forEach(([m, val]) => {
          if (val > maxVal) {
            maxVal = val;
            topMetal = m;
          }
        });
        rowDoms.push(topMetal);
      }
    }

    hpiGrid.push(rowHpis);
    dominantGrid.push(rowDoms);
  }

  return {
    lonCoords,
    latCoords,
    hpiGrid,
    dominantGrid,
    bounds: {
      minLon: startLon,
      maxLon: endLon,
      minLat: startLat,
      maxLat: endLat,
    },
    gridResolution: resolution,
  };
}

/**
 * Returns color on the HPI continuous gradient (Green -> Yellow -> Orange -> Crimson)
 * Thresholds: < 15 Good, 15-30 Moderate, > 30 Poor.
 */
export function getHpiHeatmapColor(
  hpi: number,
  alpha: number = 0.6
): string {
  // Normalize roughly 0 to 40
  if (hpi <= 15) {
    // 0 -> 15 (Emerald Green to Yellow-Green)
    const t = Math.max(0, hpi / 15);
    const r = Math.round(16 + t * (234 - 16));
    const g = Math.round(185 + t * (179 - 185));
    const b = Math.round(129 + t * (8 - 129));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } else if (hpi <= 30) {
    // 15 -> 30 (Yellow to Amber / Orange)
    const t = (hpi - 15) / 15;
    const r = Math.round(234 + t * (249 - 234));
    const g = Math.round(179 + t * (115 - 179));
    const b = Math.round(8 + t * (22 - 8));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } else {
    // 30 -> 50+ (Orange to Crimson Red)
    const t = Math.min(1, (hpi - 30) / 20);
    const r = Math.round(249 + t * (225 - 249));
    const g = Math.round(115 - t * 86);
    const b = Math.round(22 + t * (7 - 22));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
