import React, { useState } from 'react';
import { StandardType, ProcessedDataset } from '../types/water';
import {
  Droplets,
  Users,
  FlaskConical,
  Database,
  HelpCircle,
  FileSpreadsheet,
  CheckCircle,
  AlertCircle,
  Info,
} from 'lucide-react';

interface NavbarProps {
  currentTab: 'public' | 'researcher';
  onTabChange: (tab: 'public' | 'researcher') => void;
  dataset: ProcessedDataset | null;
  selectedStandard: StandardType;
  onStandardChange: (standard: StandardType) => void;
  onOpenReportModal?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onTabChange,
  dataset,
  selectedStandard,
  onStandardChange,
  onOpenReportModal,
}) => {
  const [showAboutModal, setShowAboutModal] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center text-white shadow-md shadow-cyan-500/20">
              <Droplets className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black tracking-tight text-slate-900">
                  Know Your Water
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-cyan-100 text-cyan-800">
                  HPI Engine
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Groundwater Heavy Metal Pollution Monitoring Platform
              </p>
            </div>
          </div>

          {/* Center Tabs: Public vs Researcher */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              onClick={() => onTabChange('public')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                currentTab === 'public'
                  ? 'bg-white text-cyan-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Public Portal</span>
            </button>

            <button
              onClick={() => onTabChange('researcher')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                currentTab === 'researcher'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Researcher Portal</span>
              {dataset && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              )}
            </button>
          </div>

          {/* Right Action Tools: Standard Toggle & Status */}
          <div className="flex items-center gap-3">
            {/* Standards Selector Toggle */}
            <div className="flex items-center bg-slate-50 border border-slate-200 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => onStandardChange('BIS')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  selectedStandard === 'BIS'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Bureau of Indian Standards (IS 10500:2012) - Default"
              >
                BIS (Default)
              </button>
              <button
                onClick={() => onStandardChange('WHO')}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors ${
                  selectedStandard === 'WHO'
                    ? 'bg-cyan-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="World Health Organization Guidelines"
              >
                WHO
              </button>
            </div>

            {/* Dataset state indicator */}
            <div className="hidden lg:flex items-center">
              {dataset ? (
                <div
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800"
                  title={`Active Dataset: ${dataset.filename}`}
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="truncate max-w-[130px]">{dataset.stations.length} Stations Active</span>
                </div>
              ) : (
                <div
                  onClick={() => onTabChange('researcher')}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200 cursor-pointer hover:bg-slate-200 transition-colors"
                >
                  <Database className="w-3.5 h-3.5 text-slate-400" />
                  <span>No Data Loaded</span>
                </div>
              )}
            </div>

            {/* Help / Methodology */}
            <button
              onClick={() => setShowAboutModal(true)}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              title="Methodology & Documentation"
            >
              <HelpCircle className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Methodology & About Modal */}
      {showAboutModal && (
        <div className="fixed inset-0 z-1000 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white max-w-2xl w-full rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 text-sm text-slate-700">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-cyan-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Know Your Water — Scientific Methodology
                </h3>
              </div>
              <button
                onClick={() => setShowAboutModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <h4 className="font-bold text-slate-900">1. Heavy Metal Pollution Index (HPI) Formulation</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                The Heavy Metal Pollution Index (HPI) aggregates the composite influence of individual heavy metals on overall groundwater quality:
              </p>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-mono text-xs space-y-1">
                <p><strong>Sub-index (Q<sub>i</sub>):</strong> Q<sub>i</sub> = (|M<sub>i</sub>| / S<sub>i</sub>) &times; 100</p>
                <p><strong>Unit weight (W<sub>i</sub>):</strong> W<sub>i</sub> = 1 / S<sub>i</sub></p>
                <p><strong>HPI Score:</strong> HPI = &Sigma;(W<sub>i</sub> &times; Q<sub>i</sub>) / &Sigma;W<sub>i</sub></p>
                <p><strong>Dominant Contaminant:</strong> argmax(W<sub>i</sub> &times; Q<sub>i</sub>)</p>
              </div>

              <h4 className="font-bold text-slate-900 pt-1">2. Classification Thresholds</h4>
              <ul className="text-xs space-y-1.5 list-disc pl-5 text-slate-600">
                <li><span className="font-semibold text-emerald-700">Low / Good (HPI &lt; 15):</span> Groundwater meets drinking water safety guidelines.</li>
                <li><span className="font-semibold text-amber-700">Moderate Pollution (15 &le; HPI &le; 30):</span> Precautionary threshold. Filtration recommended.</li>
                <li><span className="font-semibold text-rose-700">Critical / Poor (HPI &gt; 30):</span> Exceeds allowable heavy metal tolerance. Advanced remediation required (RO, ion exchange).</li>
              </ul>

              <h4 className="font-bold text-slate-900 pt-1">3. Inverse Distance Weighting (IDW)</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                For locations without an active physical monitoring station, values are estimated using spatial interpolation:
                <br />
                <span className="font-mono bg-slate-100 px-1 py-0.5 rounded">HPI(x) = &Sigma;(w<sub>k</sub> &times; HPI<sub>k</sub>) / &Sigma;w<sub>k</sub></span> where <span className="font-mono">w<sub>k</sub> = 1 / d<sub>k</sub><sup>2</sup></span>.
              </p>

              <h4 className="font-bold text-slate-900 pt-1">4. Data Cleaning & BDL Policy</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Measurements below detection limit (BDL) are imputed as half the lowest detected value (<span className="font-mono">min / 2</span>), or <span className="font-mono">0.0005 mg/L</span> if all measurements are BDL. All &micro;g/L units are normalized to mg/L.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 text-right">
              <button
                onClick={() => setShowAboutModal(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors"
              >
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
