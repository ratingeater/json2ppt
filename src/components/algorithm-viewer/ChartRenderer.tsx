import type { ChartBlock } from './types';

const DEFAULT_COLORS = ['4a9d9c', 'd97642', '7c5cff', 'd94a9d', '3cc97a'];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const toColor = (hex?: string, fallback?: string) => {
  const normalized = (hex ?? fallback ?? '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(normalized)) return normalized.toLowerCase();
  return (fallback ?? DEFAULT_COLORS[0]).toLowerCase();
};

const niceMax = (value: number) => {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / Math.pow(10, exponent);
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return niceFraction * Math.pow(10, exponent);
};

export function ChartRenderer({ chart }: { chart: ChartBlock }) {
  const width = 1000;
  const height = 360;

  const paddingLeft = 64;
  const paddingRight = 24;
  const paddingTop = 22;
  const paddingBottom = 64;

  const plotW = width - paddingLeft - paddingRight;
  const plotH = height - paddingTop - paddingBottom;

  const labels = chart.labels ?? [];
  const series = chart.series ?? [];

  const stacked = Boolean(chart.options?.stacked);

  const valuesForScale = (() => {
    if (!labels.length || !series.length) return [0];
    if (!stacked) return series.flatMap((s) => s.values);
    return labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0));
  })();

  const rawMax = Math.max(...valuesForScale.map((v) => (Number.isFinite(v) ? v : 0)), 0);
  const yMax = chart.options?.yMax ?? niceMax(rawMax || 1);
  const yMin = chart.options?.yMin ?? 0;
  const safeYMax = yMax === yMin ? yMin + 1 : yMax;

  const yToPx = (v: number) => {
    const ratio = (clamp(v, yMin, safeYMax) - yMin) / (safeYMax - yMin);
    return paddingTop + plotH - ratio * plotH;
  };

  const xStep = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
  const xForIndex = (i: number) => paddingLeft + i * xStep;

  const barGroupW = labels.length ? plotW / labels.length : plotW;
  const barW = chart.type === 'bar' ? Math.max(10, barGroupW * 0.65) : 0;

  const showLegend = chart.options?.showLegend ?? series.length > 1;

  return (
    <div className="rounded-lg border border-border/30 bg-card/30 p-4">
      {chart.title && <h3 className="text-sm font-semibold text-foreground mb-2">{chart.title}</h3>}

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[240px]">
        {/* axes */}
        <line x1={paddingLeft} y1={paddingTop} x2={paddingLeft} y2={paddingTop + plotH} stroke="#3a3f4a" strokeWidth={2} />
        <line
          x1={paddingLeft}
          y1={paddingTop + plotH}
          x2={paddingLeft + plotW}
          y2={paddingTop + plotH}
          stroke="#3a3f4a"
          strokeWidth={2}
        />

        {/* y grid */}
        {Array.from({ length: 5 }).map((_, i) => {
          const t = i / 4;
          const yVal = yMin + (safeYMax - yMin) * (1 - t);
          const y = yToPx(yVal);
          return (
            <g key={`grid-${i}`}>
              <line x1={paddingLeft} y1={y} x2={paddingLeft + plotW} y2={y} stroke="#252930" strokeWidth={1} />
              <text x={paddingLeft - 10} y={y + 4} textAnchor="end" fontSize={18} fill="#808080">
                {Math.round(yVal * 100) / 100}
              </text>
            </g>
          );
        })}

        {/* bars */}
        {chart.type === 'bar' &&
          labels.map((label, i) => {
            const groupX = paddingLeft + i * barGroupW + (barGroupW - barW) / 2;

            if (stacked) {
              let acc = 0;
              return (
                <g key={`bar-stack-${i}`}>
                  {series.map((s, si) => {
                    const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                    const y1 = yToPx(acc);
                    acc += v;
                    const y2 = yToPx(acc);
                    const h = Math.max(0, y1 - y2);
                    return (
                      <rect
                        key={`bar-${i}-${si}`}
                        x={groupX}
                        y={y2}
                        width={barW}
                        height={h}
                        rx={6}
                        fill={`#${toColor(s.color, DEFAULT_COLORS[si % DEFAULT_COLORS.length])}`}
                      />
                    );
                  })}
                  <text x={groupX + barW / 2} y={paddingTop + plotH + 26} textAnchor="middle" fontSize={18} fill="#808080">
                    {label}
                  </text>
                </g>
              );
            }

            const perSeriesW = barW / Math.max(1, series.length);
            return (
              <g key={`bar-group-${i}`}>
                {series.map((s, si) => {
                  const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                  const y = yToPx(v);
                  const h = Math.max(0, paddingTop + plotH - y);
                  return (
                    <rect
                      key={`bar-${i}-${si}`}
                      x={groupX + si * perSeriesW}
                      y={y}
                      width={perSeriesW - 2}
                      height={h}
                      rx={6}
                      fill={`#${toColor(s.color, DEFAULT_COLORS[si % DEFAULT_COLORS.length])}`}
                    />
                  );
                })}
                <text x={groupX + barW / 2} y={paddingTop + plotH + 26} textAnchor="middle" fontSize={18} fill="#808080">
                  {label}
                </text>
              </g>
            );
          })}

        {/* lines */}
        {chart.type === 'line' &&
          series.map((s, si) => {
            const points = labels
              .map((_, i) => {
                const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                return `${xForIndex(i)},${yToPx(v)}`;
              })
              .join(' ');
            const color = `#${toColor(s.color, DEFAULT_COLORS[si % DEFAULT_COLORS.length])}`;
            return (
              <g key={`line-${si}`}>
                <polyline fill="none" stroke={color} strokeWidth={4} points={points} />
                {labels.map((_, i) => {
                  const v = Number.isFinite(s.values[i]) ? s.values[i] : 0;
                  return <circle key={`pt-${si}-${i}`} cx={xForIndex(i)} cy={yToPx(v)} r={6} fill={color} />;
                })}
              </g>
            );
          })}

        {/* x labels for line charts */}
        {chart.type === 'line' &&
          labels.map((label, i) => (
            <text key={`xlabel-${i}`} x={xForIndex(i)} y={paddingTop + plotH + 26} textAnchor="middle" fontSize={18} fill="#808080">
              {label}
            </text>
          ))}
      </svg>

      {showLegend && (
        <div className="mt-3 flex flex-wrap gap-3">
          {series.map((s, si) => {
            const color = `#${toColor(s.color, DEFAULT_COLORS[si % DEFAULT_COLORS.length])}`;
            return (
              <div key={`legend-${si}`} className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
                <span>{s.name ?? `Series ${si + 1}`}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

