import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Droplets,
  Fan,
  Gauge,
  LayoutGrid,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  IotThresholdConfig,
  KumbungNode,
  Language,
  TelemetryPoint,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import { DetailedTelemetryTrendsChart } from '../Charts';
import { ExportToolbar } from '../ExportToolbar';

export const DEFAULT_IOT_THRESHOLDS: IotThresholdConfig = {
  enabled: true,
  tempMinC: 20,
  tempMaxC: 26,
  humidityMinPct: 78,
  humidityMaxPct: 92,
  co2MaxPpm: 900,
};

interface IotKumbungViewProps {
  lang: Language;
  kumbungs: KumbungNode[];
  telemetryHistory: TelemetryPoint[];
  searchQuery: string;
  thresholds: IotThresholdConfig;
  onUpdateThresholds: (next: IotThresholdConfig) => void;
  onActuate: (
    kumbungId: string,
    patch: Partial<
      Pick<
        KumbungNode,
        | 'mistingActive'
        | 'exhaustActive'
        | 'uvSterilizerActive'
        | 'autoMode'
        | 'targetTemp'
        | 'targetHumidity'
      >
    >,
  ) => void;
}

interface ChamberBreach {
  metric: 'temp' | 'humidity' | 'co2';
  message: string;
}

const ALERT_COPY: Record<
  Language,
  {
    panelTitle: string;
    panelSubtitle: string;
    monitoringOn: string;
    monitoringOff: string;
    tempMin: string;
    tempMax: string;
    humMin: string;
    humMax: string;
    co2Max: string;
    applyBtn: string;
    resetBtn: string;
    savedNote: string;
    warningBannerTitle: string;
    normalBannerTitle: string;
    normalBannerDesc: string;
    limitLabel: string;
    tempLow: string;
    tempHigh: string;
    humLow: string;
    humHigh: string;
    co2High: string;
    mapTitle: string;
    mapSubtitle: string;
    intakeCorridor: string;
    harvestCorridor: string;
    inspectorTitle: string;
    selectedLabel: string;
    inspectAction: string;
    deepSensorsTitle: string;
    luxLabel: string;
    substrateLabel: string;
    targetTempLabel: string;
    targetHumLabel: string;
    actuatorsTitle: string;
    optimalRange: string;
    activeRelays: string;
    noRelaysActive: string;
    lastUpdated: string;
  }
