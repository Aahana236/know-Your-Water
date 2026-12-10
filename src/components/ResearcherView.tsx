import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import {
  CleanedStationData,
  ProcessedDataset,
  RawStationRow,
  StandardType,
} from '../types/water';
import { processRawWaterDataset } from '../core/hpiEngine';
import { WaterMap } from './WaterMap';
import { HpiBarChart, DominantMetalPieChart, MetalAveragesChart } from './Charts';
import { ReportModal } from './ReportModal';
import { HPI_COLORS, METALS_METADATA } from '../core/standards';
import {
  Upload,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Download,
  Printer,
  Table,
  BarChart3,
  PieChart,
  Map,
  Layers,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  Sliders,
  FileDown,
  Info,
  ExternalLink,
} from 'lucide-react';

interface ResearcherViewProps {
  dataset: ProcessedDataset | null;
  onDatasetLoaded: (dataset: ProcessedDataset) => void;
  onClearDataset: () => void;
  selectedStandard: StandardType;
  onStandardChange: (standard: StandardType) => void;
}

export const ResearcherView: React.FC<ResearcherViewProps> = ({
  dataset,
  onDatasetLoaded,
  onClearDataset,
  selectedStandard,
  onStandardChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Table filtering & sorting
  const [tableSearch, setTableSearch] = useState('');
  const [classificationFilter, setClassificationFilter] = useState<'all' | 'Good' | 'Moderate' | 'Poor'>('all');
  const [sortField, setSortField] = useState<keyof CleanedStationData>('hpi');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedStation, setSelectedStation] = useState<CleanedStationData | null>(null);
  const [showValidationDetails, setShowValidationDetails] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Handle CSV file processing
  const handleProcessFile = (file: File) => {
    setIsProcessing(true);
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        if (!text || text.trim().length === 0) {
          throw new Error('Selected CSV file is empty.');
        }

        const parsed = Papa.parse<RawStationRow>(text, {
          header: true,
          skipEmptyLines: 'greedy',
          dynamicTyping: false,
        });

        if (parsed.errors && parsed.errors.length > 0 && parsed.data.length === 0) {
          throw new Error(`CSV Parsing Error: ${parsed.errors[0]?.message}`);
        }

        const processed = processRawWaterDataset(
          parsed.data,
          file.name,
          selectedStandard
        );

        onDatasetLoaded(processed);
        setIsProcessing(false);
      } catch (err: unknown) {
        setIsProcessing(false);
        const msg = err instanceof Error ? err.message : 'Error processing CSV file';
        setUploadError(msg);
      }
    };

    reader.onerror = () => {
      setIsProcessing(false);
      setUploadError('Failed to read the file.');
    };

    reader.readAsText(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  // Export Cleaned CSV
  const handleExportCleanedCsv = () => {
    if (!dataset) return;
    const csv = Papa.unparse(
      dataset.stations.map((s, i) => ({
        Index: i + 1,
        Location: s.location,
        Block: s.block,
        Longitude: s.longitude,
        Latitude: s.latitude,
        Cr_mg_L: s.Cr_mg_L,
        Mn_mg_L: s.Mn_mg_L,
        Fe_mg_L: s.Fe_mg_L,
        Ni_mg_L: s.Ni_mg_L,
        Cu_mg_L: s.Cu_mg_L,
        Zn_mg_L: s.Zn_mg_L,
        As_mg_L: s.As_mg_L,
        Cd_mg_L: s.Cd_mg_L,
        Pb_mg_L: s.Pb_mg_L,
        HPI_BIS: s.hpiByStandard.BIS.hpi.toFixed(2),
        HPI_WHO: s.hpiByStandard.WHO.hpi.toFixed(2),
        Active_HPI: s.hpi.toFixed(2),
        Classification: s.classification,
        Dominant_Metal: s.dominantMetal,
      }))
    );

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Cleaned_HPI_${dataset.standard}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Filter and sort station rows
  const displayedStations = (dataset?.stations || [])
    .filter((st) => {
      const matchSearch =
        st.location.toLowerCase().includes(tableSearch.toLowerCase()) ||
        st.block.toLowerCase().includes(tableSearch.toLowerCase()) ||
        st.dominantMetal.toLowerCase().includes(tableSearch.toLowerCase());

      if (classificationFilter === 'all') return matchSearch;
      if (classificationFilter === 'Good')
        return matchSearch && st.classification === 'Excellent/Good';
      if (classificationFilter === 'Moderate')
        return matchSearch && st.classification === 'Moderately Polluted';
      if (classificationFilter === 'Poor')
        return matchSearch && st.classification === 'Poor/Critical';
      return matchSearch;
    })
    .sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (valA === undefined || valB === undefined) return 0;

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortAsc ? valA - valB : valB - valA;
      }
      return sortAsc
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });

  const handleHeaderSort = (field: keyof CleanedStationData) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false); // default descending
    }
  };

  /* =========================================================================
   * 1. EMPTY STATE: NO DATA LOADED AT START (MANDATORY REQUIREMENT)
   * ========================================================================= */
  if (!dataset) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-black tracking-widest text-cyan-600 uppercase">
            Researcher Laboratory & Analytical Pipeline
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
            Water-Quality Dataset Analysis
          </h1>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Upload groundwater monitoring records to initiate automated data cleaning, BDL substitution, HPI computation, and IDW spatial interpolation.
          </p>
        </div>

        {/* Prominent Upload Zone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`p-10 rounded-3xl border-2 border-dashed transition-all text-center flex flex-col items-center justify-center space-y-4 bg-white ${
            isDragging
              ? 'border-cyan-500 bg-cyan-50/50 scale-[1.01]'
              : 'border-slate-300 hover:border-slate-400'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-cyan-50 text-cyan-600 flex items-center justify-center shadow-inner">
            <Upload className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900">
              Upload a water-quality dataset to begin analysis.
            </h3>
            <p className="text-xs text-slate-500 max-w-md">
              Drag and drop your CSV dataset here, or click the button below to browse your computer.
            </p>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv,text/csv"
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
            className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-cyan-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{isProcessing ? 'Processing...' : 'Upload CSV Dataset'}</span>
          </button>

          {uploadError && (
            <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 max-w-md text-left">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

          {/* Dataset Specifications Box */}
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-3">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
              <Info className="w-4 h-4 text-cyan-600" />
              <span>Automated Pipeline Rules</span>
            </h4>
            <ul className="space-y-1.5 list-disc pl-4">
              <li>
                <strong>Coordinates:</strong> Columns named <span className="font-mono text-slate-800">longitude</span>, <span className="font-mono text-slate-800">latitude</span> (in decimal degrees).
              </li>
              <li>
                <strong>Column recognition:</strong> Common names such as <span className="font-mono text-slate-800">Arsenic (As) mg/L</span>, <span className="font-mono text-slate-800">As_mg_L</span>, and <span className="font-mono text-slate-800">As</span> are normalized automatically.
              </li>
              <li>
                <strong>Location/Block:</strong> <span className="font-mono text-slate-800">location</span> and <span className="font-mono text-slate-800">block</span>. Missing location names are auto-filled.
              </li>
              <li>
                <strong>Heavy Metals:</strong> Columns ending in <span className="font-mono text-slate-800">_mg_L</span> or <span className="font-mono text-slate-800">_ug_L</span> (auto-divided by 1000).
              </li>
              <li>
                <strong>BDL Treatment:</strong> Below Detection Limit entries are replaced with <span className="font-mono text-slate-800">min_detected / 2</span>.
              </li>
            </ul>
          </div>
      </div>
    );
  }

  /* =========================================================================
   * 2. LOADED STATE: FULL RESEARCHER ANALYTICAL WORKFLOW
   * ========================================================================= */
  const { stats, validationReport, stations, bounds } = dataset;

  return (
    <div className="space-y-8 pb-16">
      {/* Top Researcher Action Toolbar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Active Dataset
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
              Verified Pipeline
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900 truncate max-w-md mt-0.5">
            {dataset.filename}
          </h2>
          <p className="text-xs text-slate-500">
            {stations.length} stations loaded • Uploaded {new Date(dataset.uploadDate).toLocaleTimeString()}
          </p>
        </div>

        {/* Standard Selector & Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {/* BIS vs WHO Standard Toggle */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs">
            <button
              onClick={() => onStandardChange('BIS')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedStandard === 'BIS'
                  ? 'bg-white text-cyan-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              BIS Standard (Default)
            </button>
            <button
              onClick={() => onStandardChange('WHO')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                selectedStandard === 'WHO'
                  ? 'bg-white text-cyan-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              WHO Standard
            </button>
          </div>

          {/* Action buttons */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload New CSV</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv,text/csv"
            className="hidden"
          />

          <button
            onClick={handleExportCleanedCsv}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Cleaned CSV</span>
          </button>

          <button
            onClick={() => setIsReportModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Full Report (PDF)</span>
          </button>

          <button
            onClick={onClearDataset}
            className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
            title="Reset to empty state"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Monitoring Stations
          </span>
          <div className="text-3xl font-black text-slate-900 font-mono mt-1">
            {stations.length}
          </div>
          <span className="text-xs text-slate-500">All coordinates validated</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Mean HPI ({selectedStandard})
          </span>
          <div className="text-3xl font-black text-slate-900 font-mono mt-1">
            {stats.meanHpi.toFixed(2)}
          </div>
          <span className="text-xs text-slate-500">
            Std: &plusmn;{stats.stdHpi.toFixed(2)} | Min: {stats.minHpi.toFixed(1)} | Max: {stats.maxHpi.toFixed(1)}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Top Regional Contaminant
          </span>
          <div className="text-2xl font-black text-cyan-700 font-mono mt-1 truncate">
            {Object.keys(stats.dominantMetalCounts)[0] || 'None'}
          </div>
          <span className="text-xs text-slate-500">
            Dominates in {Object.values(stats.dominantMetalCounts)[0] || 0} station(s)
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Water Quality Compliance
          </span>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
              {stats.goodCount} Good
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-800">
              {stats.moderateCount} Mod
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-rose-100 text-rose-800">
              {stats.poorCount} Poor
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Thresholds: Good &lt;15, Poor &gt;30
          </span>
        </div>
      </div>

      {/* Expandable Validation & BDL Cleaning Audit Report */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div
          onClick={() => setShowValidationDetails(!showValidationDetails)}
          className="p-5 flex items-center justify-between cursor-pointer hover:bg-slate-50/80 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Data Validation & Cleaning Audit Log
              </h3>
              <p className="text-xs text-slate-500">
                {validationReport.bdlReplacements.length} BDL substitutions •{' '}
                {validationReport.unitConversions.length} unit standardizations •{' '}
                {validationReport.sanityCheckNotes.length} sanity checks passed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold">
            <span>{showValidationDetails ? 'Hide Details' : 'View Audit'}</span>
            {showValidationDetails ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
        </div>

        {showValidationDetails && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/50 space-y-4 text-xs">
            {/* BDL Substitutions */}
            <div>
              <h4 className="font-bold text-slate-800 mb-2">
                1. BDL (Below Detection Limit) Replacement Audit
              </h4>
              {validationReport.bdlReplacements.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {validationReport.bdlReplacements.map((b) => (
                    <div
                      key={b.column}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-[11px]"
                    >
                      <span className="font-bold text-slate-900">{b.column}:</span>{' '}
                      {b.replacedCount} BDL records &rarr; proxy{' '}
                      <span className="text-cyan-700 font-bold">{b.proxyValue} mg/L</span>{' '}
                      ({b.rule})
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 italic">No BDL values detected in dataset.</p>
              )}
            </div>

            {/* Unit Normalization */}
            <div>
              <h4 className="font-bold text-slate-800 mb-2">
                2. Unit Normalization (_ug_L &rarr; _mg_L)
              </h4>
              {validationReport.unitConversions.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {validationReport.unitConversions.map((u) => (
                    <span
                      key={u.originalColumn}
                      className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 font-mono text-[11px]"
                    >
                      {u.originalColumn} &divide; 1000 &rarr; {u.targetColumn}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 italic">All parameters expressed in mg/L.</p>
              )}
            </div>

            {/* QA Sanity Checks */}
            <div>
              <h4 className="font-bold text-slate-800 mb-2">
                3. Quality Assurance Checks (Negatives & 50&times; Standard Outlier Check)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {validationReport.sanityCheckNotes.map((sc) => (
                  <div
                    key={sc.column}
                    className="p-2 rounded-lg bg-white border border-slate-200 text-[11px]"
                  >
                    <div className="font-bold text-slate-800">{sc.column}</div>
                    <div className="text-[10px] text-slate-500">
                      50x Limit: {sc.threshold50x.toFixed(3)}
                    </div>
                    <div className="text-[10px] font-semibold text-emerald-600 mt-1">
                      {sc.negatives} neg, {sc.outliers50x} outliers
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Charts Section: HPI Bar Chart & Dominant Metal Donut */}
      <div className="space-y-6">
        <HpiBarChart
          stations={stations}
          selectedStationId={selectedStation?.id}
          onSelectStation={(st) => setSelectedStation(st)}
          standard={selectedStandard}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <DominantMetalPieChart
              stats={stats}
              totalStations={stations.length}
            />
          </div>
          <div className="lg:col-span-7">
            <MetalAveragesChart
              stats={stats}
              standard={selectedStandard}
            />
          </div>
        </div>
      </div>

      {/* Descriptive Statistics Table (Colab Notebook Cell 25: df.describe()) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Parametric Descriptive Statistics Summary
            </h3>
            <p className="text-xs text-slate-500">
              Summary statistics for heavy metals and HPI ({selectedStandard} Standard)
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            N = {stations.length} samples
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-200 font-mono">
            <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold">
              <tr>
                <th className="p-2.5 border">Parameter</th>
                <th className="p-2.5 border">Count</th>
                <th className="p-2.5 border">Mean</th>
                <th className="p-2.5 border">Std Dev</th>
                <th className="p-2.5 border">Min</th>
                <th className="p-2.5 border">25%</th>
                <th className="p-2.5 border">50% (Median)</th>
                <th className="p-2.5 border">75%</th>
                <th className="p-2.5 border">Max</th>
              </tr>
            </thead>
            <tbody className="divide-y text-slate-800">
              {/* Heavy Metals */}
              {Object.entries(stats.metalsSummary).map(([key, item]) => (
                <tr key={key} className="hover:bg-slate-50">
                  <td className="p-2.5 border font-bold text-slate-900 font-sans">
                    {key}
                  </td>
                  <td className="p-2.5 border text-slate-500">{stations.length}</td>
                  <td className="p-2.5 border">{item.mean.toFixed(4)}</td>
                  <td className="p-2.5 border text-slate-500">{item.std.toFixed(4)}</td>
                  <td className="p-2.5 border text-slate-600">{item.min.toFixed(4)}</td>
                  <td className="p-2.5 border text-slate-600">{item.p25.toFixed(4)}</td>
                  <td className="p-2.5 border text-slate-900 font-bold">{item.median.toFixed(4)}</td>
                  <td className="p-2.5 border text-slate-600">{item.p75.toFixed(4)}</td>
                  <td className="p-2.5 border text-rose-700 font-bold">{item.max.toFixed(4)}</td>
                </tr>
              ))}
              {/* HPI Row */}
              <tr className="bg-cyan-50/60 font-bold text-slate-900">
                <td className="p-2.5 border font-sans text-cyan-900">HPI ({selectedStandard})</td>
                <td className="p-2.5 border">{stations.length}</td>
                <td className="p-2.5 border text-cyan-700">{stats.meanHpi.toFixed(2)}</td>
                <td className="p-2.5 border">{stats.stdHpi.toFixed(2)}</td>
                <td className="p-2.5 border">{stats.minHpi.toFixed(2)}</td>
                <td className="p-2.5 border">{stats.p25Hpi.toFixed(2)}</td>
                <td className="p-2.5 border text-cyan-900">{stats.medianHpi.toFixed(2)}</td>
                <td className="p-2.5 border">{stats.p75Hpi.toFixed(2)}</td>
                <td className="p-2.5 border text-rose-700">{stats.maxHpi.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Spatial Analysis & IDW Heatmap */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Spatial Geostatistical Modeling & IDW Heatmap Surface
            </h3>
            <p className="text-xs text-slate-500">
              Continuous spatial interpolation using Inverse Distance Weighting across monitoring coordinates
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-600">IDW Power (p): <strong>2</strong></span>
            <span className="font-semibold text-slate-600">Grid: <strong>45 &times; 45</strong></span>
          </div>
        </div>

        <WaterMap
          dataset={dataset}
          selectedCoordinates={
            selectedStation
              ? { lat: selectedStation.latitude, lon: selectedStation.longitude }
              : null
          }
          selectedStationId={selectedStation?.id}
          onSelectStation={(st) => setSelectedStation(st)}
          height="540px"
        />
      </div>

      {/* Master Location-wise HPI Table */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Location-wise Heavy Metal Pollution Index Master Table
            </h3>
            <p className="text-xs text-slate-500">
              Complete station records with HPI, classification, dominant metals, and concentrations
            </p>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Filter location, block..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs w-48 focus:outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>

            <select
              value={classificationFilter}
              onChange={(e) => setClassificationFilter(e.target.value as any)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white"
            >
              <option value="all">All Classifications</option>
              <option value="Good">Good (&lt;15)</option>
              <option value="Moderate">Moderate (15-30)</option>
              <option value="Poor">Poor (&gt;30)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-200">
            <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold">
              <tr>
                <th
                  onClick={() => handleHeaderSort('index')}
                  className="p-2.5 border cursor-pointer hover:bg-slate-200"
                >
                  #
                </th>
                <th
                  onClick={() => handleHeaderSort('location')}
                  className="p-2.5 border cursor-pointer hover:bg-slate-200"
                >
                  Location
                </th>
                <th
                  onClick={() => handleHeaderSort('block')}
                  className="p-2.5 border cursor-pointer hover:bg-slate-200"
                >
                  Block
                </th>
                <th
                  onClick={() => handleHeaderSort('hpi')}
                  className="p-2.5 border cursor-pointer hover:bg-slate-200 text-right"
                >
                  HPI ({selectedStandard}) {sortField === 'hpi' && (sortAsc ? '↑' : '↓')}
                </th>
                <th className="p-2.5 border">Classification</th>
                <th
                  onClick={() => handleHeaderSort('dominantMetal')}
                  className="p-2.5 border cursor-pointer hover:bg-slate-200"
                >
                  Dominant
                </th>
                <th className="p-2.5 border text-right">As (mg/L)</th>
                <th className="p-2.5 border text-right">Pb (mg/L)</th>
                <th className="p-2.5 border text-right">Cd (mg/L)</th>
                <th className="p-2.5 border text-right">Fe (mg/L)</th>
                <th className="p-2.5 border text-right">Mn (mg/L)</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {displayedStations.map((st, i) => {
                const isSelected = selectedStation?.id === st.id;
                const colorConfig = HPI_COLORS[st.classification];

                return (
                  <tr
                    key={st.id}
                    onClick={() => setSelectedStation(st)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-cyan-50 font-medium'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="p-2.5 border text-slate-400 font-mono">
                      {st.index + 1}
                    </td>
                    <td className="p-2.5 border font-bold text-slate-900">
                      {st.location}
                    </td>
                    <td className="p-2.5 border text-slate-600">{st.block}</td>
                    <td className="p-2.5 border text-right font-mono font-bold text-slate-900">
                      {st.hpi.toFixed(2)}
                    </td>
                    <td className="p-2.5 border">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${colorConfig.badge}`}
                      >
                        {st.classification}
                      </span>
                    </td>
                    <td className="p-2.5 border font-bold text-cyan-800">
                      {st.dominantMetalName} ({st.dominantMetal})
                    </td>
                    <td className="p-2.5 border text-right font-mono text-slate-700">
                      {st.As_mg_L.toFixed(4)}
                    </td>
                    <td className="p-2.5 border text-right font-mono text-slate-700">
                      {st.Pb_mg_L.toFixed(4)}
                    </td>
                    <td className="p-2.5 border text-right font-mono text-slate-700">
                      {st.Cd_mg_L.toFixed(4)}
                    </td>
                    <td className="p-2.5 border text-right font-mono text-slate-700">
                      {st.Fe_mg_L.toFixed(3)}
                    </td>
                    <td className="p-2.5 border text-right font-mono text-slate-700">
                      {st.Mn_mg_L.toFixed(3)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Full Technical Report Modal */}
      <ReportModal
        dataset={dataset}
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        onDownloadCsv={handleExportCleanedCsv}
      />
    </div>
  );
};
