import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { PublicView } from './components/PublicView';
import { ResearcherView } from './components/ResearcherView';
import { ProcessedDataset, StandardType } from './types/water';
import { recalculateDatasetStandard } from './core/hpiEngine';
import Papa from 'papaparse';
import { Droplets } from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState<'public' | 'researcher'>('public');
  // Starts with NO DATA LOADED as required
  const [dataset, setDataset] = useState<ProcessedDataset | null>(null);
  const [publicDataset, setPublicDataset] = useState<ProcessedDataset | null>(null);
  const [selectedStandard, setSelectedStandard] = useState<StandardType>('BIS');

  // Load the latest researcher dataset and the persistent public dataset.
  useEffect(() => {
    fetch('/api/dataset/current')
      .then((res) => res.json())
      .then(async (researcherData) => {
        const serverStandard: StandardType =
          researcherData?.dataset?.standard === 'WHO' ? 'WHO' : 'BIS';
        setSelectedStandard(serverStandard);

        if (researcherData.hasDataset && researcherData.dataset) {
          setDataset(researcherData.dataset);
        }

        const publicResponse = await fetch(`/api/public/dataset?standard=${serverStandard}`);
        const publicData = await publicResponse.json();
        if (publicData.hasDataset && publicData.dataset) {
          setPublicDataset(publicData.dataset);
        }
      })
      .catch((err) => {
        console.warn('API check notice:', err.message);
      });
  }, []);

  // Standard change handler (BIS vs WHO)
  const handleStandardChange = async (newStandard: StandardType) => {
    setSelectedStandard(newStandard);

    // Recalculate locally when data is already present. The backend also
    // recalculates its active and persistent public datasets.
    if (dataset) setDataset(recalculateDatasetStandard(dataset, newStandard));
    if (publicDataset) setPublicDataset(recalculateDatasetStandard(publicDataset, newStandard));

    try {
      const response = await fetch('/api/dataset/standard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ standard: newStandard }),
      });
      const data = await response.json();
      if (data.dataset) setDataset(data.dataset);
      if (data.publicDataset) setPublicDataset(data.publicDataset);
      else setPublicDataset(null);
    } catch (err) {
      console.warn('Backend standard sync notice:', err);
    }
  };

  // Dataset loaded handler
  const handleDatasetLoaded = async (newDataset: ProcessedDataset) => {
    setDataset(newDataset);
    setSelectedStandard(newDataset.standard);

    try {
      const csvStr = Papa.unparse(
        newDataset.stations.map((s) => ({
          longitude: s.longitude,
          latitude: s.latitude,
          block: s.block,
          location: s.location,
          Cr_mg_L: s.Cr_mg_L,
          Mn_mg_L: s.Mn_mg_L,
          Fe_mg_L: s.Fe_mg_L,
          Ni_mg_L: s.Ni_mg_L,
          Cu_mg_L: s.Cu_mg_L,
          Zn_mg_L: s.Zn_mg_L,
          As_mg_L: s.As_mg_L,
          Cd_mg_L: s.Cd_mg_L,
          Pb_mg_L: s.Pb_mg_L,
          Se_mg_L: s.Se_mg_L,
          U_mg_L: s.U_mg_L,
        }))
      );

      const response = await fetch('/api/dataset/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: csvStr,
          filename: newDataset.filename,
          standard: newDataset.standard,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Backend upload failed');

      if (data.dataset) setDataset(data.dataset);
      if (data.publicDataset) setPublicDataset(data.publicDataset);
    } catch (err) {
      console.warn('Backend upload sync notice:', err);
    }
  };

  // Clear dataset handler
  const handleClearDataset = async () => {
    setDataset(null);
    try {
      await fetch('/api/dataset', { method: 'DELETE' });
    } catch (err) {
      console.warn('Backend delete sync notice:', err);
    }
  };


  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        dataset={dataset}
        selectedStandard={selectedStandard}
        onStandardChange={handleStandardChange}
      />

      {/* Main App Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {currentTab === 'public' ? (
          <PublicView
            dataset={publicDataset}
            selectedStandard={selectedStandard}
            onNavigateToResearcher={() => setCurrentTab('researcher')}
          />
        ) : (
          <ResearcherView
            dataset={dataset}
            onDatasetLoaded={handleDatasetLoaded}
            onClearDataset={handleClearDataset}
            selectedStandard={selectedStandard}
            onStandardChange={handleStandardChange}
          />
        )}
      </main>

      {/* Application Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto py-8 text-xs text-slate-500 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-cyan-600 text-white flex items-center justify-center">
              <Droplets className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-slate-800">Know Your Water</span>
            <span>&bull; Environmental Geostatistics & HPI Modeling Platform</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-slate-400">
            <span>BIS IS 10500:2012 Standard</span>
            <span>&bull;</span>
            <span>WHO Guidelines</span>
            <span>&bull;</span>
            <span>Central Ground Water Board (CGWB) Methodology</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
