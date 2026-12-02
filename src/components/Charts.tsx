import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DailyRevenuePoint,
  HistoricalCycleRecord,
  IotThresholdConfig,
  Language,
  MonthlySalesPoint,
  TelemetryPoint,
} from '../types/platform';

export const TelemetryYieldChart: React.FC<{ data: TelemetryPoint[] }> = ({ data }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 640;
  const height = 220;
  const padX = 38;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const temps = data.map((d) => d.temperature);
  const hums = data.map((d) => d.humidity);
  const yields = data.map((d) => d.yieldKg);

  const minTemp = Math.min(...temps) - 2;
  const maxTemp = Math.max(...temps) + 2;
  const minHum = 65;
  const maxHum = 98;
  const maxYield = Math.max(...yields, 100) * 1.15;

  const getX = (i: number) => padX + (i / Math.max(1, data.length - 1)) * plotW;
  const getTempY = (v: number) => padY + plotH - ((v - minTemp) / (maxTemp - minTemp || 1)) * plotH;
  const getHumY = (v: number) => padY + plotH - ((v - minHum) / (maxHum - minHum || 1)) * plotH;
  const getYieldY = (v: number) => padY + plotH - (v / maxYield) * plotH;

  const humPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getHumY(d.humidity).toFixed(1)}`)
    .join(' ');
  const tempPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getTempY(d.temperature).toFixed(1)}`)
    .join(' ');
  const yieldArea = [
    `M ${getX(0).toFixed(1)} ${(padY + plotH).toFixed(1)}`,
    ...data.map((d, i) => `L ${getX(i).toFixed(1)} ${getYieldY(d.yieldKg).toFixed(1)}`),
    `L ${getX(data.length - 1).toFixed(1)} ${(padY + plotH).toFixed(1)}`,
    'Z',
  ].join(' ');

  const activePoint = hoverIdx !== null ? data[hoverIdx] : data[data.length - 1];

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" />
            Kelembapan ({activePoint.humidity.toFixed(1)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500 inline-block" />
            Suhu ({activePoint.temperature.toFixed(1)}°C)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 bg-emerald-500/20 border border-emerald-500/40 inline-block" />
            Proyeksi Panen ({activePoint.yieldKg.toFixed(1)} kg)
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {activePoint.time} · {activePoint.co2Ppm} ppm CO2
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible select-none"
        role="img"
        aria-label="Microclimate telemetry and yield forecast chart"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + t * plotH;
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
          );
        })}

        <path d={yieldArea} className="fill-emerald-500/12" />
        <path d={humPath} fill="none" className="stroke-emerald-500" strokeWidth="2" />
        <path d={tempPath} fill="none" className="stroke-amber-500" strokeWidth="2" />

        {data.map((d, i) => {
          const x = getX(i);
          return (
            <g
              key={d.time + i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={x - plotW / Math.max(1, data.length) / 2}
                y={padY}
                width={plotW / Math.max(1, data.length)}
                height={plotH}
                fill="transparent"
              />
              {hoverIdx === i && (
                <line
                  x1={x}
                  x2={x}
                  y1={padY}
                  y2={padY + plotH}
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={x}
                cy={getHumY(d.humidity)}
                r={hoverIdx === i ? 4.5 : 2.5}
                className="fill-emerald-500"
              />
              <circle
                cx={x}
                cy={getTempY(d.temperature)}
                r={hoverIdx === i ? 4.5 : 2.5}
                className="fill-amber-500"
              />
              {(i % 2 === 0 || i === data.length - 1) && (
                <text
                  x={x}
                  y={height - 4}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {d.time}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const DailyRevenueBarChart: React.FC<{ data: DailyRevenuePoint[] }> = ({ data }) => {
  if (data.length === 0) return null;

  return (
    <div className="w-full h-52 text-slate-500 dark:text-slate-400">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="currentColor"
            strokeOpacity={0.14}
          />
          <XAxis
            dataKey="date"
            tick={{ fill: 'currentColor', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
            tickLine={false}
            axisLine={{ stroke: 'currentColor', strokeOpacity: 0.2 }}
          />
          <YAxis
            tick={{ fill: 'currentColor', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => `${(v / 1_000_000).toFixed(0)}Jt`}
          />
          <Tooltip
            cursor={{ fill: 'currentColor', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const item = payload[0]?.payload as DailyRevenuePoint | undefined;
              if (!item) return null;
              return (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white/95 dark:bg-[#0D131A]/95 px-3 py-2 shadow-lg text-xs space-y-1">
                  <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {item.date}
                  </p>
                  <p className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                    Rp {item.revenueIdr.toLocaleString('id-ID')}
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {item.ordersCount} order · {item.harvestKg} kg panen
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="revenueIdr"
            fill="#10B981"
            radius={[5, 5, 0, 0]}
            maxBarSize={32}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const KpiRevenueSparkline: React.FC<{ data: DailyRevenuePoint[] }> = ({ data }) => {
  if (data.length === 0) return null;
  return (
    <div className="w-full h-16">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id="kpiRevSparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const item = payload[0]?.payload as DailyRevenuePoint | undefined;
              if (!item) return null;
              return (
                <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D131A] px-2.5 py-1.5 shadow-md text-[11px]">
                  <span className="font-mono text-slate-500 dark:text-slate-400">{item.date}: </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    Rp {(item.revenueIdr / 1_000_000).toFixed(2)} Jt
                  </span>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="revenueIdr"
            stroke="#10B981"
            strokeWidth={2}
            fill="url(#kpiRevSparkFill)"
            dot={false}
            activeDot={{ r: 3.5, fill: '#10B981', stroke: '#ffffff', strokeWidth: 1.5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const KpiMonthlyMiniBars: React.FC<{ data: MonthlySalesPoint[] }> = ({ data }) => {
  if (data.length === 0) return null;
  return (
    <div className="w-full h-16">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 2 }} barGap={2}>
          <Tooltip
            cursor={{ fill: 'currentColor', fillOpacity: 0.06 }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const item = payload[0]?.payload as MonthlySalesPoint | undefined;
              if (!item) return null;
              return (
                <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D131A] px-2.5 py-1.5 shadow-md text-[11px] space-y-0.5">
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {item.month} 2026
                  </div>
                  <div className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                    Bruto: Rp {(item.revenueIdr / 1_000_000).toFixed(1)} Jt
                  </div>
                  <div className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    Petani: Rp {(item.coopShareIdr / 1_000_000).toFixed(1)} Jt
                  </div>
                </div>
              );
            }}
          />
          <Bar
            dataKey="revenueIdr"
            fill="#94A3B8"
            fillOpacity={0.45}
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="coopShareIdr"
            fill="#10B981"
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const MonthlyPerformanceChart: React.FC<{ data: MonthlySalesPoint[] }> = ({ data }) => {
  const maxVal = Math.max(...data.map((d) => d.revenueIdr), 1);

  return (
    <div className="space-y-3">
      {data.map((row) => {
        const revPct = Math.round((row.revenueIdr / maxVal) * 100);
        const coopPct = Math.round((row.coopShareIdr / maxVal) * 100);
        return (
          <div key={row.month} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">{row.month} 2026</span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Rp {(row.revenueIdr / 1_000_000).toFixed(1)} Jt · Margin {row.marginPct}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
              <div
                className="h-full bg-slate-400/50 dark:bg-slate-600 rounded"
                style={{ width: `${revPct}%` }}
              />
              <div
                className="h-full bg-emerald-500 rounded absolute top-0 left-0"
                style={{ width: `${coopPct}%` }}
              />
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
          Bagi Hasil Petani (80%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-400/50 dark:bg-slate-600 inline-block" />
          Total Penjualan Bruto
        </span>
      </div>
    </div>
  );
};

type TelemetryMode = 'overview' | 'climate' | 'co2_yield';

interface TelemetryTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{
    payload?: TelemetryPoint;
  }>;
  lang: Language;
}

const CHART_COPY: Record<
  Language,
  {
    subtitle: string;
    modes: Record<TelemetryMode, string>;
    tempLabel: string;
    humLabel: string;
    co2Label: string;
    yieldLabel: string;
    targetRh: string;
    co2Limit: string;
    optimalRhZone: string;
    emptyMsg: string;
    latest: string;
    range: string;
    trend: string;
    optimalStatus: string;
    adjustStatus: string;
    ventNormal: string;
    ventHigh: string;
    samples: string;
  }
> = {
  id: {
    subtitle: 'Tren mikroklimat real-time, ambang batas optimal budidaya, dan proyeksi panen',
    modes: {
      overview: 'Semua Sinyal',
      climate: 'Suhu & Kelembapan',
      co2_yield: 'CO₂ & Panen',
    },
    tempLabel: 'Suhu (°C)',
    humLabel: 'Kelembapan (%)',
    co2Label: 'CO₂ (ppm)',
    yieldLabel: 'Proyeksi Panen (kg)',
    targetRh: 'Target RH',
    co2Limit: 'Batas Ventilasi (900 ppm)',
    optimalRhZone: 'Zona RH Optimal 80–90%',
    emptyMsg: 'Belum ada riwayat telemetri sensor untuk ditampilkan.',
    latest: 'Terkini',
    range: 'Rentang',
    trend: 'Tren',
    optimalStatus: 'Optimal',
    adjustStatus: 'Perlu Penyesuaian',
    ventNormal: 'Sirkulasi Baik',
    ventHigh: 'Perlu Exhaust',
    samples: 'titik data',
  },
  en: {
    subtitle: 'Real-time microclimate trajectories, optimal fruiting thresholds, and yield trends',
    modes: {
      overview: 'All Signals',
      climate: 'Temp & Humidity',
      co2_yield: 'CO₂ & Yield',
    },
    tempLabel: 'Temperature (°C)',
    humLabel: 'Humidity (%)',
    co2Label: 'CO₂ (ppm)',
    yieldLabel: 'Projected Yield (kg)',
    targetRh: 'Target RH',
    co2Limit: 'Ventilation Limit (900 ppm)',
    optimalRhZone: 'Optimal RH Zone 80–90%',
    emptyMsg: 'No sensor telemetry history available yet.',
    latest: 'Latest',
    range: 'Range',
    trend: 'Trend',
    optimalStatus: 'Optimal',
    adjustStatus: 'Needs Tuning',
    ventNormal: 'Good Airflow',
    ventHigh: 'Exhaust Needed',
    samples: 'samples',
  },
  ar: {
    subtitle: 'اتجاهات المناخ الدقيق الفورية ونطاقات النمو المثالية وتوقعات الحصاد',
    modes: {
      overview: 'كل المؤشرات',
      climate: 'الحرارة والرطوبة',
      co2_yield: 'CO₂ والإنتاج',
    },
    tempLabel: 'الحرارة (°C)',
    humLabel: 'الرطوبة (%)',
    co2Label: 'CO₂ (ppm)',
    yieldLabel: 'الإنتاج المتوقع (kg)',
    targetRh: 'الرطوبة المستهدفة',
    co2Limit: 'حد التهوية (900 ppm)',
    optimalRhZone: 'النطاق المثالي 80–90%',
    emptyMsg: 'لا توجد بيانات قياس تاريخية متاحة بعد.',
    latest: 'الأحدث',
    range: 'النطاق',
    trend: 'الاتجاه',
    optimalStatus: 'مثالي',
    adjustStatus: 'يحتاج ضبط',
    ventNormal: 'تهوية جيدة',
    ventHigh: 'تهوية مطلوبة',
    samples: 'قراءات',
  },
};

const TelemetryTooltip: React.FC<TelemetryTooltipProps> = ({
  active,
  label,
  payload,
  lang,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const copy = CHART_COPY[lang];
  const rhOk = point.humidity >= 78 && point.humidity <= 92;
  const co2Ok = point.co2Ppm < 900;

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white/95 dark:bg-[#0D131A]/95 backdrop-blur-sm px-3.5 py-2.5 shadow-lg text-xs min-w-[215px]">
      <div className="flex items-center justify-between gap-4 pb-1.5 mb-1.5 border-b border-slate-200 dark:border-slate-800">
        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
          {String(label ?? point.time)}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {rhOk ? copy.optimalStatus : copy.adjustStatus}
        </span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-xs bg-emerald-500 shrink-0" />
            {copy.humLabel}
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
            {point.humidity.toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-xs bg-amber-500 shrink-0" />
            {copy.tempLabel}
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
            {point.temperature.toFixed(1)}°C
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-xs bg-sky-500 shrink-0" />
            {copy.co2Label}
          </span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
            {point.co2Ppm} ppm
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800/80">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-xs bg-violet-500 shrink-0" />
            {copy.yieldLabel}
          </span>
          <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
            {point.yieldKg.toFixed(1)} kg
          </span>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
          CO₂: {co2Ok ? copy.ventNormal : copy.ventHigh}
        </div>
      </div>
    </div>
  );
};

export const DetailedTelemetryTrendsChart: React.FC<{
  data: TelemetryPoint[];
  lang: Language;
  title: string;
  targetHumidityAvg?: number;
  thresholds?: IotThresholdConfig;
}> = ({ data, lang, title, targetHumidityAvg = 85, thresholds }) => {
  const copy = CHART_COPY[lang];
  const [mode, setMode] = useState<TelemetryMode>('overview');
  const [visibleSeries, setVisibleSeries] = useState({
    humidity: true,
    temperature: true,
    co2Ppm: true,
    yieldKg: true,
  });

  const stats = useMemo(() => {
    if (data.length === 0) return null;
    const first = data[0];
    const last = data[data.length - 1];
    const temps = data.map((d) => d.temperature);
    const hums = data.map((d) => d.humidity);
    const co2s = data.map((d) => d.co2Ppm);
    const yields = data.map((d) => d.yieldKg);

    const fmtDelta = (val: number, decimals: number, unit: string) => {
      const rounded = Number(val.toFixed(decimals));
      const sign = rounded > 0 ? '+' : '';
      return `${sign}${rounded.toFixed(decimals)}${unit}`;
    };

    return {
      last,
      tempMin: Math.min(...temps),
      tempMax: Math.max(...temps),
      tempDelta: fmtDelta(last.temperature - first.temperature, 1, '°C'),
      humMin: Math.min(...hums),
      humMax: Math.max(...hums),
      humDelta: fmtDelta(last.humidity - first.humidity, 1, '%'),
      co2Min: Math.min(...co2s),
      co2Max: Math.max(...co2s),
      co2Delta: fmtDelta(last.co2Ppm - first.co2Ppm, 0, ' ppm'),
      yieldMin: Math.min(...yields),
      yieldMax: Math.max(...yields),
      yieldDelta: fmtDelta(last.yieldKg - first.yieldKg, 1, ' kg'),
    };
  }, [data]);

  const toggleSeries = (key: keyof typeof visibleSeries) => {
    setVisibleSeries((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && activeCount <= 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  if (data.length === 0 || !stats) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        {copy.emptyMsg}
      </div>
    );
  }

  const showHumidity = mode === 'climate' || (mode === 'overview' && visibleSeries.humidity);
  const showTemperature = mode === 'climate' || (mode === 'overview' && visibleSeries.temperature);
  const showCo2 = mode === 'co2_yield' || (mode === 'overview' && visibleSeries.co2Ppm);
  const showYield = mode === 'co2_yield' || (mode === 'overview' && visibleSeries.yieldKg);

  return (
    <div className="space-y-4">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {data.length} {copy.samples} · {stats.last.time}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 self-start lg:self-auto">
          {(['overview', 'climate', 'co2_yield'] as TelemetryMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === m
                  ? 'bg-white dark:bg-[#111921] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {copy.modes[m]}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Trend Metrics Strip (Unboxed, Tabular Numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800/80">
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{copy.humLabel}</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {stats.humDelta}
            </span>
          </div>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.last.humidity.toFixed(1)}%
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {copy.range}: {stats.humMin.toFixed(1)}–{stats.humMax.toFixed(1)}%
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{copy.tempLabel}</span>
            <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {stats.tempDelta}
            </span>
          </div>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.last.temperature.toFixed(1)}°C
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {copy.range}: {stats.tempMin.toFixed(1)}–{stats.tempMax.toFixed(1)}°C
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{copy.co2Label}</span>
            <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
              {stats.co2Delta}
            </span>
          </div>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.last.co2Ppm} ppm
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {copy.range}: {stats.co2Min}–{stats.co2Max} ppm
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{copy.yieldLabel}</span>
            <span className="font-mono tabular-nums text-violet-600 dark:text-violet-400">
              {stats.yieldDelta}
            </span>
          </div>
          <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.last.yieldKg.toFixed(1)} kg
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {copy.range}: {stats.yieldMin.toFixed(1)}–{stats.yieldMax.toFixed(1)} kg
          </p>
        </div>
      </div>

      {/* Interactive Series Filter Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'overview' ? (
            <>
              <button
                type="button"
                onClick={() => toggleSeries('humidity')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  visibleSeries.humidity
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" />
                {copy.humLabel}
              </button>
              <button
                type="button"
                onClick={() => toggleSeries('temperature')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  visibleSeries.temperature
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className="w-2.5 h-0.5 bg-amber-500 inline-block" />
                {copy.tempLabel}
              </button>
              <button
                type="button"
                onClick={() => toggleSeries('co2Ppm')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  visibleSeries.co2Ppm
                    ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500/70 inline-block" />
                {copy.co2Label}
              </button>
              <button
                type="button"
                onClick={() => toggleSeries('yieldKg')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  visibleSeries.yieldKg
                    ? 'border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className="w-2.5 h-0.5 bg-violet-500 inline-block" />
                {copy.yieldLabel}
              </button>
            </>
          ) : mode === 'climate' ? (
            <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" />
                {copy.humLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-amber-500 inline-block" />
                {copy.tempLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-emerald-500/15 border border-emerald-500/40 inline-block" />
                {thresholds?.enabled
                  ? `${thresholds.humidityMinPct}–${thresholds.humidityMaxPct}% RH`
                  : copy.optimalRhZone}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500/75 inline-block" />
                {copy.co2Label}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" />
                {copy.yieldLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t border-dashed border-amber-500 inline-block" />
                {thresholds?.enabled ? `${thresholds.co2MaxPpm} ppm` : copy.co2Limit}
              </span>
            </div>
          )}
        </div>

        {(mode === 'overview' || mode === 'climate') && showHumidity && (
          <span className="text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {copy.targetRh}: {targetHumidityAvg}%
          </span>
        )}
      </div>

      {/* Recharts Multi-Axis Visualization */}
      <div className="w-full h-[300px] sm:h-[320px] text-slate-500 dark:text-slate-400">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
          >
            <defs>
              <linearGradient id="kaffahHumidityFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="kaffahYieldFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="currentColor"
              strokeOpacity={0.14}
            />

            <XAxis
              dataKey="time"
              tick={{ fill: 'currentColor', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              tickLine={false}
              axisLine={{ stroke: 'currentColor', strokeOpacity: 0.2 }}
              minTickGap={16}
            />

            {/* Primary Left Axis: Humidity (%) or CO2 (ppm) */}
            {mode === 'co2_yield' ? (
              <YAxis
                yAxisId="co2"
                domain={[400, (max: number) => Math.max(1000, Math.ceil(max / 100) * 100)]}
                tick={{ fill: '#0EA5E9', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={(v: number) => `${v}`}
              />
            ) : (
              <YAxis
                yAxisId="humidity"
                domain={[65, 100]}
                tick={{ fill: '#10B981', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={(v: number) => `${v}%`}
              />
            )}

            {/* Right Axis: Temperature (°C) or Yield (kg) */}
            {mode === 'co2_yield' ? (
              <YAxis
                yAxisId="yield"
                orientation="right"
                domain={['dataMin - 10', 'dataMax + 15']}
                tick={{ fill: '#10B981', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={(v: number) => `${Math.round(v)}kg`}
              />
            ) : (
              <YAxis
                yAxisId="temp"
                orientation="right"
                domain={[18, 32]}
                tick={{ fill: '#F59E0B', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={(v: number) => `${v}°`}
              />
            )}

            {/* Hidden auxiliary axes for Overview mode so CO2 & Yield scale cleanly */}
            {mode === 'overview' && (
              <>
                <YAxis yAxisId="co2" domain={[300, 1400]} hide />
                <YAxis yAxisId="yield" domain={['dataMin - 20', 'dataMax + 20']} hide />
              </>
            )}

            <Tooltip
              content={(props) => (
                <TelemetryTooltip
                  active={props.active}
                  label={props.label}
                  payload={props.payload}
                  lang={lang}
                />
              )}
            />

            {mode === 'climate' && showHumidity && (
              <ReferenceArea
                yAxisId="humidity"
                y1={thresholds?.enabled ? thresholds.humidityMinPct : 80}
                y2={thresholds?.enabled ? thresholds.humidityMaxPct : 90}
                fill="#10B981"
                fillOpacity={0.07}
              />
            )}

            {mode === 'climate' && showTemperature && thresholds?.enabled && (
              <ReferenceLine
                yAxisId="temp"
                y={thresholds.tempMaxC}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                strokeOpacity={0.7}
              />
            )}

            {(mode === 'overview' || mode === 'climate') && showHumidity && (
              <ReferenceLine
                yAxisId="humidity"
                y={targetHumidityAvg}
                stroke="#10B981"
                strokeDasharray="4 4"
                strokeOpacity={0.65}
              />
            )}

            {mode === 'co2_yield' && (
              <ReferenceLine
                yAxisId="co2"
                y={thresholds?.enabled ? thresholds.co2MaxPpm : 900}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
            )}

            {showCo2 && (
              <Bar
                yAxisId="co2"
                dataKey="co2Ppm"
                name={copy.co2Label}
                fill="#0EA5E9"
                fillOpacity={mode === 'co2_yield' ? 0.72 : 0.25}
                radius={[4, 4, 0, 0]}
                barSize={mode === 'co2_yield' ? 22 : 14}
                isAnimationActive={false}
              />
            )}

            {showHumidity && (
              <Area
                yAxisId="humidity"
                type="monotone"
                dataKey="humidity"
                name={copy.humLabel}
                stroke="#10B981"
                strokeWidth={2.2}
                fill="url(#kaffahHumidityFill)"
                dot={{ r: 3, fill: '#10B981', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#10B981', stroke: '#ffffff', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            )}

            {showYield && (
              <Area
                yAxisId="yield"
                type="monotone"
                dataKey="yieldKg"
                name={copy.yieldLabel}
                stroke={mode === 'co2_yield' ? '#10B981' : '#8B5CF6'}
                strokeWidth={mode === 'co2_yield' ? 2.5 : 2}
                strokeDasharray={mode === 'overview' ? '5 3' : undefined}
                fill={mode === 'co2_yield' ? 'url(#kaffahHumidityFill)' : 'url(#kaffahYieldFill)'}
                dot={{
                  r: 3,
                  fill: mode === 'co2_yield' ? '#10B981' : '#8B5CF6',
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 5,
                  fill: mode === 'co2_yield' ? '#10B981' : '#8B5CF6',
                  stroke: '#ffffff',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            )}

            {showTemperature && (
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="temperature"
                name={copy.tempLabel}
                stroke="#F59E0B"
                strokeWidth={2.2}
                dot={{ r: 3, fill: '#F59E0B', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#F59E0B', stroke: '#ffffff', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

interface HistoricalChartPoint {
  cycle: string;
  actualKg: number;
  projectedKg: number | null;
  avgBePct: number;
}

export const HistoricalHarvestPatternChart: React.FC<{
  cycles: HistoricalCycleRecord[];
  projectedNextCycleKg?: number;
  avgProjectedBePct?: number;
  lang: Language;
}> = ({ cycles, projectedNextCycleKg, avgProjectedBePct, lang }) => {
  const chartData = useMemo<HistoricalChartPoint[]>(() => {
    if (cycles.length === 0) return [];
    const byCycle = new Map<number, HistoricalCycleRecord[]>();
    for (const c of cycles) {
      const arr = byCycle.get(c.cycleNumber) ?? [];
      arr.push(c);
      byCycle.set(c.cycleNumber, arr);
    }

    const sortedKeys = Array.from(byCycle.keys()).sort((a, b) => a - b);
    const points: HistoricalChartPoint[] = sortedKeys.map((num) => {
      const list = byCycle.get(num) ?? [];
      const totalKg = Number(list.reduce((s, x) => s + x.yieldKg, 0).toFixed(1));
      const avgBe = Number(
        (list.reduce((s, x) => s + x.biologicalEfficiencyPct, 0) / Math.max(1, list.length)).toFixed(
          1,
        ),
      );
      const prefix = lang === 'en' ? 'Cycle' : lang === 'ar' ? 'دورة' : 'Siklus';
      return {
        cycle: `${prefix} ${num}`,
        actualKg: totalKg,
        projectedKg: null,
        avgBePct: avgBe,
      };
    });

    if (typeof projectedNextCycleKg === 'number' && projectedNextCycleKg > 0) {
      const nextLabel =
        lang === 'en' ? 'Next (AI)' : lang === 'ar' ? 'التالي (AI)' : 'Berikutnya (AI)';
      points.push({
        cycle: nextLabel,
        actualKg: 0,
        projectedKg: Number(projectedNextCycleKg.toFixed(1)),
        avgBePct: Number((avgProjectedBePct ?? 82.0).toFixed(1)),
      });
    }
    return points;
  }, [cycles, projectedNextCycleKg, avgProjectedBePct, lang]);

  if (chartData.length === 0) return null;

  const actualLabel =
    lang === 'en' ? 'Historical Yield' : lang === 'ar' ? 'الحصاد التاريخي' : 'Panen Historis';
  const aiLabel =
    lang === 'en' ? 'AI Scheduled Target' : lang === 'ar' ? 'الهدف المجدول' : 'Target Jadwal AI';
  const beLabel =
    lang === 'en' ? 'Bio Efficiency' : lang === 'ar' ? 'الكفاءة البيولوجية' : 'Efisiensi Biologis';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-400/75 dark:bg-slate-500 inline-block" />
          {actualLabel} (kg)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
          {aiLabel} (kg)
        </span>
      </div>

      <div className="w-full h-48 text-slate-500 dark:text-slate-400">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="currentColor"
              strokeOpacity={0.14}
            />
            <XAxis
              dataKey="cycle"
              tick={{ fill: 'currentColor', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              tickLine={false}
              axisLine={{ stroke: 'currentColor', strokeOpacity: 0.2 }}
            />
            <YAxis
              tick={{ fill: 'currentColor', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${Math.round(v)}kg`}
            />
            <Tooltip
              cursor={{ fill: 'currentColor', fillOpacity: 0.06 }}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const item = payload[0]?.payload as HistoricalChartPoint | undefined;
                if (!item) return null;
                const val = item.projectedKg ?? item.actualKg;
                return (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white/95 dark:bg-[#0D131A]/95 px-3 py-2 shadow-lg text-xs space-y-1">
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {item.cycle}
                    </p>
                    <p
                      className={`font-mono tabular-nums font-semibold ${
                        item.projectedKg !== null
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {val.toFixed(1)} kg
                    </p>
                    <p className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {beLabel}: {item.avgBePct}%
                    </p>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="actualKg"
              fill="#64748B"
              fillOpacity={0.65}
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            />
            <Bar
              dataKey="projectedKg"
              fill="#10B981"
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

