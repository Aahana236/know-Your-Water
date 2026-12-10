import { getMongoDb } from './mongo';
import express, { Request, Response } from 'express';
import Papa from 'papaparse';
import {
  processRawWaterDataset,
  recalculateDatasetStandard,
} from '../core/hpiEngine';
import { performIdwQuery, generateIdwGrid } from '../core/idwEngine';
import { ProcessedDataset, StandardType, RawStationRow } from '../types/water';
import {
  addStationsToPublicStore,
  getPublicDataset,
} from './dataStore';

export const apiApp = express();
export const apiRouter = apiApp;

apiApp.use(express.json({ limit: '50mb' }));
apiApp.use(express.urlencoded({ extended: true, limit: '50mb' }));
apiApp.get('/api/mongo-test', async (_req: Request, res: Response) => {
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });

    res.json({
      success: true,
      message: 'MongoDB connection successful!',
      database: 'know_your_water',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'MongoDB connection failed';
    res.status(500).json({ success: false, error: message });
  }
});


// Active researcher dataset is intentionally separate from the persistent
// public observation store.
let currentDataset: ProcessedDataset | null = null;
let currentStandard: StandardType = 'BIS';

apiApp.get('/api/health', async (_req: Request, res: Response) => {
  const publicDataset = await getPublicDataset(currentStandard);
  res.json({
    status: 'ok',
    service: 'Know Your Water API',
    hasActiveDataset: currentDataset !== null,
    stationCount: currentDataset?.stations.length || 0,
    publicStationCount: publicDataset?.stations.length || 0,
    standard: currentStandard,
  });
});

// Latest dataset uploaded by the researcher.
apiApp.get('/api/dataset/current', (_req: Request, res: Response) => {
  if (!currentDataset) {
    return res.json({
      success: true,
      hasDataset: false,
      dataset: null,
      message: 'Upload a water-quality dataset to begin analysis.',
    });
  }

  res.json({ success: true, hasDataset: true, dataset: currentDataset });
});

// Central persistent dataset used by the Public Portal.
apiApp.get('/api/public/dataset', async (_req: Request, res: Response) => {
  const requested = reqStandard(_req.query.standard);
  const dataset = await getPublicDataset(requested);
  res.json({
    success: true,
    hasDataset: dataset !== null,
    dataset,
  });
});

apiApp.post('/api/dataset/upload', async (req: Request, res: Response) => {
  try {
    const { csvContent, filename = 'uploaded_water_quality.csv', standard = 'BIS' } = req.body;

    if (!csvContent || typeof csvContent !== 'string' || csvContent.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'No CSV content provided or file is empty.' });
    }

    if (standard !== 'BIS' && standard !== 'WHO') {
      return res.status(400).json({ success: false, error: "Standard must be either 'BIS' or 'WHO'." });
    }

    const parsed = Papa.parse<RawStationRow>(csvContent, {
      header: true,
      skipEmptyLines: 'greedy',
      dynamicTyping: false,
    });

    if (parsed.errors && parsed.errors.length > 0 && parsed.data.length === 0) {
      return res.status(400).json({ success: false, error: `CSV Parsing Error: ${parsed.errors[0]?.message}` });
    }

    const processed = processRawWaterDataset(parsed.data, filename, standard as StandardType);
    currentDataset = processed;
    currentStandard = standard as StandardType;

    // Append/merge the validated stations into the persistent public store.
    const publicDataset = await addStationsToPublicStore(processed.stations);
    const publicAtSelectedStandard = currentStandard === 'BIS'
      ? publicDataset
      : recalculateDatasetStandard(publicDataset, currentStandard);

    res.json({
      success: true,
      message: `Successfully processed ${processed.stations.length} water monitoring stations and added them to the central public dataset.`,
      dataset: currentDataset,
      publicDataset: publicAtSelectedStandard,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to process CSV dataset';
    res.status(400).json({ success: false, error: message });
  }
});

apiApp.post('/api/dataset/standard', async (req: Request, res: Response) => {
  try {
    const { standard } = req.body;
    if (standard !== 'BIS' && standard !== 'WHO') {
      return res.status(400).json({ success: false, error: "Standard must be either 'BIS' or 'WHO'." });
    }

    currentStandard = standard;
    if (currentDataset) currentDataset = recalculateDatasetStandard(currentDataset, standard);

    const publicDataset = await getPublicDataset(standard);

    res.json({
      success: true,
      message: `Standard switched to ${standard}. HPI recalculated for available datasets.`,
      dataset: currentDataset,
      publicDataset,
      hasPublicDataset: publicDataset !== null,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update standard';
    res.status(500).json({ success: false, error: message });
  }
});

// Clear only the active researcher dataset. Persistent public observations remain.
apiApp.delete('/api/dataset', (_req: Request, res: Response) => {
  currentDataset = null;
  res.json({ success: true, message: 'Active researcher dataset has been cleared.' });
});

apiApp.post('/api/dataset/interpolate', async (req: Request, res: Response) => {
  try {
    const dataset = await getPublicDataset(currentStandard);
    if (!dataset) {
      return res.status(400).json({ success: false, error: 'No public water observations are available for IDW interpolation.' });
    }

    const { latitude, longitude, power = 2 } = req.body;
    const lat = parseFloat(String(latitude));
    const lon = parseFloat(String(longitude));

    if (isNaN(lat) || isNaN(lon)) {
      return res.status(400).json({ success: false, error: 'Valid numeric latitude and longitude are required.' });
    }

    const result = performIdwQuery(lat, lon, dataset, Number(power) || 2);
    res.json({ success: true, result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to interpolate point';
    res.status(500).json({ success: false, error: message });
  }
});

apiApp.post('/api/dataset/idw-grid', async (req: Request, res: Response) => {
  try {
    const dataset = await getPublicDataset(currentStandard);
    if (!dataset) {
      return res.status(400).json({ success: false, error: 'No public water observations are available.' });
    }

    const { resolution = 40, power = 2 } = req.body;
    const grid = generateIdwGrid(dataset, Number(resolution) || 40, Number(power) || 2);
    res.json({ success: true, grid });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate IDW grid';
    res.status(500).json({ success: false, error: message });
  }
});

function reqStandard(value: unknown): StandardType {
  return value === 'WHO' ? 'WHO' : 'BIS';
}

export function getCurrentDataset() {
  return currentDataset;
}

export function setCurrentDataset(d: ProcessedDataset | null) {
  currentDataset = d;
}
