import React from 'react';
import { CleanedStationData, DatasetStatistics, StandardType } from '../types/water';
import { METALS_METADATA, STANDARDS_BIS, STANDARDS_WHO } from '../core/standards';

interface HpiBarChartProps {
  stations: CleanedStationData[];
  selectedStationId?: string;
  onSelectStation?: (station: CleanedStationData) => void;
  standard: StandardType;
}

export const HpiBarChart: React.FC<HpiBarChartProps> = ({
  stations,
  selectedStationId,
  onSelectStation,
  standard,
}) => {
  // Sort descending by HPI exactly like notebook cell 14
  const sorted = [...stations].sort((a, b) => b.hpi - a.hpi);
  const maxHpi = Math.max(...sorted.map((s) => s.hpi), 35);
  const chartHeight = 320;
  const paddingBottom = 90;
  const paddingTop = 30;
  const plotHeight = chartHeight - paddingBottom - paddingTop;

  const yForValue = (val: number) => {
    return paddingTop + plotHeight * (1 - Math.min(val / maxHpi, 1));
  };

  const y15 = yForValue(15);
  const y30 = yForValue(30);

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Heavy Metal Pollution Index (HPI) — Station Distribution
          </h3>
          <p className="text-xs text-slate-500">
            Monitoring locations sorted by HPI score ({standard} Standard limits)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-emerald-500"></span>
            <span className="text-emerald-700">Good threshold (15)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 border-t-2 border-dashed border-amber-500"></span>
            <span className="text-amber-700">Poor threshold (30)</span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div style={{ minWidth: Math.max(sorted.length * 36, 680) }} className="relative">
          <svg
            width="100%"
            height={chartHeight}
            className="overflow-visible font-sans"
          >
            {/* Grid line HPI=15 */}
            <line
              x1="45"
              y1={y15}
              x2="100%"
              y2={y15}
              stroke="#10b981"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text
              x="38"
              y={y15 + 4}
              textAnchor="end"
              className="text-[10px] fill-emerald-600 font-semibold"
            >
              15
            </text>

            {/* Grid line HPI=30 */}
            <line
              x1="45"
              y1={y30}
              x2="100%"
              y2={y30}
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text
              x="38"
              y={y30 + 4}
              textAnchor="end"
              className="text-[10px] fill-amber-600 font-semibold"
            >
              30
            </text>

            {/* Y axis baseline */}
            <line
              x1="45"
              y1={paddingTop + plotHeight}
              x2="100%"
              y2={paddingTop + plotHeight}
              stroke="#cbd5e1"
              strokeWidth="1"
            />

            {/* Bars */}
            {sorted.map((station, idx) => {
              const totalBars = sorted.length;
              const barWidth = Math.max(14, Math.min(26, 600 / totalBars));
              const availableWidth = 100 - 6; // percentage
              const step = availableWidth / totalBars;
              const xPercent = 6 + idx * step;

              const barHeight = (station.hpi / maxHpi) * plotHeight;
              const y = paddingTop + plotHeight - barHeight;

              const isSelected = selectedStationId === station.id;
              // Color: notebook uses steelblue (#4682b4) or category color
              let barColor = '#4682b4'; // steelblue default
              if (station.hpi >= 30) {
                barColor = '#ef4444'; // Red for Poor (>30)
              } else if (station.hpi >= 15) {
                barColor = '#f59e0b'; // Amber for Moderate (15-30)
              } else {
                barColor = '#3b82f6'; // Blue / steelblue for Good
              }

              return (
                <g
                  key={station.id}
                  className="cursor-pointer group"
                  onClick={() => onSelectStation?.(station)}
                >
                  <rect
                    x={`${xPercent}%`}
                    y={y}
                    width={barWidth}
                    height={Math.max(barHeight, 2)}
                    rx="3"
                    fill={isSelected ? '#0f172a' : barColor}
                    className="transition-all duration-200 group-hover:opacity-80"
                  />

                  {/* Value label on top of bar */}
                  <text
                    x={`${xPercent + 0.8}%`}
                    y={y - 6}
                    textAnchor="middle"
                    className="text-[10px] font-bold fill-slate-700 opacity-90 group-hover:opacity-100"
                  >
                    {station.hpi.toFixed(1)}
                  </text>

                  {/* Rotated location label under x-axis */}
                  <g
                    transform={`translate(0, ${paddingTop + plotHeight + 12})`}
                  >
                    <text
                      x={`${xPercent + 0.6}%`}
                      y="0"
                      transform={`rotate(65, 0, 0)`}
                      textAnchor="start"
                      className={`text-[10px] transition-colors ${
                        isSelected
                          ? 'fill-blue-600 font-bold'
                          : 'fill-slate-600 group-hover:fill-slate-900 font-medium'
                      }`}
                    >
                      {station.location.length > 20
                        ? station.location.substring(0, 18) + '...'
                        : station.location}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="mt-3 text-right">
        <span className="text-[11px] text-slate-400 italic">
          Click any bar to highlight station details across the map and tables.
        </span>
      </div>
    </div>
  );
};

interface DominantMetalPieChartProps {
  stats: DatasetStatistics;
  totalStations: number;
}

export const DominantMetalPieChart: React.FC<DominantMetalPieChartProps> = ({
  stats,
  totalStations,
}) => {
  const metalPalette: Record<string, string> = {
    Cd: '#3b82f6', // blue
    As: '#ef4444', // red
    Fe: '#f97316', // orange
    Pb: '#8b5cf6', // purple
    Mn: '#10b981', // emerald
    Cr: '#06b6d4', // cyan
    Cu: '#f59e0b', // amber
    Zn: '#64748b', // slate
    Ni: '#ec4899', // pink
  };

  const counts = stats.dominantMetalCounts;
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);

  // Compute angles for donut slices
  let cumulativeAngle = 0;
  const slices = entries.map(([metal, count]) => {
    const fraction = count / totalStations;
    const angle = fraction * 360;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle = endAngle;

    return {
      metal,
      count,
      fraction,
      percentage: (fraction * 100).toFixed(1),
      startAngle,
      endAngle,
      color: metalPalette[metal] || '#64748b',
    };
  });

  // SVG Donut Path Builder
  const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180.0;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeDonutSlice = (
    cx: number,
    cy: number,
    rInner: number,
    rOuter: number,
    startAngle: number,
    endAngle: number
  ) => {
    const safeEnd = endAngle - startAngle >= 360 ? startAngle + 359.99 : endAngle;
    const p1 = polarToCartesian(cx, cy, rOuter, startAngle);
    const p2 = polarToCartesian(cx, cy, rOuter, safeEnd);
    const p3 = polarToCartesian(cx, cy, rInner, safeEnd);
    const p4 = polarToCartesian(cx, cy, rInner, startAngle);

    const largeArc = safeEnd - startAngle > 180 ? 1 : 0;

    return `M ${p1.x} ${p1.y} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x} ${p4.y} Z`;
  };

  const cx = 110;
  const cy = 110;
  const rOuter = 95;
  const rInner = 55;

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
      <div>
        <h3 className="text-base font-bold text-slate-900">
          Dominant Heavy Metal Contaminants
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Distribution of primary risk driver across monitoring stations (notebook Cell 15)
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-around gap-6 my-auto">
        {/* Donut graphic */}
        <div className="relative shrink-0">
          <svg width={220} height={220} className="overflow-visible">
            {slices.map((slice) => (
              <path
                key={slice.metal}
                d={describeDonutSlice(cx, cy, rInner, rOuter, slice.startAngle, slice.endAngle)}
                fill={slice.color}
                stroke="#ffffff"
                strokeWidth={2}
                className="transition-transform duration-200 hover:scale-[1.03] origin-center"
              />
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-2xl font-black text-slate-800">
              {totalStations}
            </span>
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              Stations
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-col gap-2.5 w-full max-w-[200px]">
          {slices.map((s) => (
            <div
              key={s.metal}
              className="flex items-center justify-between text-xs p-1.5 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-md shrink-0 shadow-xs"
                  style={{ backgroundColor: s.color }}
                ></span>
                <span className="font-bold text-slate-800">
                  {METALS_METADATA[s.metal]?.name || s.metal} ({s.metal})
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="text-slate-500 font-semibold">{s.count}</span>
                <span className="text-slate-400 text-[11px]">({s.percentage}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex justify-between">
        <span>Highest frequency: <strong>{entries[0]?.[0]}</strong></span>
        <span>Parameters contributing: <strong>{entries.length} metals</strong></span>
      </div>
    </div>
  );
};

interface MetalAveragesChartProps {
  stats: DatasetStatistics;
  standard: StandardType;
}

export const MetalAveragesChart: React.FC<MetalAveragesChartProps> = ({
  stats,
  standard,
}) => {
  const metals = ['Cr', 'Mn', 'Fe', 'Ni', 'Cu', 'Zn', 'As', 'Cd', 'Pb'];
  const limits = standard === 'WHO' ? STANDARDS_WHO : STANDARDS_BIS;

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Observed Mean Concentrations vs {standard} Allowable Limits
          </h3>
          <p className="text-xs text-slate-500">
            Log-scaled comparison of groundwater samples against drinking safety thresholds
          </p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-slate-100 text-slate-700">
          Units: mg/L
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-3">
        {metals.map((m) => {
          const colKey = `${m}_mg_L`;
          const summary = stats.metalsSummary[colKey];
          const observedMean = summary?.mean ?? 0;
          const maxVal = summary?.max ?? 0;
          const limit = limits[m] || 0.1;
          const ratio = limit > 0 ? (observedMean / limit) * 100 : 0;
          const exceeds = observedMean > limit;

          return (
            <div
              key={m}
              className={`p-3 rounded-xl border text-center transition-all ${
                exceeds
                  ? 'border-rose-300 bg-rose-50/50'
                  : ratio > 60
                  ? 'border-amber-200 bg-amber-50/40'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="text-xs font-bold text-slate-700 mb-1">{m}</div>
              <div className="text-[10px] text-slate-500 truncate mb-2">
                {METALS_METADATA[m]?.name}
              </div>

              <div className="text-xs font-black font-mono text-slate-900">
                {observedMean < 0.001
                  ? observedMean.toFixed(5)
                  : observedMean.toFixed(3)}
              </div>

              <div className="text-[10px] text-slate-400 mt-1 border-t border-slate-200 pt-1">
                Limit: {limit}
              </div>

              <div
                className={`mt-1 text-[9px] font-bold uppercase tracking-wider px-1 py-0.5 rounded ${
                  exceeds
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {exceeds ? 'Exceeds' : 'Within'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
