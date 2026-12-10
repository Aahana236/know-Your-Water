import React, { useState, useEffect } from 'react';
import {
  CleanedStationData,
  IdwPointResult,
  ProcessedDataset,
  StandardType,
} from '../types/water';
import { WaterMap } from './WaterMap';
import { HpiGauge } from './HpiGauge';
import { performIdwQuery } from '../core/idwEngine';
import { HPI_COLORS, METALS_METADATA } from '../core/standards';
import {
  Search,
  Navigation,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Droplets,
  HelpCircle,
  Activity,
  ArrowRight,
  Info,
  CheckCircle2,
  Sparkles,
  Flame,
  Filter,
} from 'lucide-react';

interface PublicViewProps {
  dataset: ProcessedDataset | null;
  selectedStandard: StandardType;
  onNavigateToResearcher: () => void;
}

export const PublicView: React.FC<PublicViewProps> = ({
  dataset,
  selectedStandard,
  onNavigateToResearcher,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [selectedStation, setSelectedStation] = useState<CleanedStationData | null>(null);
  const [idwResult, setIdwResult] = useState<IdwPointResult | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Set default selected station when dataset loads
  useEffect(() => {
    if (dataset && dataset.stations.length > 0 && !selectedCoords) {
      const first = dataset.stations[0];
      setSelectedStation(first);
      setSelectedCoords({ lat: first.latitude, lon: first.longitude });
    }
  }, [dataset]);

  // When selected coordinates change, compute IDW
  useEffect(() => {
    if (!dataset || !selectedCoords) {
      setIdwResult(null);
      return;
    }

    try {
      const res = performIdwQuery(
        selectedCoords.lat,
        selectedCoords.lon,
        dataset,
        2
      );
      setIdwResult(res);

      // Check if matches an existing station
      if (res.isMeasured) {
        const match = dataset.stations.find(
          (s) =>
            Math.abs(s.latitude - selectedCoords.lat) < 0.0005 &&
            Math.abs(s.longitude - selectedCoords.lon) < 0.0005
        );
        setSelectedStation(match || null);
      } else {
        setSelectedStation(null);
      }
    } catch (err) {
      console.error('IDW Query error:', err);
    }
  }, [selectedCoords, dataset, selectedStandard]);

  // "Use My Location" HTML5 Geolocation handler
  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setSelectedCoords({ lat, lon });
      },
      (err) => {
        setIsLocating(false);
        console.warn('Geolocation error:', err.message);
        setLocationError(
          'Could not retrieve your GPS location. Please check browser permissions or select a neighborhood from the list.'
        );
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Filter stations for search autocomplete
  const filteredStations = (dataset?.stations || []).filter(
    (s) =>
      s.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.block.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelectStationFromSearch = (st: CleanedStationData) => {
    setSelectedStation(st);
    setSelectedCoords({ lat: st.latitude, lon: st.longitude });
    setSearchQuery('');
  };

  const activeResult = idwResult;
  const classificationColor = activeResult
    ? HPI_COLORS[activeResult.classification]
    : HPI_COLORS['Excellent/Good'];

  const dominantMeta = activeResult
    ? METALS_METADATA[activeResult.dominantMetal]
    : null;

  return (
    <div className="space-y-8 pb-16">
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-cyan-950 text-white p-6 sm:p-10 shadow-xl">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Community Groundwater Safety Initiative</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            Is Your Tap & Borewell Water Safe from Heavy Metals?
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Toxic heavy metals like <strong>Lead</strong>, <strong>Arsenic</strong>, and{' '}
            <strong>Cadmium</strong> are completely invisible, odorless, and tasteless. Check your
            neighborhood's <strong>Heavy Metal Pollution Index (HPI)</strong> to understand your
            water quality and take the right purification steps.
          </p>

          {/* Quick search & GPS bar */}
          {dataset ? (
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search station or neighborhood (e.g. Alipur, Dwarka)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400 backdrop-blur-md"
                />

                {/* Autocomplete dropdown */}
                {searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-50 text-slate-800 max-h-60 overflow-y-auto">
                    {filteredStations.length > 0 ? (
                      filteredStations.map((st) => (
                        <div
                          key={st.id}
                          onClick={() => handleSelectStationFromSearch(st)}
                          className="px-4 py-2.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between border-b border-slate-100 last:border-0"
                        >
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {st.location}
                            </div>
                            <div className="text-xs text-slate-500">
                              Zone: {st.block}
                            </div>
                          </div>
                          <span
                            className="text-xs font-mono font-bold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: HPI_COLORS[st.classification].bg,
                              color: HPI_COLORS[st.classification].text,
                            }}
                          >
                            HPI {st.hpi.toFixed(1)}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        No monitoring stations matching "{searchQuery}"
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={handleUseMyLocation}
                disabled={isLocating}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-cyan-500/25 shrink-0"
              >
                <Navigation
                  className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`}
                />
                <span>{isLocating ? 'Locating...' : 'Use My Location'}</span>
              </button>
            </div>
          ) : (
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={onNavigateToResearcher}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm transition-all shadow-lg shadow-cyan-500/25"
              >
                <span>Upload Dataset in Researcher Portal</span>
                <ArrowRight className="w-4 h-4" />
              </button>

            </div>
          )}

          {locationError && (
            <div className="text-xs text-rose-300 flex items-center gap-1.5 pt-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{locationError}</span>
            </div>
          )}
        </div>

        {/* Ambient background glow graphic */}
        <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-20 pointer-events-none flex items-center justify-center">
          <Droplets className="w-96 h-96 text-cyan-400" />
        </div>
      </div>

      {/* Main Public Section: Map + Selected Location Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left side: Interactive Map */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-cyan-600" />
              <h2 className="text-lg font-bold text-slate-900">
                Interactive Water Quality Map
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              Click anywhere on the map to estimate HPI
            </span>
          </div>

          <WaterMap
            dataset={dataset}
            selectedCoordinates={selectedCoords}
            onSelectCoordinates={(coords) => setSelectedCoords(coords)}
            selectedStationId={selectedStation?.id}
            onSelectStation={(st) => setSelectedStation(st)}
            height="560px"
          />

          {/* Quick preset location selector chips */}
          {dataset && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="text-slate-500 font-semibold">Popular Locations:</span>
              {dataset.stations.slice(0, 6).map((st) => (
                <button
                  key={st.id}
                  onClick={() => handleSelectStationFromSearch(st)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-cyan-400 hover:text-cyan-700 transition-colors shadow-2xs font-medium"
                >
                  {st.location}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right side: Selected Location HPI Analysis Card */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md space-y-5">
            {/* Header: Location & Mode Badge */}
            <div className="space-y-2 border-b border-slate-100 pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Location Evaluation
                </span>

                {/* Critical Distinction Badge */}
                {activeResult?.isMeasured ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Measured / Observed HPI</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-100 text-blue-800 border border-blue-300">
                    <Activity className="w-3.5 h-3.5 text-blue-600" />
                    <span>IDW Estimated HPI</span>
                  </span>
                )}
              </div>

              <h3 className="text-xl font-black text-slate-900">
                {activeResult?.isMeasured
                  ? activeResult.stationName
                  : `Coordinates: ${selectedCoords?.lat.toFixed(4)}, ${selectedCoords?.lon.toFixed(4)}`}
              </h3>

              {activeResult?.block && (
                <p className="text-xs text-slate-500 font-medium">
                  Administrative Zone: <strong>{activeResult.block}</strong>
                </p>
              )}

              {/* Proximity / estimation details */}
              <div className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                {activeResult?.isMeasured ? (
                  <span className="text-emerald-700 font-medium">
                    ✓ Direct physical ground sample tested in laboratory.
                  </span>
                ) : (
                  <span>
                    Nearest station is{' '}
                    <strong>{activeResult?.nearestStationName}</strong> (
                    {activeResult?.nearestStationDistanceKm.toFixed(2)} km away) with{' '}
                    <strong className="text-slate-700">{activeResult?.confidence} Confidence</strong>.
                  </span>
                )}
              </div>
            </div>

            {/* Gauge & HPI Score */}
            {activeResult ? (
              <div className="flex flex-col items-center py-1">
                <HpiGauge
                  value={activeResult.hpi}
                  classification={activeResult.classification}
                  size="md"
                />

                {/* Classification Banner */}
                <div
                  className={`mt-4 px-4 py-2 rounded-xl text-center w-full border font-bold text-xs ${classificationColor.badge}`}
                >
                  Status: {activeResult.classification}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                Click on the map or select a station to view its HPI evaluation.
              </div>
            )}

            {/* Dominant Heavy Metal */}
            {activeResult && (
              <div className="p-4 rounded-2xl bg-cyan-50/60 border border-cyan-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-900">
                    Dominant Contaminant:
                  </span>
                  <span className="text-xs font-black px-2 py-0.5 rounded-md bg-cyan-600 text-white font-mono">
                    {activeResult.dominantMetal}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {activeResult.dominantMetalName} ({activeResult.dominantMetal})
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {dominantMeta?.healthEffects ||
                    'Primary heavy metal driving the pollution index score at this location.'}
                </p>
                <div className="text-[11px] text-slate-500 pt-1 border-t border-cyan-100/80">
                  <strong>Common Origin:</strong> {dominantMeta?.commonSources || 'Industrial & geological leaching.'}
                </div>
              </div>
            )}

            {/* Practical Action & Remediation Advice */}
            {activeResult && (
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Drinking & Household Safety Recommendation</span>
                </h4>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
                  <p>
                    {activeResult.hpi > 30 ? (
                      <span className="text-rose-700 font-semibold">
                        ⚠️ High heavy metal risk. Untreated groundwater should NOT be consumed directly. Use multi-stage Reverse Osmosis (RO) or ion-exchange purification.
                      </span>
                    ) : activeResult.hpi >= 15 ? (
                      <span className="text-amber-700 font-semibold">
                        ⚠️ Moderate contamination. Certified domestic filtration is strongly advised before drinking.
                      </span>
                    ) : (
                      <span className="text-emerald-700 font-semibold">
                        ✓ Water heavy metal content is within recommended drinking thresholds.
                      </span>
                    )}
                  </p>

                  <div className="flex items-start gap-2 pt-1.5 border-t border-slate-200 text-[11px] text-slate-500">
                    <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                    <span>
                      <strong>Important:</strong> Boiling water destroys microbes, but does <em>not</em> remove heavy metals like Lead or Arsenic (boiling can actually concentrate them).
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Educational & Explanatory Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div>
          <span className="text-xs font-black tracking-widest text-cyan-600 uppercase">
            Public Water Literacy
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            Understanding Heavy Metals in Drinking Water
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Learn why heavy metals are hazardous, how the HPI index works, and how to safeguard your household.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-cyan-100 text-cyan-700 flex items-center justify-center mb-3">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">What is HPI?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              The Heavy Metal Pollution Index (HPI) is an international rating system that summarizes
              the combined health hazard of multiple heavy metals into a single, intuitive score.
              Each metal is weighted by its medical toxicity limit.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Measured vs IDW Estimated</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Measured HPI</strong> represents physical lab tests from dedicated groundwater
              monitoring wells. <strong>IDW Estimated HPI</strong> uses Inverse Distance Weighting to
              scientifically estimate water quality between stations based on surrounding aquifers.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">How to Protect Your Family</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Install a certified Reverse Osmosis (RO) system or activated carbon/alumina filter.
              Regularly replace filter cartridges and test your borewell annually, especially near
              industrial corridors or landfill zones.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