> = {
  id: {
    panelTitle: 'Pengaturan Peringatan Ambang Batas Sensor',
    panelSubtitle:
      'Tetapkan batas suhu, kelembapan, dan CO₂. Pelanggaran memicu peringatan visual dasbor dan notifikasi otomatis.',
    monitoringOn: 'Pemantauan Aktif',
    monitoringOff: 'Pemantauan Nonaktif',
    tempMin: 'Suhu Min (°C)',
    tempMax: 'Suhu Maks (°C)',
    humMin: 'Kelembapan Min (%)',
    humMax: 'Kelembapan Maks (%)',
    co2Max: 'CO₂ Maks (ppm)',
    applyBtn: 'Terapkan Ambang Batas',
    resetBtn: 'Reset Standar',
    savedNote: 'Ambang batas aktif diperbarui',
    warningBannerTitle: 'Peringatan Ambang Batas Lingkungan Terdeteksi',
    normalBannerTitle: 'Semua Unit Kumbung Dalam Batas Optimal',
    normalBannerDesc: 'Tidak ada pelanggaran suhu, kelembapan, atau CO₂ saat ini.',
    limitLabel: 'Batas',
    tempLow: 'Suhu rendah',
    tempHigh: 'Suhu tinggi',
    humLow: 'Kelembapan rendah',
    humHigh: 'Kelembapan tinggi',
    co2High: 'CO₂ tinggi',
    mapTitle: 'Peta Tata Letak Visual Kumbung Jamur',
    mapSubtitle:
      'Klik unit kumbung pada denah zona untuk memeriksa detail sensor mendalam dan mengendalikan aktuator secara individual.',
    intakeCorridor: 'Jalur Udara Segar HEPA & Pipa Misting Sentral',
    harvestCorridor: 'Koridor Panen Rantai Dingin & Sanitasi UV-C',
    inspectorTitle: 'Inspektor Sensor & Kendali Individual',
    selectedLabel: 'Terpilih',
    inspectAction: 'Klik untuk detail',
    deepSensorsTitle: 'Profil Telemetri Sensor Mendalam',
    luxLabel: 'Cahaya (Lux)',
    substrateLabel: 'Substrat Baglog',
    targetTempLabel: 'Target Suhu Otomatis',
    targetHumLabel: 'Target Kelembapan Otomatis',
    actuatorsTitle: 'Kendali Aktuator Relay Individual',
    optimalRange: 'Rentang kalibrasi',
    activeRelays: 'Aktuator aktif',
    noRelaysActive: 'Siaga (tidak ada relay aktif)',
    lastUpdated: 'Pembaruan sensor',
  },
  en: {
    panelTitle: 'Environmental Threshold Alert Rules',
    panelSubtitle:
      'Set temperature, humidity, and CO₂ limits. Breaches trigger dashboard visual warnings and real-time notifications.',
    monitoringOn: 'Alerts Enabled',
    monitoringOff: 'Alerts Paused',
    tempMin: 'Min Temp (°C)',
    tempMax: 'Max Temp (°C)',
    humMin: 'Min Humidity (%)',
    humMax: 'Max Humidity (%)',
    co2Max: 'Max CO₂ (ppm)',
    applyBtn: 'Apply Thresholds',
    resetBtn: 'Reset Defaults',
    savedNote: 'Active threshold rules updated',
    warningBannerTitle: 'Environmental Threshold Warning Triggered',
    normalBannerTitle: 'All Chambers Within Optimal Thresholds',
    normalBannerDesc: 'No temperature, humidity, or CO₂ breaches detected.',
    limitLabel: 'Limit',
    tempLow: 'Low temp',
    tempHigh: 'High temp',
    humLow: 'Low humidity',
    humHigh: 'High humidity',
    co2High: 'High CO₂',
    mapTitle: 'Visual Mushroom Chamber Layout Map',
    mapSubtitle:
      'Click any chamber bay on the facility layout to inspect deep sensor telemetry and control actuators individually.',
    intakeCorridor: 'HEPA Fresh-Air Manifold & Central Misting Line',
    harvestCorridor: 'Cold-Chain Harvest Corridor & UV-C Sanitization',
    inspectorTitle: 'Deep Sensor Inspector & Individual Control',
    selectedLabel: 'Selected',
    inspectAction: 'Click to inspect',
    deepSensorsTitle: 'Deep Sensor Telemetry Profile',
    luxLabel: 'Light (Lux)',
    substrateLabel: 'Baglog Substrate',
    targetTempLabel: 'Auto Target Temperature',
    targetHumLabel: 'Auto Target Humidity',
    actuatorsTitle: 'Individual Relay Actuator Controls',
    optimalRange: 'Calibration range',
    activeRelays: 'Active relays',
    noRelaysActive: 'Standby (all relays idle)',
    lastUpdated: 'Sensor update',
  },
  ar: {
    panelTitle: 'إعدادات تنبيهات حدود المستشعرات',
    panelSubtitle:
      'حدد حدود الحرارة والرطوبة وCO₂ لتفعيل تحذير مرئي في لوحة التحكم وإرسال إشعار فوري.',
    monitoringOn: 'المراقبة مفعلة',
    monitoringOff: 'المراقبة متوقفة',
    tempMin: 'أدنى حرارة (°C)',
    tempMax: 'أقصى حرارة (°C)',
    humMin: 'أدنى رطوبة (%)',
    humMax: 'أقصى رطوبة (%)',
    co2Max: 'أقصى CO₂ (ppm)',
    applyBtn: 'تطبيق الحدود',
    resetBtn: 'إعادة ضبط',
    savedNote: 'تم تحديث حدود التنبيهات',
    warningBannerTitle: 'تم اكتشاف تجاوز لحدود البيئة الزراعية',
    normalBannerTitle: 'جميع غرف الفطر ضمن الحدود المثالية',
    normalBannerDesc: 'لا توجد تجاوزات للحرارة أو الرطوبة أو ثاني أكسيد الكربون.',
    limitLabel: 'الحد',
    tempLow: 'حرارة منخفضة',
    tempHigh: 'حرارة مرتفعة',
    humLow: 'رطوبة منخفضة',
    humHigh: 'رطوبة مرتفعة',
    co2High: 'CO₂ مرتفع',
    mapTitle: 'خريطة التخطيط المرئي لغرف الفطر',
    mapSubtitle:
      'انقر على أي غرفة في المخطط لعرض تفاصيل المستشعرات العميقة والتحكم بالمشغلات بشكل فردي.',
    intakeCorridor: 'ممر الهواء النقي وخط الرذاذ المركزي',
    harvestCorridor: 'ممر الحصاد وسلسلة التبريد والتعقيم',
    inspectorTitle: 'فاحص المستشعرات والتحكم الفردي',
    selectedLabel: 'محدد',
    inspectAction: 'انقر للتفاصيل',
    deepSensorsTitle: 'ملف قراءات المستشعرات العميقة',
    luxLabel: 'الإضاءة (Lux)',
    substrateLabel: 'رطوبة الركيزة',
    targetTempLabel: 'الحرارة المستهدفة تلقائياً',
    targetHumLabel: 'الرطوبة المستهدفة تلقائياً',
    actuatorsTitle: 'التحكم الفردي في المشغلات',
    optimalRange: 'نطاق المعايرة',
    activeRelays: 'المشغلات النشطة',
    noRelaysActive: 'وضع الاستعداد',
    lastUpdated: 'آخر تحديث',
  },
};

