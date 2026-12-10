import React from 'react';
import { ProcessedDataset, StandardType } from '../types/water';
import { METALS_METADATA } from '../core/standards';
import { Printer, Download, X, FileText, CheckCircle2, AlertOctagon, HelpCircle } from 'lucide-react';

interface ReportModalProps {
  dataset: ProcessedDataset;
  isOpen: boolean;
  onClose: () => void;
  onDownloadCsv: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  dataset,
  isOpen,
  onClose,
  onDownloadCsv,
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(dataset, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `KnowYourWater_HPI_Report_${dataset.standard}_${Date.now()}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const { stats, validationReport, stations, standard } = dataset;

  return (
    <div className="fixed inset-0 z-1000 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6 max-h-[90vh] flex flex-col">
        {/* Header bar (no-print) */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between no-print shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold">Comprehensive Water Quality & HPI Evaluation Report</h3>
              <p className="text-xs text-slate-400">
                Evaluation standard: {standard} | Total stations: {stations.length}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={handleDownloadJson}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Content */}
        <div className="p-8 overflow-y-auto space-y-6 text-slate-800 font-sans text-sm" id="printable-report">
          {/* Report Cover / Header */}
          <div className="border-b border-slate-200 pb-5">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-black tracking-widest text-cyan-600 uppercase">
                  Know Your Water Platform
                </span>
                <h1 className="text-2xl font-black text-slate-900 mt-1">
                  Heavy Metal Pollution Index (HPI) Technical Assessment Report
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Source Dataset: <strong>{dataset.filename}</strong> | Generated on{' '}
                  {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-cyan-100 text-cyan-800 border border-cyan-300">
                  Regulatory Standard: {standard}
                </span>
              </div>
            </div>
          </div>

          {/* Executive Summary */}
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-100 pb-1">
              1. Executive Summary & Regional Status
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              Groundwater contamination assessment was conducted using the Heavy Metal Pollution Index
              (HPI) methodology. The analysis covers <strong>{stations.length} monitoring stations</strong>.
              HPI weights each heavy metal inversely proportional to its permissible limit ($W_i = 1/S_i$)
              and computes the sub-index ratio ($Q_i = |M_i| / S_i \times 100$).
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-500">Mean Regional HPI</span>
                <div className="text-xl font-black text-slate-900 font-mono mt-0.5">
                  {stats.meanHpi.toFixed(2)}
                </div>
                <span className="text-[10px] text-slate-400">Std: ±{stats.stdHpi.toFixed(2)}</span>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] uppercase font-bold text-emerald-700">Good / Safe (&lt;15)</span>
                <div className="text-xl font-black text-emerald-800 font-mono mt-0.5">
                  {stats.goodCount}{' '}
                  <span className="text-xs font-normal">
                    ({((stats.goodCount / stats.count) * 100).toFixed(0)}%)
                  </span>
                </div>
                <span className="text-[10px] text-emerald-600">Compliant</span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[10px] uppercase font-bold text-amber-700">Moderate (15-30)</span>
                <div className="text-xl font-black text-amber-800 font-mono mt-0.5">
                  {stats.moderateCount}{' '}
                  <span className="text-xs font-normal">
                    ({((stats.moderateCount / stats.count) * 100).toFixed(0)}%)
                  </span>
                </div>
                <span className="text-[10px] text-amber-600">Precautionary</span>
              </div>

              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <span className="text-[10px] uppercase font-bold text-rose-700">Critical / Poor (&gt;30)</span>
                <div className="text-xl font-black text-rose-800 font-mono mt-0.5">
                  {stats.poorCount}{' '}
                  <span className="text-xs font-normal">
                    ({((stats.poorCount / stats.count) * 100).toFixed(0)}%)
                  </span>
                </div>
                <span className="text-[10px] text-rose-600">Action Required</span>
              </div>
            </div>
          </div>

          {/* Data Validation & QA Audit */}
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-100 pb-1">
              2. Data Pipeline & QA Audit
            </h2>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>BDL (Below Detection Limit) Replacements:</strong>{' '}
                  {validationReport.bdlReplacements.length > 0
                    ? validationReport.bdlReplacements
                        .map((b) => `${b.column}: ${b.replacedCount} values with proxy ${b.proxyValue} mg/L (${b.rule})`)
                        .join('; ')
                    : 'No BDL values needed replacement.'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Unit Standardizations:</strong>{' '}
                  {validationReport.unitConversions.length > 0
                    ? validationReport.unitConversions
                        .map((u) => `${u.originalColumn} converted to mg/L (/ 1000)`)
                        .join(', ')
                    : 'All input columns were already expressed in mg/L.'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Missing Location Imputation:</strong>{' '}
                  {validationReport.unnamedLocationCount > 0
                    ? `${validationReport.unnamedLocationCount} unnamed station record(s) resolved using block name format.`
                    : 'All stations had complete location identifiers.'}
                </span>
              </div>
            </div>
          </div>

          {/* Metals Descriptive Statistics */}
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-100 pb-1">
              3. Heavy Metal Descriptive Statistics (mg/L)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-2 border">Parameter</th>
                    <th className="p-2 border">Full Name</th>
                    <th className="p-2 border">{standard} Limit</th>
                    <th className="p-2 border">Mean</th>
                    <th className="p-2 border">Std Dev</th>
                    <th className="p-2 border">Min</th>
                    <th className="p-2 border">Median</th>
                    <th className="p-2 border">Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y font-mono">
                  {Object.entries(stats.metalsSummary).map(([key, item]) => {
                    const symbol = key.replace('_mg_L', '');
                    const meta = METALS_METADATA[symbol];
                    const limit = (standard === 'WHO' ? meta?.whoLimit : meta?.bisLimit) ?? 0.1;

                    return (
                      <tr key={key} className="hover:bg-slate-50">
                        <td className="p-2 font-bold font-sans border text-slate-800">{symbol}</td>
                        <td className="p-2 font-sans border text-slate-600">{meta?.name}</td>
                        <td className="p-2 border text-slate-500 font-bold">{limit}</td>
                        <td className="p-2 border text-slate-900">{item.mean.toFixed(4)}</td>
                        <td className="p-2 border text-slate-500">{item.std.toFixed(4)}</td>
                        <td className="p-2 border text-slate-600">{item.min.toFixed(4)}</td>
                        <td className="p-2 border text-slate-600">{item.median.toFixed(4)}</td>
                        <td className="p-2 border font-bold text-slate-900">{item.max.toFixed(4)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Station Results Breakdown */}
          <div className="page-break">
            <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-100 pb-1">
              4. Monitoring Station Breakdown & Index Scores
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-2 border">#</th>
                    <th className="p-2 border">Station Location</th>
                    <th className="p-2 border">Block / Zone</th>
                    <th className="p-2 border">HPI ({standard})</th>
                    <th className="p-2 border">Classification</th>
                    <th className="p-2 border">Dominant Metal</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {stations.map((st, i) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="p-2 border text-slate-400 font-mono">{i + 1}</td>
                      <td className="p-2 border font-semibold text-slate-800">{st.location}</td>
                      <td className="p-2 border text-slate-600">{st.block}</td>
                      <td className="p-2 border font-mono font-bold text-slate-900">
                        {st.hpi.toFixed(2)}
                      </td>
                      <td className="p-2 border">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            st.classification === 'Excellent/Good'
                              ? 'bg-emerald-100 text-emerald-800'
                              : st.classification === 'Moderately Polluted'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {st.classification}
                        </span>
                      </td>
                      <td className="p-2 border font-bold text-cyan-800">
                        {st.dominantMetalName} ({st.dominantMetal})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Signature & Endorsement */}
          <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-xs text-slate-400">
            <div>
              <p>Certified by Know Your Water Automated Environmental Analytics Engine.</p>
              <p>Reference: Bureau of Indian Standards (IS 10500:2012) & WHO Guidelines.</p>
            </div>
            <div className="text-right">
              <div className="w-36 border-b border-slate-300 mb-1"></div>
              <span>Authorized Signature</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
