import React from 'react';
import { HpiClassification } from '../types/water';
import { HPI_COLORS } from '../core/standards';

interface HpiGaugeProps {
  value: number;
  classification: HpiClassification;
  maxScale?: number;
  size?: 'sm' | 'md' | 'lg';
}

export const HpiGauge: React.FC<HpiGaugeProps> = ({
  value,
  classification,
  maxScale = 45,
  size = 'md',
}) => {
  const clampedValue = Math.min(Math.max(value, 0), maxScale);
  const percentage = (clampedValue / maxScale) * 100;
  
  // Angle: from -120 deg to +120 deg (total 240 deg span)
  const startAngle = -120;
  const totalAngle = 240;
  const needleAngle = startAngle + (percentage / 100) * totalAngle;

  const colorConfig = HPI_COLORS[classification] || HPI_COLORS['Excellent/Good'];

  const dimensions = {
    sm: { width: 140, height: 95, radius: 45, stroke: 10, fontSize: 'text-lg', labelSize: 'text-xs' },
    md: { width: 200, height: 130, radius: 68, stroke: 14, fontSize: 'text-2xl', labelSize: 'text-sm' },
    lg: { width: 260, height: 170, radius: 90, stroke: 18, fontSize: 'text-4xl', labelSize: 'text-base' },
  }[size];

  // Helper to calculate polar coordinates
  const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  };

  const describeArc = (x: number, y: number, radius: number, start: number, end: number) => {
    const startPoint = polarToCartesian(x, y, radius, end);
    const endPoint = polarToCartesian(x, y, radius, start);
    const largeArcFlag = end - start <= 180 ? '0' : '1';
    return `M ${startPoint.x} ${startPoint.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${endPoint.x} ${endPoint.y}`;
  };

  const cx = dimensions.width / 2;
  const cy = dimensions.height - 15;
  const r = dimensions.radius;

  // Arc segments based on HPI thresholds: 0-15 (Good), 15-30 (Moderate), 30-max (Critical)
  const angleAt15 = startAngle + (15 / maxScale) * totalAngle;
  const angleAt30 = startAngle + (30 / maxScale) * totalAngle;
  const endAngle = startAngle + totalAngle;

  const goodArc = describeArc(cx, cy, r, startAngle, angleAt15);
  const moderateArc = describeArc(cx, cy, r, angleAt15, angleAt30);
  const poorArc = describeArc(cx, cy, r, angleAt30, endAngle);

  // Needle tip
  const needleTip = polarToCartesian(cx, cy, r - 6, needleAngle + 90);

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: dimensions.width, height: dimensions.height }}>
        <svg
          width={dimensions.width}
          height={dimensions.height}
          className="overflow-visible"
        >
          {/* Background track */}
          <path
            d={describeArc(cx, cy, r, startAngle, endAngle)}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={dimensions.stroke}
            strokeLinecap="round"
          />

          {/* Segment 1: Good (0-15) */}
          <path
            d={goodArc}
            fill="none"
            stroke="#10b981"
            strokeWidth={dimensions.stroke}
            strokeLinecap="round"
            className="transition-all duration-300"
          />

          {/* Segment 2: Moderate (15-30) */}
          <path
            d={moderateArc}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={dimensions.stroke}
            className="transition-all duration-300"
          />

          {/* Segment 3: Poor (30+) */}
          <path
            d={poorArc}
            fill="none"
            stroke="#ef4444"
            strokeWidth={dimensions.stroke}
            strokeLinecap="round"
            className="transition-all duration-300"
          />

          {/* Needle indicator */}
          <line
            x1={cx}
            y1={cy}
            x2={needleTip.x}
            y2={needleTip.y}
            stroke="#1e293b"
            strokeWidth={size === 'sm' ? 2 : 3}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />

          {/* Center pivot hub */}
          <circle
            cx={cx}
            cy={cy}
            r={size === 'sm' ? 4 : 6}
            fill="#1e293b"
            stroke="#ffffff"
            strokeWidth={2}
          />
        </svg>

        {/* Value overlay at bottom */}
        <div
          className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center"
          style={{ transform: 'translateY(-2px)' }}
        >
          <span
            className={`font-black tracking-tight ${dimensions.fontSize}`}
            style={{ color: colorConfig.primary }}
          >
            {value.toFixed(1)}
          </span>
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            HPI Score
          </span>
        </div>
      </div>

      {/* Threshold markings */}
      <div className="flex justify-between w-full max-w-[200px] text-[10px] text-slate-400 font-medium px-2 mt-1">
        <span className="text-emerald-600 font-semibold">0 (Safe)</span>
        <span className="text-amber-600 font-semibold">15 (Threshold)</span>
        <span className="text-rose-600 font-semibold">30+ (Poor)</span>
      </div>
    </div>
  );
};