function evaluateChamberBreaches(
  node: KumbungNode,
  rules: IotThresholdConfig,
  copy: (typeof ALERT_COPY)['id'],
): ChamberBreach[] {
  if (!rules.enabled) return [];
  const breaches: ChamberBreach[] = [];
  if (node.temperature < rules.tempMinC) {
    breaches.push({
      metric: 'temp',
      message: `${copy.tempLow} (${node.temperature.toFixed(1)}°C < ${rules.tempMinC}°C)`,
    });
  } else if (node.temperature > rules.tempMaxC) {
    breaches.push({
      metric: 'temp',
      message: `${copy.tempHigh} (${node.temperature.toFixed(1)}°C > ${rules.tempMaxC}°C)`,
    });
  }

  if (node.humidity < rules.humidityMinPct) {
    breaches.push({
      metric: 'humidity',
      message: `${copy.humLow} (${node.humidity.toFixed(1)}% < ${rules.humidityMinPct}%)`,
    });
  } else if (node.humidity > rules.humidityMaxPct) {
    breaches.push({
      metric: 'humidity',
      message: `${copy.humHigh} (${node.humidity.toFixed(1)}% > ${rules.humidityMaxPct}%)`,
    });
  }

  if (node.co2Ppm > rules.co2MaxPpm) {
    breaches.push({
      metric: 'co2',
      message: `${copy.co2High} (${node.co2Ppm} ppm > ${rules.co2MaxPpm} ppm)`,
    });
  }
  return breaches;
}

function clampPct(value: number, min: number, max: number): number {
  if (max <= min) return 50;
  return Math.max(4, Math.min(100, Math.round(((value - min) / (max - min)) * 100)));
}

