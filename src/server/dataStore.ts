import { getMongoDb } from './mongo';
import { CleanedStationData, ProcessedDataset, StandardType } from '../types/water';
import { calculateDatasetStatistics, recalculateDatasetStandard } from '../core/hpiEngine';

interface MongoWaterSample extends CleanedStationData {
  stationKey: string;
  updatedAt: Date;
}

function stationKey(station: CleanedStationData): string {
  const location = station.location.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${station.latitude.toFixed(6)}|${station.longitude.toFixed(6)}|${location}`;
}

async function loadStationsFromMongo(): Promise<CleanedStationData[]> {
  const db = await getMongoDb();
  const collection = db.collection<MongoWaterSample>('water_samples');

  const documents = await collection
    .find({})
    .project({ _id: 0, stationKey: 0, updatedAt: 0 })
    .toArray();

  return documents as CleanedStationData[];
}

export async function addStationsToPublicStore(
  stations: CleanedStationData[]
): Promise<ProcessedDataset> {
  const db = await getMongoDb();
  const collection = db.collection<MongoWaterSample>('water_samples');

  if (stations.length > 0) {
    await collection.bulkWrite(
      stations.map((station) => ({
        updateOne: {
          filter: {
            stationKey: stationKey(station),
          },
          update: {
            $set: {
              ...station,
              stationKey: stationKey(station),
              updatedAt: new Date(),
            },
          },
          upsert: true,
        },
      }))
    );
  }

  const allStations = await loadStationsFromMongo();

  const indexedStations = allStations.map((station, index) => ({
    ...station,
    index,
  }));

  return buildPublicDataset(
    indexedStations,
    'Central Public Water Observations',
    'BIS'
  );
}

export async function getPublicDataset(
  standard: StandardType = 'BIS'
): Promise<ProcessedDataset | null> {
  const stations = await loadStationsFromMongo();

  if (stations.length === 0) {
    return null;
  }

  const indexedStations = stations.map((station, index) => ({
    ...station,
    index,
  }));

  return buildPublicDataset(
    indexedStations,
    'Central Public Water Observations',
    standard
  );
}

export async function clearPublicStore(): Promise<void> {
  const db = await getMongoDb();
  const collection = db.collection<MongoWaterSample>('water_samples');

  await collection.deleteMany({});
}




export function buildPublicDataset(
  stations: CleanedStationData[],
  filename: string,
  standard: StandardType
): ProcessedDataset {
  const base: ProcessedDataset = {
    filename,
    uploadDate: new Date().toISOString(),
    standard: 'BIS',
    stations,
    validationReport: {
      isValid: true,
      totalRows: stations.length,
      validRows: stations.length,
      columnsFound: [],
      missingColumns: [],
      bdlReplacements: [],
      unitConversions: [],
      sanityCheckNotes: [],
      unnamedLocationCount: 0,
      warnings: [],
      errors: [],
    },
    stats: calculateDatasetStatistics(stations, 'BIS'),
    bounds: calculateBounds(stations),
  };

  return recalculateDatasetStandard(base, standard);
}

function calculateBounds(stations: CleanedStationData[]): ProcessedDataset['bounds'] {
  const lons = stations.map((s) => s.longitude);
  const lats = stations.map((s) => s.latitude);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  return {
    minLon,
    maxLon,
    minLat,
    maxLat,
    centerLon: (minLon + maxLon) / 2,
    centerLat: (minLat + maxLat) / 2,
  };
}
