import { useState } from 'react';
import { TrendingDown, Info } from 'lucide-react';
import { STORES } from '../data/demoCatalog.ts';
import { formatInr } from '../types/deals.ts';
import type { PriceHistoryPoint } from '../types/deals.ts';

interface PriceHistoryChartProps {
  history: PriceHistoryPoint[] | null;
  note: string;
}

export function PriceHistoryChart({ history, note }: PriceHistoryChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!history || history.length < 2) {
    return (
      <section className="bg-slate-50 border border-slate-200 rounded-xl p-6">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Price History
            </h2>
            <p className="mt-1 text-sm text-slate-600">{note}</p>
          </div>
        </div>
      </section>
    );
  }

  const prices = history.map((h) => h.lowestPriceInr);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const paddingRange = Math.max(maxPrice - minPrice, Math.round(minPrice * 0.05), 100);
  const yMin = minPrice - paddingRange * 0.25;
  const yMax = maxPrice + paddingRange * 0.25;

  const width = 640;
  const height = 190;
  const padX = 24;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const points = history.map((point, idx) => {
    const x = padX + (idx / (history.length - 1)) * innerW;
    const normalizedY = (point.lowestPriceInr - yMin) / (yMax - yMin);
    const y = padY + innerH - normalizedY * innerH;
    return { ...point, x, y };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];
  const activeStoreName = STORES[activePoint.storeId]?.name ?? activePoint.storeId;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-slate-900">
              30-Day Price History
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{note}</p>
        </div>

        <div className="text-left sm:text-right">
          <div className="text-xs text-slate-500">
            {activePoint.dateLabel} · {activeStoreName}
          </div>
          <div className="font-display text-lg font-bold text-slate-900 tabular-nums">
            {formatInr(activePoint.lowestPriceInr)}
          </div>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-44 sm:h-48 overflow-visible"
          role="img"
          aria-label="30-day lowest verified price trend"
        >
          <defs>
            <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal reference gridlines */}
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padY + innerH * ratio;
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="4 4"
              />
            );
          })}

          <path d={areaPath} fill="url(#priceAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((pt, idx) => {
            const isSelected = (hoveredIdx ?? points.length - 1) === idx;
            return (
              <g key={pt.dateLabel}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 6 : 4}
                  fill={isSelected ? '#6D28D9' : '#2563EB'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={18}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  tabIndex={0}
                  aria-label={`${pt.dateLabel}: ${formatInr(pt.lowestPriceInr)} on ${STORES[pt.storeId]?.name}`}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-3">
        <span>
          30-Day High:{' '}
          <strong className="font-mono text-slate-700 tabular-nums">
            {formatInr(maxPrice)}
          </strong>
        </span>
        <span>
          30-Day Low:{' '}
          <strong className="font-mono text-blue-700 tabular-nums">
            {formatInr(minPrice)}
          </strong>
        </span>
      </div>
    </section>
  );
}