export const IotKumbungView: React.FC<IotKumbungViewProps> = ({
  lang,
  kumbungs,
  telemetryHistory,
  searchQuery,
  thresholds,
  onUpdateThresholds,
  onActuate,
}) => {
  const t = TRANSLATIONS[lang];
  const copy = ALERT_COPY[lang];
  const [draft, setDraft] = useState<IotThresholdConfig>(thresholds);
  const [savedBanner, setSavedBanner] = useState(false);
  const [selectedKumbungId, setSelectedKumbungId] = useState<string>(() => kumbungs[0]?.id ?? '');

  useEffect(() => {
    setDraft(thresholds);
  }, [thresholds]);

  const filtered = kumbungs.filter(
    (k) =>
      k.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.species.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.location.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  useEffect(() => {
    const activePool = filtered.length > 0 ? filtered : kumbungs;
    if (activePool.length > 0 && !activePool.some((k) => k.id === selectedKumbungId)) {
      setSelectedKumbungId(activePool[0].id);
    }
  }, [filtered, kumbungs, selectedKumbungId]);

  const selectedNode =
    kumbungs.find((k) => k.id === selectedKumbungId) ?? filtered[0] ?? kumbungs[0] ?? null;

  const allBreaches = kumbungs
    .map((node) => ({
      node,
      breaches: evaluateChamberBreaches(node, thresholds, copy),
    }))
    .filter((entry) => entry.breaches.length > 0);

  const exportRows = filtered.map((k) => ({
    kode: k.id,
    nama: k.name,
    lokasi: k.location,
    spesies: k.species,
    suhu_c: k.temperature,
    kelembapan_pct: k.humidity,
    co2_ppm: k.co2Ppm,
    kesiapan_panen_pct: k.harvestReadinessPct,
    estimasi_panen_kg: k.estimatedYieldKg,
  }));

  const handleSubmitThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized: IotThresholdConfig = {
      enabled: draft.enabled,
      tempMinC: Number(Math.min(draft.tempMinC, draft.tempMaxC - 0.5).toFixed(1)),
      tempMaxC: Number(Math.max(draft.tempMaxC, draft.tempMinC + 0.5).toFixed(1)),
      humidityMinPct: Math.round(Math.min(draft.humidityMinPct, draft.humidityMaxPct - 1)),
      humidityMaxPct: Math.round(Math.max(draft.humidityMaxPct, draft.humidityMinPct + 1)),
      co2MaxPpm: Math.max(400, Math.min(3000, Math.round(draft.co2MaxPpm))),
    };
    onUpdateThresholds(sanitized);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleResetThresholds = () => {
    setDraft(DEFAULT_IOT_THRESHOLDS);
    onUpdateThresholds(DEFAULT_IOT_THRESHOLDS);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  };

  const selectedBreaches = selectedNode
    ? evaluateChamberBreaches(selectedNode, thresholds, copy)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.iot.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.iot.lead}</p>
        </div>
        <ExportToolbar
          lang={lang}
          filename="kaffah_telemetri_iot"
          title="Laporan Telemetri IoT & Prediksi Panen Kumbung"
          subtitle="Real-time Sensor & Keberlanjutan"
          columns={[
            { header: 'ID', key: 'kode' },
            { header: 'Nama Kumbung', key: 'nama' },
            { header: 'Lokasi', key: 'lokasi' },
            { header: 'Spesies Jamur', key: 'spesies' },
            { header: 'Suhu (°C)', key: 'suhu_c' },
            { header: 'Kelembapan (%)', key: 'kelembapan_pct' },
            { header: 'CO2 (ppm)', key: 'co2_ppm' },
            { header: 'Kesiapan (%)', key: 'kesiapan_panen_pct' },
            { header: 'Estimasi Panen (kg)', key: 'estimasi_panen_kg' },
          ]}
          rows={exportRows}
        />
      </div>

      {/* Active Visual Warning / Normal Threshold Status Banner */}
      {thresholds.enabled && allBreaches.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                {copy.warningBannerTitle} ({allBreaches.length})
              </p>
              <ul className="space-y-0.5 text-xs text-amber-800 dark:text-amber-300/90">
                {allBreaches.map(({ node, breaches }) => (
                  <li key={node.id} className="font-mono tabular-nums">
                    <span className="font-sans font-semibold">{node.name}:</span>{' '}
                    {breaches.map((b) => b.message).join(' · ')}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
            <BellRing className="w-3.5 h-3.5" />
            Notifikasi aktif
          </span>
        </div>
      ) : thresholds.enabled && kumbungs.length > 0 ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-medium">{copy.normalBannerTitle}</span>
            <span className="hidden sm:inline text-slate-600 dark:text-slate-400">
              — {copy.normalBannerDesc}
            </span>
          </div>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {thresholds.tempMinC}–{thresholds.tempMaxC}°C · {thresholds.humidityMinPct}–
            {thresholds.humidityMaxPct}% · ≤{thresholds.co2MaxPpm} ppm
          </span>
        </div>
      ) : null}

      {/* Visual Mushroom Chamber Layout Map + Individual Deep Sensor & Actuator Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Spatial Chamber Floorplan Map */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-emerald-500 shrink-0" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {copy.mapTitle}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {copy.mapSubtitle}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {filtered.length} / {kumbungs.length} unit
            </span>
          </div>

          {/* Architectural Facility Floorplan Schematic */}
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] p-4 space-y-3.5">
            {/* North Manifold Corridor */}
            <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-dashed border-slate-300 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Wind className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                {copy.intakeCorridor}
              </span>
              <span className="font-mono tabular-nums hidden sm:inline">
                ZONA A – D
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Tidak ada unit kumbung yang sesuai dengan pencarian "{searchQuery}".
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filtered.map((node, idx) => {
                  const isSelected = selectedNode?.id === node.id;
                  const breaches = evaluateChamberBreaches(node, thresholds, copy);
                  const hasWarning = breaches.length > 0;
                  const zoneCode = node.location.split('·')[1]?.trim() || `Zona ${idx + 1}`;
                  const activeRelayList = [
                    node.mistingActive ? t.iot.misting : null,
                    node.exhaustActive ? t.iot.exhaust : null,
                    node.uvSterilizerActive ? 'UV-C' : null,
                  ].filter(Boolean);

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedKumbungId(node.id)}
                      aria-pressed={isSelected}
                      className={`text-left rounded-lg p-3.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        isSelected
                          ? 'bg-white dark:bg-[#111921] ring-2 ring-emerald-500 shadow-sm'
                          : hasWarning
                            ? 'bg-white dark:bg-[#111921] ring-1 ring-amber-500/60 hover:ring-amber-500'
                            : 'bg-white dark:bg-[#111921] ring-1 ring-slate-200 dark:ring-slate-800 hover:ring-emerald-500/60'
                      }`}
                    >
                      {/* Top Floorplan Bay Header */}
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {zoneCode} · {node.id.toUpperCase()}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : hasWarning
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {hasWarning && <AlertTriangle className="w-3 h-3 shrink-0" />}
                          {isSelected ? copy.selectedLabel : copy.inspectAction}
                        </span>
                      </div>

                      {/* Chamber Title & Species */}
                      <div className="mt-1.5">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {node.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {node.species}
                        </p>
                      </div>

                      {/* Rack Bay Schematic Mini-Visual (5 mushroom baglog racks + mist/airflow bar) */}
                      <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((rackIdx) => {
                          const filled = node.harvestReadinessPct >= (rackIdx + 1) * 18;
                          return (
                            <span
                              key={rackIdx}
                              className={`h-2 flex-1 rounded-sm ${
                                filled
                                  ? hasWarning
                                    ? 'bg-amber-500/80'
                                    : 'bg-emerald-500/85'
                                  : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                            />
                          );
                        })}
                        <span className="ml-1 text-[11px] font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                          {node.harvestReadinessPct}%
                        </span>
                      </div>

                      {/* Compact 3-Metric Spatial Readout */}
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                        <div>
                          <span className="block font-sans text-[10px] text-slate-400">Temp</span>
                          <span
                            className={
                              breaches.some((b) => b.metric === 'temp')
                                ? 'font-semibold text-amber-600 dark:text-amber-400'
                                : 'font-semibold text-slate-900 dark:text-slate-100'
                            }
                          >
                            {node.temperature.toFixed(1)}°C
                          </span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-slate-400">RH</span>
                          <span
                            className={
                              breaches.some((b) => b.metric === 'humidity')
                                ? 'font-semibold text-amber-600 dark:text-amber-400'
                                : 'font-semibold text-slate-900 dark:text-slate-100'
                            }
                          >
                            {node.humidity.toFixed(1)}%
                          </span>
                        </div>
                        <div>
                          <span className="block font-sans text-[10px] text-slate-400">CO₂</span>
                          <span
                            className={
                              breaches.some((b) => b.metric === 'co2')
                                ? 'font-semibold text-rose-600 dark:text-rose-400'
                                : 'font-semibold text-slate-900 dark:text-slate-100'
                            }
                          >
                            {node.co2Ppm}
                          </span>
                        </div>
                      </div>

                      {/* Active Actuators Text Line */}
                      <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {activeRelayList.length > 0
                          ? `${copy.activeRelays}: ${activeRelayList.join(' · ')}`
                          : copy.noRelaysActive}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* South Cold-Chain Harvest Corridor */}
            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-dashed border-slate-300 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                {copy.harvestCorridor}
              </span>
              <span className="font-mono tabular-nums hidden sm:inline">
                {kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0).toFixed(1)} kg total
              </span>
            </div>
          </div>
        </div>

        {/* Right: Deep Sensor Inspector & Individual Actuator Control Console */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 flex flex-col justify-between gap-4">
          {selectedNode ? (
            <>
              <div className="space-y-4">
                {/* Selected Chamber Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {copy.inspectorTitle}
                    </p>
                    <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                      {selectedNode.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {selectedNode.species} · {selectedNode.location}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onActuate(selectedNode.id, { autoMode: !selectedNode.autoMode })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedNode.autoMode
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t.iot.autoMode}: {selectedNode.autoMode ? 'ON' : 'MANUAL'}
                  </button>
                </div>

                {selectedBreaches.length > 0 && (
                  <div className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-lg px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-medium">
                      {selectedBreaches.map((b) => b.message).join(' · ')}
                    </span>
                  </div>
                )}

                {/* Deep 6-Sensor Telemetry Matrix */}
                <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-emerald-500" />
                      {copy.deepSensorsTitle}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {copy.lastUpdated}: {new Date(selectedNode.updatedAt).toLocaleTimeString()}
                    </span>
                  </div>

                  {/* Calibration Bar Rows */}
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Thermometer className="w-3.5 h-3.5 text-amber-500" />
                          Suhu Udara (Target {selectedNode.targetTemp.toFixed(1)}°C)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {selectedNode.temperature.toFixed(1)}°C
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded transition-all"
                          style={{ width: `${clampPct(selectedNode.temperature, 16, 36)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-emerald-500" />
                          Kelembapan Relatif (Target {selectedNode.targetHumidity}%)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {selectedNode.humidity.toFixed(1)}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded transition-all"
                          style={{ width: `${clampPct(selectedNode.humidity, 60, 100)}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Fan className="w-3.5 h-3.5 text-sky-500" />
                          Konsentrasi CO₂ (Maks {thresholds.co2MaxPpm} ppm)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {selectedNode.co2Ppm} ppm
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded transition-all ${
                            selectedNode.co2Ppm > thresholds.co2MaxPpm
                              ? 'bg-rose-500'
                              : 'bg-sky-500'
                          }`}
                          style={{ width: `${clampPct(selectedNode.co2Ppm, 350, 1400)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Secondary Deep Sensors: Substrate Moisture, Light Lux, Sustainability */}
                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {copy.substrateLabel}
                      </span>
                      <span className="mt-0.5 block text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {selectedNode.substrateMoisture.toFixed(1)}%
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {copy.luxLabel}
                      </span>
                      <span className="mt-0.5 block text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {selectedNode.lux} lx
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {t.iot.projectedYield}
                      </span>
                      <span className="mt-0.5 block text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {selectedNode.estimatedYieldKg} kg
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Individual Actuator Control Console */}
              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {copy.actuatorsTitle}
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <label
                      htmlFor={`inspector-temp-${selectedNode.id}`}
                      className="text-slate-600 dark:text-slate-400"
                    >
                      {copy.targetTempLabel}:{' '}
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {selectedNode.targetTemp.toFixed(1)}°C
                      </span>
                    </label>
                    <input
                      id={`inspector-temp-${selectedNode.id}`}
                      type="range"
                      min={18}
                      max={32}
                      step={0.5}
                      value={selectedNode.targetTemp}
                      onChange={(e) =>
                        onActuate(selectedNode.id, { targetTemp: Number(e.target.value) })
                      }
                      className="w-36 accent-amber-500"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs">
                    <label
                      htmlFor={`inspector-hum-${selectedNode.id}`}
                      className="text-slate-600 dark:text-slate-400"
                    >
                      {copy.targetHumLabel}:{' '}
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {selectedNode.targetHumidity}%
                      </span>
                    </label>
                    <input
                      id={`inspector-hum-${selectedNode.id}`}
                      type="range"
                      min={72}
                      max={95}
                      step={1}
                      value={selectedNode.targetHumidity}
                      onChange={(e) =>
                        onActuate(selectedNode.id, { targetHumidity: Number(e.target.value) })
                      }
                      className="w-36 accent-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onActuate(selectedNode.id, {
                        mistingActive: !selectedNode.mistingActive,
                        autoMode: false,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      selectedNode.mistingActive
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>
                      {t.iot.misting}: {selectedNode.mistingActive ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onActuate(selectedNode.id, {
                        exhaustActive: !selectedNode.exhaustActive,
                        autoMode: false,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      selectedNode.exhaustActive
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Fan className="w-3.5 h-3.5" />
                    <span>
                      {t.iot.exhaust}: {selectedNode.exhaustActive ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onActuate(selectedNode.id, {
                        uvSterilizerActive: !selectedNode.uvSterilizerActive,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      selectedNode.uvSterilizerActive
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>
                      {t.iot.uvSterilizer}: {selectedNode.uvSterilizerActive ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Pilih salah satu kumbung untuk melihat detail sensor.
            </div>
          )}
        </div>
      </div>

      {/* Recharts Detailed Telemetry Trends Visualization */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
        <DetailedTelemetryTrendsChart
          data={telemetryHistory}
          lang={lang}
          title={t.overview.iotChartTitle}
          thresholds={thresholds}
          targetHumidityAvg={
            kumbungs.length > 0
              ? Math.round(
                  kumbungs.reduce((sum, item) => sum + item.targetHumidity, 0) / kumbungs.length,
                )
              : 85
          }
        />
      </div>

      {/* Threshold Alert Configuration Panel */}
      <form
        onSubmit={handleSubmitThresholds}
        className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-500 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.panelTitle}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {copy.panelSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = { ...draft, enabled: !draft.enabled };
              setDraft(next);
              onUpdateThresholds(next);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              draft.enabled
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {draft.enabled ? copy.monitoringOn : copy.monitoringOff}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          <label className="space-y-1.5 text-xs">
            <span className="block text-slate-600 dark:text-slate-400">{copy.tempMin}</span>
            <input
              type="number"
              step="0.5"
              min={10}
              max={35}
              value={draft.tempMinC}
              onChange={(e) => setDraft({ ...draft, tempMinC: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums text-sm bg-slate-50 dark:bg-[#0D131A] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="block text-slate-600 dark:text-slate-400">{copy.tempMax}</span>
            <input
              type="number"
              step="0.5"
              min={15}
              max={42}
              value={draft.tempMaxC}
              onChange={(e) => setDraft({ ...draft, tempMaxC: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums text-sm bg-slate-50 dark:bg-[#0D131A] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="block text-slate-600 dark:text-slate-400">{copy.humMin}</span>
            <input
              type="number"
              step="1"
              min={40}
              max={95}
              value={draft.humidityMinPct}
              onChange={(e) => setDraft({ ...draft, humidityMinPct: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums text-sm bg-slate-50 dark:bg-[#0D131A] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="block text-slate-600 dark:text-slate-400">{copy.humMax}</span>
            <input
              type="number"
              step="1"
              min={50}
              max={100}
              value={draft.humidityMaxPct}
              onChange={(e) => setDraft({ ...draft, humidityMaxPct: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums text-sm bg-slate-50 dark:bg-[#0D131A] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 text-xs col-span-2 sm:col-span-1">
            <span className="block text-slate-600 dark:text-slate-400">{copy.co2Max}</span>
            <input
              type="number"
              step="25"
              min={400}
              max={3000}
              value={draft.co2MaxPpm}
              onChange={(e) => setDraft({ ...draft, co2MaxPpm: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-lg font-mono tabular-nums text-sm bg-slate-50 dark:bg-[#0D131A] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 min-h-[1rem]">
            {savedBanner && <span>{copy.savedNote}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetThresholds}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.resetBtn}</span>
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
            >
              {copy.applyBtn}
            </button>
          </div>
        </div>
      </form>

      {/* Individual Chamber Control Cards Grid (Click card to focus in Spatial Map & Inspector) */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-8 text-center text-sm text-slate-500">
          Tidak ada unit kumbung yang sesuai dengan pencarian "{searchQuery}".
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((node) => {
            const nodeBreaches = evaluateChamberBreaches(node, thresholds, copy);
            const hasWarning = nodeBreaches.length > 0;
            const isSelected = selectedNode?.id === node.id;
            const tempAlert = nodeBreaches.some((b) => b.metric === 'temp');
            const humAlert = nodeBreaches.some((b) => b.metric === 'humidity');
            const co2Alert = nodeBreaches.some((b) => b.metric === 'co2');

            return (
              <div
                key={node.id}
                onClick={() => setSelectedKumbungId(node.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedKumbungId(node.id);
                  }
                }}
                className={`rounded-xl border bg-white dark:bg-[#111921] p-5 space-y-5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isSelected
                    ? 'border-emerald-500 dark:border-emerald-500/80 ring-1 ring-emerald-500/40'
                    : hasWarning
                      ? 'border-amber-500/60 dark:border-amber-500/50'
                      : 'border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {node.name}
                      </h3>
                      {isSelected && (
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          · {copy.selectedLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {node.species} · {node.location}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onActuate(node.id, { autoMode: !node.autoMode });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      node.autoMode
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t.iot.autoMode}: {node.autoMode ? 'ON' : 'MANUAL'}
                  </button>
                </div>

                {hasWarning && (
                  <div className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-lg px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-medium">
                      {nodeBreaches.map((b) => b.message).join(' · ')}
                    </span>
                  </div>
                )}

                {/* Sensor Telemetry Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800/80">
                  <div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] ${
                        tempAlert
                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Thermometer className="w-3.5 h-3.5 text-amber-500" />
                      Suhu
                      {tempAlert && <AlertTriangle className="w-3 h-3 text-amber-500" />}
                    </span>
                    <p
                      className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                        tempAlert
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {node.temperature.toFixed(1)}°C
                    </p>
                    {thresholds.enabled && (
                      <p className="text-[10px] font-mono tabular-nums text-slate-400">
                        {copy.limitLabel}: {thresholds.tempMinC}–{thresholds.tempMaxC}°C
                      </p>
                    )}
                  </div>

                  <div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] ${
                        humAlert
                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Droplets className="w-3.5 h-3.5 text-emerald-500" />
                      Kelembapan
                      {humAlert && <AlertTriangle className="w-3 h-3 text-amber-500" />}
                    </span>
                    <p
                      className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                        humAlert
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {node.humidity.toFixed(1)}%
                    </p>
                    {thresholds.enabled && (
                      <p className="text-[10px] font-mono tabular-nums text-slate-400">
                        {copy.limitLabel}: {thresholds.humidityMinPct}–{thresholds.humidityMaxPct}%
                      </p>
                    )}
                  </div>

                  <div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] ${
                        co2Alert
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Fan className="w-3.5 h-3.5 text-sky-500" />
                      CO2
                      {co2Alert && <AlertTriangle className="w-3 h-3 text-rose-500" />}
                    </span>
                    <p
                      className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                        co2Alert
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {node.co2Ppm} ppm
                    </p>
                    {thresholds.enabled && (
                      <p className="text-[10px] font-mono tabular-nums text-slate-400">
                        {copy.limitLabel}: ≤{thresholds.co2MaxPpm}
                      </p>
                    )}
                  </div>

                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Sun className="w-3.5 h-3.5 text-yellow-500" />
                      Substrat / Lux
                    </span>
                    <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {node.substrateMoisture.toFixed(0)}%
                    </p>
                    <p className="text-[10px] font-mono tabular-nums text-slate-400">
                      {node.lux} lx
                    </p>
                  </div>
                </div>

                {/* Precision Harvest & Sustainability Analytics */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">
                      {t.iot.readiness} ({t.iot.projectedYield}:{' '}
                      <strong className="font-mono text-slate-900 dark:text-slate-100">
                        {node.estimatedYieldKg} kg
                      </strong>
                      )
                    </span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {node.harvestReadinessPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded transition-all"
                      style={{ width: `${node.harvestReadinessPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                    <span>
                      {t.iot.waterSaved}:{' '}
                      <span className="font-mono">{node.waterSavedLiters} L</span>
                    </span>
                    <span>
                      {t.iot.energyIntensity}:{' '}
                      <span className="font-mono">{node.energyKwhPerKg} kWh/kg</span>
                    </span>
                  </div>
                </div>

                {/* Target Humidity Slider + Relay Actuators */}
                <div className="space-y-3 pt-2" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between gap-4 text-xs">
                    <label htmlFor={`hum-${node.id}`} className="text-slate-600 dark:text-slate-400">
                      Target Kelembapan Otomatis:{' '}
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {node.targetHumidity}%
                      </span>
                    </label>
                    <input
                      id={`hum-${node.id}`}
                      type="range"
                      min={72}
                      max={95}
                      value={node.targetHumidity}
                      onChange={(e) =>
                        onActuate(node.id, { targetHumidity: Number(e.target.value) })
                      }
                      className="w-36 accent-emerald-500"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onActuate(node.id, { mistingActive: !node.mistingActive, autoMode: false })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        node.mistingActive
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Droplets className="w-3.5 h-3.5" />
                      <span>
                        {t.iot.misting}: {node.mistingActive ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onActuate(node.id, { exhaustActive: !node.exhaustActive, autoMode: false })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        node.exhaustActive
                          ? 'bg-sky-600 border-sky-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Fan className="w-3.5 h-3.5" />
                      <span>
                        {t.iot.exhaust}: {node.exhaustActive ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onActuate(node.id, { uvSterilizerActive: !node.uvSterilizerActive })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        node.uvSterilizerActive
                          ? 'bg-amber-600 border-amber-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>
                        {t.iot.uvSterilizer}: {node.uvSterilizerActive ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
