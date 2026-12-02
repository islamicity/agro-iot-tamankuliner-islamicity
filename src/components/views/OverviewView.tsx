import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCircle2,
  Droplets,
  Fan,
  Loader2,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sprout,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  DailyRevenuePoint,
  GrowthAdvisorActuatorPatch,
  GrowthAdvisorAnalysis,
  GrowthAdvisorSuggestion,
  HarvestPredictionAnalysis,
  HistoricalCycleRecord,
  KumbungNode,
  Language,
  MonthlySalesPoint,
  NavSection,
  PosOrder,
  PredictiveAnalyticsResult,
  PredictiveKumbungSchedule,
  PredictiveScheduleObjective,
  TelemetryPoint,
  WarehouseItem,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import {
  DailyRevenueBarChart,
  HistoricalHarvestPatternChart,
  KpiMonthlyMiniBars,
  KpiRevenueSparkline,
  MonthlyPerformanceChart,
  TelemetryYieldChart,
} from '../Charts';
import { ExportToolbar } from '../ExportToolbar';

interface OverviewViewProps {
  lang: Language;
  kumbungs: KumbungNode[];
  harvestHistory?: HistoricalCycleRecord[];
  telemetryHistory: TelemetryPoint[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  inventory: WarehouseItem[];
  orders: PosOrder[];
  cloudDigest: string;
  iotWarnings?: string[];
  onNavigate: (section: NavSection) => void;
  onActuateKumbung?: (kumbungId: string, patch: GrowthAdvisorActuatorPatch) => void;
  onScheduleAction?: (title: string, message: string) => void;
}

const OVERVIEW_KPI_COPY: Record<
  Language,
  {
    heroKicker: string;
    heroTitle: string;
    waterSavedLabel: string;
    energyLabel: string;
    activeNodesLabel: string;
    ordersSettledLabel: string;
    vsYesterday: string;
    vsLastMonth: string;
    harvestEfficiencyTitle: string;
    avgReadiness: string;
    projectedTotal: string;
    stockHealthTitle: string;
    optimalSkus: string;
    lowStockSkus: string;
    inTransitLabel: string;
    openFinance: string;
    openIot: string;
    reviewStock: string;
    trackShipments: string;
    coopShareNote: string;
    ordersTodayNote: string;
  }
> = {
  id: {
    heroKicker: 'Ringkasan Operasional Otomatis',
    heroTitle: 'Produktivitas Kumbung & Efisiensi Sumber Daya Berkelanjutan',
    waterSavedLabel: 'Total Penghematan Air',
    energyLabel: 'Rata-rata Intensitas Energi',
    activeNodesLabel: 'Kumbung IoT Aktif',
    ordersSettledLabel: 'Pesanan Terselesaikan',
    vsYesterday: 'vs kemarin',
    vsLastMonth: 'MoM',
    harvestEfficiencyTitle: 'Efisiensi & Kesiapan Panen',
    avgReadiness: 'Kesiapan Rata-rata',
    projectedTotal: 'Proyeksi',
    stockHealthTitle: 'Kesehatan Stok & Logistik',
    optimalSkus: 'SKU Optimal',
    lowStockSkus: 'Menipis',
    inTransitLabel: 'Dalam Kiriman',
    openFinance: 'Analitik Keuangan',
    openIot: 'Detail Kumbung IoT',
    reviewStock: 'Tinjau Gudang',
    trackShipments: 'Lacak Kiriman',
    coopShareNote: '80% bagi hasil petani · Margin',
    ordersTodayNote: 'transaksi hari ini',
  },
  en: {
    heroKicker: 'Automated Operations Summary',
    heroTitle: 'Chamber Productivity & Sustainable Resource Efficiency',
    waterSavedLabel: 'Total Water Saved',
    energyLabel: 'Avg Energy Intensity',
    activeNodesLabel: 'Active IoT Chambers',
    ordersSettledLabel: 'Settled Orders',
    vsYesterday: 'vs yesterday',
    vsLastMonth: 'MoM',
    harvestEfficiencyTitle: 'Harvest Efficiency & Readiness',
    avgReadiness: 'Avg Readiness',
    projectedTotal: 'Projected',
    stockHealthTitle: 'Warehouse Stock & Logistics',
    optimalSkus: 'Optimal SKUs',
    lowStockSkus: 'Low Stock',
    inTransitLabel: 'In Transit',
    openFinance: 'Finance Analytics',
    openIot: 'Inspect Chambers',
    reviewStock: 'Review Stock',
    trackShipments: 'Track Shipments',
    coopShareNote: '80% farmer share · Margin',
    ordersTodayNote: 'orders today',
  },
  ar: {
    heroKicker: 'ملخص العمليات التلقائي',
    heroTitle: 'إنتاجية غرف الفطر وكفاءة الموارد المستدامة',
    waterSavedLabel: 'إجمالي المياه الموفرة',
    energyLabel: 'متوسط كثافة الطاقة',
    activeNodesLabel: 'غرف IoT النشطة',
    ordersSettledLabel: 'الطلبات المكتملة',
    vsYesterday: 'مقارنة بالأمس',
    vsLastMonth: 'شهرياً',
    harvestEfficiencyTitle: 'كفاءة وجاهزية الحصاد',
    avgReadiness: 'متوسط الجاهزية',
    projectedTotal: 'المتوقع',
    stockHealthTitle: 'صحة المخزون والشحنات',
    optimalSkus: 'أصناف مثالية',
    lowStockSkus: 'منخفض',
    inTransitLabel: 'قيد الشحن',
    openFinance: 'تحليلات المالية',
    openIot: 'تفاصيل الغرف',
    reviewStock: 'مراجعة المستودع',
    trackShipments: 'تتبع الشحنات',
    coopShareNote: '80% حصة المزارع · هامش',
    ordersTodayNote: 'طلبات اليوم',
  },
};

interface HarvestAiCopy {
  title: string;
  subtitle: string;
  cycleLabel: string;
  cycleOptions: Array<{ value: string; label: string }>;
  runBtn: string;
  rerunBtn: string;
  runningLabel: string;
  retryBtn: string;
  readyPrompt: string;
  avgTemp7d: string;
  avgHum7d: string;
  avgCo27d: string;
  weeklyHarvest7d: string;
  projectedLabel: string;
  baselineLabel: string;
  windowLabel: string;
  confidenceLabel: string;
  driversTitle: string;
  colChamber: string;
  colCycle: string;
  colPredicted: string;
  colDelta: string;
  colWindow: string;
  colRisk: string;
  colRecommendation: string;
  riskLow: string;
  riskModerate: string;
  riskHigh: string;
}

const HARVEST_AI_COPY: Record<Language, HarvestAiCopy> = {
  id: {
    title: 'Analisis Prediksi Panen',
    subtitle:
      'Kalkulasi potensi hasil panen berbasis AI dari tren sensor IoT 7 hari terakhir dan fase siklus pertumbuhan jamur tiap kumbung.',
    cycleLabel: 'Fokus Siklus',
    cycleOptions: [
      { value: 'Semua Siklus Pertumbuhan Jamur', label: 'Semua Siklus' },
      { value: 'Induksi Pinhead (Inisiasi Bakal Buah)', label: 'Fase Pinhead' },
      { value: 'Pembesaran Badan Buah & Kelembapan Tinggi', label: 'Pembesaran Buah' },
      { value: 'Puncak Panen & Optimalisasi Panen Bertahap', label: 'Panen Puncak' },
    ],
    runBtn: 'Hitung Prediksi Panen',
    rerunBtn: 'Perbarui Analisis',
    runningLabel: 'Menganalisis tren sensor...',
    retryBtn: 'Coba Lagi',
    readyPrompt:
      'Siap menghitung proyeksi panen 7 hari ke depan dari data telemetri IoT dan fase pertumbuhan jamur aktif.',
    avgTemp7d: 'Rata-rata Suhu (7h)',
    avgHum7d: 'Rata-rata RH (7h)',
    avgCo27d: 'Rata-rata CO₂ (7h)',
    weeklyHarvest7d: 'Panen Minggu Lalu',
    projectedLabel: 'Potensi Panen AI (7 Hari)',
    baselineLabel: 'Selisih vs Basis Kumbung',
    windowLabel: 'Jendela Panen Optimal',
    confidenceLabel: 'Keyakinan Model',
    driversTitle: 'Faktor Sensor & Siklus Utama',
    colChamber: 'Kumbung & Spesies',
    colCycle: 'Fase Siklus Jamur',
    colPredicted: 'Prediksi (kg)',
    colDelta: 'Selisih',
    colWindow: 'Waktu Panen',
    colRisk: 'Risiko',
    colRecommendation: 'Rekomendasi Agronomi',
    riskLow: 'Rendah',
    riskModerate: 'Sedang',
    riskHigh: 'Tinggi',
  },
  en: {
    title: 'Harvest Yield Prediction Analysis',
    subtitle:
      'AI-powered yield projection derived from last week IoT sensor trends and active mushroom growth cycles per chamber.',
    cycleLabel: 'Growth Cycle Focus',
    cycleOptions: [
      { value: 'All Mushroom Growth Cycles', label: 'All Cycles' },
      { value: 'Pinhead Induction Phase', label: 'Pinhead Phase' },
      { value: 'Fruiting Body Maturation', label: 'Fruiting Maturation' },
      { value: 'Peak Harvest & Sequential Flush', label: 'Peak Harvest' },
    ],
    runBtn: 'Calculate Yield Prediction',
    rerunBtn: 'Refresh Analysis',
    runningLabel: 'Analyzing sensor trends...',
    retryBtn: 'Retry',
    readyPrompt:
      'Ready to compute a 7-day harvest projection from live IoT telemetry trends and mushroom growth cycles.',
    avgTemp7d: '7d Avg Temp',
    avgHum7d: '7d Avg RH',
    avgCo27d: '7d Avg CO₂',
    weeklyHarvest7d: 'Last Week Yield',
    projectedLabel: 'AI Projected Yield (7d)',
    baselineLabel: 'Variance vs Baseline',
    windowLabel: 'Optimal Harvest Window',
    confidenceLabel: 'Model Confidence',
    driversTitle: 'Key Sensor & Growth-Cycle Drivers',
    colChamber: 'Chamber & Species',
    colCycle: 'Growth Cycle Phase',
    colPredicted: 'Predicted (kg)',
    colDelta: 'Delta',
    colWindow: 'Harvest Window',
    colRisk: 'Risk',
    colRecommendation: 'Agronomic Recommendation',
    riskLow: 'Low',
    riskModerate: 'Moderate',
    riskHigh: 'High',
  },
  ar: {
    title: 'تحليل توقعات الحصاد',
    subtitle:
      'تقدير ذكي لإنتاجية الفطر اعتماداً على اتجاهات مستشعرات IoT خلال الأسبوع الماضي ودورات النمو.',
    cycleLabel: 'تركيز الدورة',
    cycleOptions: [
      { value: 'All Mushroom Growth Cycles', label: 'كل الدورات' },
      { value: 'Pinhead Induction Phase', label: 'مرحلة البراعم' },
      { value: 'Fruiting Body Maturation', label: 'نضج الأجسام الثمرية' },
      { value: 'Peak Harvest & Sequential Flush', label: 'ذروة الحصاد' },
    ],
    runBtn: 'حساب توقعات الحصاد',
    rerunBtn: 'تحديث التحليل',
    runningLabel: 'جاري تحليل المستشعرات...',
    retryBtn: 'إعادة المحاولة',
    readyPrompt:
      'جاهز لحساب توقعات الحصاد للأيام السبعة القادمة استناداً إلى قراءات المستشعرات ودورات النمو.',
    avgTemp7d: 'متوسط الحرارة (7ي)',
    avgHum7d: 'متوسط الرطوبة (7ي)',
    avgCo27d: 'متوسط CO₂ (7ي)',
    weeklyHarvest7d: 'حصاد الأسبوع الماضي',
    projectedLabel: 'الإنتاج المتوقع بالذكاء الاصطناعي',
    baselineLabel: 'الفرق عن الأساس',
    windowLabel: 'نافذة الحصاد المثلى',
    confidenceLabel: 'موثوقية النموذج',
    driversTitle: 'العوامل البيئية ودورة النمو الرئيسية',
    colChamber: 'الغرفة والنوع',
    colCycle: 'مرحلة دورة النمو',
    colPredicted: 'المتوقع (كجم)',
    colDelta: 'الفرق',
    colWindow: 'موعد الحصاد',
    colRisk: 'المخاطر',
    colRecommendation: 'التوصية الزراعية',
    riskLow: 'منخفض',
    riskModerate: 'متوسط',
    riskHigh: 'مرتفع',
  },
};

interface GrowthAdvisorCopy {
  title: string;
  subtitle: string;
  focusLabel: string;
  focusOptions: Array<{ value: 'all' | 'misting' | 'harvest' | 'ventilation'; label: string }>;
  generateBtn: string;
  refreshBtn: string;
  loadingLabel: string;
  retryBtn: string;
  readyPrompt: string;
  liveTempRange: string;
  liveHumRange: string;
  peakCo2: string;
  topReadiness: string;
  applyBtn: string;
  appliedBtn: string;
  inspectChamber: string;
  yieldGainPrefix: string;
  priorityLabels: Record<'high' | 'medium' | 'low', string>;
  categoryLabels: Record<GrowthAdvisorSuggestion['category'], string>;
}

const GROWTH_ADVISOR_COPY: Record<Language, GrowthAdvisorCopy> = {
  id: {
    title: 'Growth Advisor (Penasihat Budidaya AI)',
    subtitle:
      'Rekomendasi penyesuaian siklus misting, ventilasi CO₂, dan waktu panen berbasis telemetri langsung setiap kumbung.',
    focusLabel: 'Area Fokus',
    focusOptions: [
      { value: 'all', label: 'Semua Aspek' },
      { value: 'misting', label: 'Siklus Misting' },
      { value: 'harvest', label: 'Waktu Panen' },
      { value: 'ventilation', label: 'Ventilasi & CO₂' },
    ],
    generateBtn: 'Dapatkan Saran Budidaya',
    refreshBtn: 'Perbarui Saran',
    loadingLabel: 'Mengevaluasi telemetri langsung...',
    retryBtn: 'Coba Lagi',
    readyPrompt:
      'Klik "Dapatkan Saran Budidaya" untuk menerima rekomendasi penyesuaian misting, ventilasi, dan jadwal panen berbasis telemetri kumbung aktif.',
    liveTempRange: 'Rentang Suhu Aktif',
    liveHumRange: 'Rentang Kelembapan',
    peakCo2: 'CO₂ Tertinggi',
    topReadiness: 'Kesiapan Panen Tertinggi',
    applyBtn: 'Terapkan ke Kumbung',
    appliedBtn: 'Diterapkan ke IoT',
    inspectChamber: 'Buka di IoT',
    yieldGainPrefix: 'Potensi +',
    priorityLabels: {
      high: 'Prioritas Tinggi',
      medium: 'Prioritas Sedang',
      low: 'Pemantauan',
    },
    categoryLabels: {
      misting_cycle: 'Siklus Misting',
      harvest_timing: 'Waktu Panen',
      ventilation_co2: 'Ventilasi CO₂',
      sterilization_uv: 'Sterilisasi UV-C',
    },
  },
  en: {
    title: 'Growth Advisor',
    subtitle:
      'AI-generated mushroom cultivation suggestions based on live chamber telemetry—covering misting cycles, CO₂ airflow, and harvest timing.',
    focusLabel: 'Focus Area',
    focusOptions: [
      { value: 'all', label: 'All Operations' },
      { value: 'misting', label: 'Misting Cycles' },
      { value: 'harvest', label: 'Harvest Timing' },
      { value: 'ventilation', label: 'Ventilation & CO₂' },
    ],
    generateBtn: 'Get Cultivation Advice',
    refreshBtn: 'Refresh Advice',
    loadingLabel: 'Evaluating live telemetry...',
    retryBtn: 'Retry',
    readyPrompt:
      'Click "Get Cultivation Advice" to analyze live chamber temperature, humidity, CO₂, and readiness for actionable yield optimization steps.',
    liveTempRange: 'Live Temp Range',
    liveHumRange: 'Live Humidity Range',
    peakCo2: 'Peak CO₂',
    topReadiness: 'Highest Readiness',
    applyBtn: 'Apply to Chamber',
    appliedBtn: 'Applied to IoT',
    inspectChamber: 'Inspect in IoT',
    yieldGainPrefix: 'Est. +',
    priorityLabels: {
      high: 'High Priority',
      medium: 'Medium Priority',
      low: 'Advisory',
    },
    categoryLabels: {
      misting_cycle: 'Misting Cycle',
      harvest_timing: 'Harvest Timing',
      ventilation_co2: 'CO₂ Ventilation',
      sterilization_uv: 'UV-C Care',
    },
  },
  ar: {
    title: 'مستشار النمو (Growth Advisor)',
    subtitle:
      'توصيات ذكية لزراعة الفطر بناءً على بيانات المستشعرات الحية، مثل ضبط دورات الضباب وتوقيت الحصاد.',
    focusLabel: 'مجال التركيز',
    focusOptions: [
      { value: 'all', label: 'جميع الجوانب' },
      { value: 'misting', label: 'دورات الضباب' },
      { value: 'harvest', label: 'توقيت الحصاد' },
      { value: 'ventilation', label: 'التهوية وCO₂' },
    ],
    generateBtn: 'الحصول على نصائح الزراعة',
    refreshBtn: 'تحديث التوصيات',
    loadingLabel: 'جاري تقييم القراءات الحية...',
    retryBtn: 'إعادة المحاولة',
    readyPrompt:
      'انقر على "الحصول على نصائح الزراعة" لتحليل القراءات الحية واقتراح تحسينات للضباب والتهوية وموعد الحصاد.',
    liveTempRange: 'نطاق الحرارة الحالي',
    liveHumRange: 'نطاق الرطوبة الحالي',
    peakCo2: 'أعلى CO₂',
    topReadiness: 'أعلى جاهزية حصاد',
    applyBtn: 'تطبيق على الغرفة',
    appliedBtn: 'تم التطبيق',
    inspectChamber: 'عرض في IoT',
    yieldGainPrefix: 'تحسن متوقع +',
    priorityLabels: {
      high: 'أولوية عالية',
      medium: 'أولوية متوسطة',
      low: 'إرشادي',
    },
    categoryLabels: {
      misting_cycle: 'دورة الضباب',
      harvest_timing: 'توقيت الحصاد',
      ventilation_co2: 'تهوية CO₂',
      sterilization_uv: 'التعقيم UV-C',
    },
  },
};

interface PredictiveAnalyticsCopy {
  title: string;
  subtitle: string;
  refreshBtn: string;
  loadingLabel: string;
  retryBtn: string;
  efficiencyGainLabel: string;
  avgBeLabel: string;
  nextCycleTotalLabel: string;
  cyclesAnalyzedNote: string;
  chartTitle: string;
  summaryTitle: string;
  objectives: Record<PredictiveScheduleObjective, string>;
  colChamber: string;
  colHistory: string;
  colAction: string;
  colPlanting: string;
  colHarvest: string;
  colRationale: string;
  colSchedule: string;
  trendLabels: Record<PredictiveKumbungSchedule['historicalTrend'], string>;
  actionLabels: Record<PredictiveKumbungSchedule['recommendedAction'], string>;
  scheduleBtn: string;
  scheduledBtn: string;
  notifTitlePrefix: string;
}

const PREDICTIVE_ANALYTICS_COPY: Record<Language, PredictiveAnalyticsCopy> = {
  id: {
    title: 'AI Predictive Analytics & Jadwal Otomatis',
    subtitle:
      'Menganalisis pola panen historis kumbung aktif untuk menyarankan jadwal penanaman ulang dan pemanenan berikutnya secara otomatis.',
    refreshBtn: 'Perbarui Jadwal AI',
    loadingLabel: 'Menganalisis pola historis...',
    retryBtn: 'Analisis Ulang',
    efficiencyGainLabel: 'Peningkatan Efisiensi',
    avgBeLabel: 'Efisiensi Biologis Historis',
    nextCycleTotalLabel: 'Target Siklus Berikutnya',
    cyclesAnalyzedNote: 'siklus panen historis dianalisis',
    chartTitle: 'Pola Hasil Panen Historis vs Target Terjadwal AI',
    summaryTitle: 'Ringkasan Pola Historis & Rekomendasi Efisiensi',
    objectives: {
      balanced_efficiency: 'Efisiensi Seimbang',
      max_yield: 'Maksimalisasi Hasil',
      continuous_supply: 'Pasokan Kontinu',
    },
    colChamber: 'Kumbung Aktif',
    colHistory: 'Pola Historis',
    colAction: 'Aksi Disarankan',
    colPlanting: 'Jadwal Tanam',
    colHarvest: 'Jadwal Panen',
    colRationale: 'Analisis Efisiensi',
    colSchedule: 'Otomasi',
    trendLabels: {
      improving: 'Meningkat',
      stable: 'Stabil',
      declining: 'Menurun',
    },
    actionLabels: {
      harvest_now: 'Panen Segera',
      prepare_harvest: 'Siapkan Panen',
      replant_baglog: 'Tanam Ulang Baglog',
      rest_sterilize: 'Istirahat & Sterilisasi',
    },
    scheduleBtn: 'Jadwalkan',
    scheduledBtn: 'Terjadwal',
    notifTitlePrefix: 'Jadwal Otomatis Diterapkan',
  },
  en: {
    title: 'AI Predictive Analytics & Automated Scheduling',
    subtitle:
      'Analyzes multi-cycle historical harvest patterns across active chambers to recommend next planting and harvesting windows automatically.',
    refreshBtn: 'Refresh AI Schedule',
    loadingLabel: 'Analyzing historical patterns...',
    retryBtn: 'Retry Analysis',
    efficiencyGainLabel: 'Projected Efficiency Gain',
    avgBeLabel: 'Historical Bio Efficiency',
    nextCycleTotalLabel: 'Next Cycle Target',
    cyclesAnalyzedNote: 'historical cycles analyzed',
    chartTitle: 'Historical Harvest Yield Pattern vs. AI Scheduled Target',
    summaryTitle: 'Historical Pattern & Efficiency Summary',
    objectives: {
      balanced_efficiency: 'Balanced Efficiency',
      max_yield: 'Maximize Yield',
      continuous_supply: 'Continuous Supply',
    },
    colChamber: 'Active Chamber',
    colHistory: 'Historical Pattern',
    colAction: 'Recommended Action',
    colPlanting: 'Next Planting',
    colHarvest: 'Next Harvest',
    colRationale: 'Efficiency Rationale',
    colSchedule: 'Schedule',
    trendLabels: {
      improving: 'Improving',
      stable: 'Stable',
      declining: 'Declining',
    },
    actionLabels: {
      harvest_now: 'Harvest Now',
      prepare_harvest: 'Prepare Harvest',
      replant_baglog: 'Replant Baglog',
      rest_sterilize: 'Rest & Sterilize',
    },
    scheduleBtn: 'Schedule',
    scheduledBtn: 'Scheduled',
    notifTitlePrefix: 'Auto-Schedule Confirmed',
  },
  ar: {
    title: 'التحليلات التنبؤية والجدولة التلقائية بالذكاء الاصطناعي',
    subtitle:
      'تحليل أنماط الحصاد التاريخية للغرف النشطة لاقتراح مواعيد الزراعة والحصاد التالية تلقائياً لرفع الكفاءة.',
    refreshBtn: 'تحديث الجدول الذكي',
    loadingLabel: 'جاري تحليل الأنماط التاريخية...',
    retryBtn: 'إعادة المحاولة',
    efficiencyGainLabel: 'تحسن الكفاءة المتوقع',
    avgBeLabel: 'الكفاءة البيولوجية التاريخية',
    nextCycleTotalLabel: 'هدف الدورة القادمة',
    cyclesAnalyzedNote: 'دورات حصاد تاريخية محللة',
    chartTitle: 'نمط الحصاد التاريخي مقابل هدف الجدولة الذكية',
    summaryTitle: 'ملخص الأنماط التاريخية والكفاءة',
    objectives: {
      balanced_efficiency: 'كفاءة متوازنة',
      max_yield: 'أقصى إنتاجية',
      continuous_supply: 'إمداد مستمر',
    },
    colChamber: 'الغرفة النشطة',
    colHistory: 'النمط التاريخي',
    colAction: 'الإجراء المقترح',
    colPlanting: 'موعد الزراعة',
    colHarvest: 'موعد الحصاد',
    colRationale: 'تحليل الكفاءة',
    colSchedule: 'جدولة',
    trendLabels: {
      improving: 'تحسن',
      stable: 'مستقر',
      declining: 'تراجع',
    },
    actionLabels: {
      harvest_now: 'حصاد فوري',
      prepare_harvest: 'تحضير الحصاد',
      replant_baglog: 'إعادة الزراعة',
      rest_sterilize: 'راحة وتعقيم',
    },
    scheduleBtn: 'جدولة',
    scheduledBtn: 'مجدول',
    notifTitlePrefix: 'تم تأكيد الجدول التلقائي',
  },
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  lang,
  kumbungs,
  harvestHistory = [],
  telemetryHistory,
  dailyRevenue,
  monthlySales,
  inventory,
  orders,
  cloudDigest,
  iotWarnings = [],
  onNavigate,
  onActuateKumbung,
  onScheduleAction,
}) => {
  const t = TRANSLATIONS[lang];
  const kpiCopy = OVERVIEW_KPI_COPY[lang];
  const aiCopy = HARVEST_AI_COPY[lang];
  const advisorCopy = GROWTH_ADVISOR_COPY[lang];
  const predictiveCopy = PREDICTIVE_ANALYTICS_COPY[lang];
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [cycleFocus, setCycleFocus] = useState<string>(aiCopy.cycleOptions[0].value);
  const [aiPrediction, setAiPrediction] = useState<HarvestPredictionAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [advisorFocus, setAdvisorFocus] = useState<'all' | 'misting' | 'harvest' | 'ventilation'>(
    'all',
  );
  const [advisorData, setAdvisorData] = useState<GrowthAdvisorAnalysis | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState<Record<string, boolean>>({});

  const [predictiveObjective, setPredictiveObjective] =
    useState<PredictiveScheduleObjective>('balanced_efficiency');
  const [predictiveData, setPredictiveData] = useState<PredictiveAnalyticsResult | null>(() => {
    try {
      const cached = sessionStorage.getItem('kaffah_predictive_analytics_v1');
      if (!cached) return null;
      const parsed = JSON.parse(cached) as {
        lang?: Language;
        result?: PredictiveAnalyticsResult;
      };
      return parsed.lang === lang && parsed.result ? parsed.result : null;
    } catch {
      return null;
    }
  });
  const [predictiveLoading, setPredictiveLoading] = useState(false);
  const [predictiveError, setPredictiveError] = useState<string | null>(null);
  const [scheduledIds, setScheduledIds] = useState<Record<string, boolean>>({});
  const autoPredictiveTriggeredRef = useRef(false);

  const runPredictiveAnalytics = useCallback(
    async (targetObjective: PredictiveScheduleObjective = predictiveObjective) => {
      setPredictiveLoading(true);
      setPredictiveError(null);
      try {
        const response = await fetch('/api/ai/predictive-analytics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lang,
            objective: targetObjective,
          }),
        });
        const payload = (await response.json()) as PredictiveAnalyticsResult & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || `HTTP ${response.status}`);
        }
        setPredictiveData(payload);
        setScheduledIds({});
        try {
          sessionStorage.setItem(
            'kaffah_predictive_analytics_v1',
            JSON.stringify({ lang, result: payload }),
          );
        } catch {
          // Ignore storage quota issues
        }
      } catch (err) {
        setPredictiveError(
          err instanceof Error ? err.message : 'Predictive analytics request failed',
        );
      } finally {
        setPredictiveLoading(false);
      }
    },
    [lang, predictiveObjective],
  );

  useEffect(() => {
    if (
      kumbungs.length > 0 &&
      !predictiveData &&
      !predictiveLoading &&
      !autoPredictiveTriggeredRef.current
    ) {
      autoPredictiveTriggeredRef.current = true;
      void runPredictiveAnalytics('balanced_efficiency');
    }
  }, [kumbungs.length, predictiveData, predictiveLoading, runPredictiveAnalytics]);

  const handleConfirmSchedule = (item: PredictiveKumbungSchedule) => {
    setScheduledIds((prev) => ({ ...prev, [item.kumbungId]: true }));
    onScheduleAction?.(
      `${predictiveCopy.notifTitlePrefix}: ${item.kumbungName}`,
      `${predictiveCopy.actionLabels[item.recommendedAction]} · ${predictiveCopy.colPlanting}: ${item.nextPlantingDate} · ${predictiveCopy.colHarvest}: ${item.nextHarvestDate}`,
    );
  };

  const handleRunGrowthAdvisor = async () => {
    setAdvisorLoading(true);
    setAdvisorError(null);
    try {
      const response = await fetch('/api/ai/growth-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          focusArea: advisorFocus,
          clientKumbungs: kumbungs.map((k) => ({
            id: k.id,
            name: k.name,
            temperature: k.temperature,
            humidity: k.humidity,
            co2Ppm: k.co2Ppm,
            harvestReadinessPct: k.harvestReadinessPct,
            mistingActive: k.mistingActive,
            exhaustActive: k.exhaustActive,
            uvSterilizerActive: k.uvSterilizerActive,
            targetTemp: k.targetTemp,
            targetHumidity: k.targetHumidity,
          })),
        }),
      });
      const payload = (await response.json()) as GrowthAdvisorAnalysis & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `HTTP ${response.status}`);
      }
      setAdvisorData(payload);
      setAppliedSuggestionIds({});
    } catch (err) {
      setAdvisorError(err instanceof Error ? err.message : 'Growth Advisor request failed');
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleApplySuggestion = (suggestion: GrowthAdvisorSuggestion) => {
    if (!onActuateKumbung || !suggestion.actuatorPatch) return;
    onActuateKumbung(suggestion.kumbungId, suggestion.actuatorPatch);
    setAppliedSuggestionIds((prev) => ({ ...prev, [suggestion.id]: true }));
  };

  const liveTemps = kumbungs.map((k) => k.temperature);
  const liveHums = kumbungs.map((k) => k.humidity);
  const minLiveTemp = liveTemps.length > 0 ? Math.min(...liveTemps).toFixed(1) : '0.0';
  const maxLiveTemp = liveTemps.length > 0 ? Math.max(...liveTemps).toFixed(1) : '0.0';
  const minLiveHum = liveHums.length > 0 ? Math.min(...liveHums).toFixed(1) : '0.0';
  const maxLiveHum = liveHums.length > 0 ? Math.max(...liveHums).toFixed(1) : '0.0';
  const peakCo2 = kumbungs.length > 0 ? Math.max(...kumbungs.map((k) => k.co2Ppm)) : 0;
  const topReadyChamber =
    kumbungs.length > 0
      ? [...kumbungs].sort((a, b) => b.harvestReadinessPct - a.harvestReadinessPct)[0]
      : null;

  const handleRunHarvestPrediction = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/harvest-prediction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          telemetryHistory,
          growthCycleFocus: cycleFocus,
        }),
      });
      const payload = (await response.json()) as HarvestPredictionAnalysis & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || `HTTP ${response.status}`);
      }
      setAiPrediction(payload);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menjalankan analisis AI');
    } finally {
      setAiLoading(false);
    }
  };

  // Last-week telemetry & harvest baselines
  const avgTempWeek =
    telemetryHistory.length > 0
      ? Number(
          (
            telemetryHistory.reduce((s, p) => s + p.temperature, 0) / telemetryHistory.length
          ).toFixed(1),
        )
      : kumbungs.length > 0
        ? Number(
            (kumbungs.reduce((s, k) => s + k.temperature, 0) / kumbungs.length).toFixed(1),
          )
        : 24.5;
  const avgHumWeek =
    telemetryHistory.length > 0
      ? Number(
          (
            telemetryHistory.reduce((s, p) => s + p.humidity, 0) / telemetryHistory.length
          ).toFixed(1),
        )
      : kumbungs.length > 0
        ? Number(
            (kumbungs.reduce((s, k) => s + k.humidity, 0) / kumbungs.length).toFixed(1),
          )
        : 85.0;
  const avgCo2Week =
    telemetryHistory.length > 0
      ? Math.round(
          telemetryHistory.reduce((s, p) => s + p.co2Ppm, 0) / telemetryHistory.length,
        )
      : kumbungs.length > 0
        ? Math.round(kumbungs.reduce((s, k) => s + k.co2Ppm, 0) / kumbungs.length)
        : 710;
  const lastWeekHarvestTotalKg = dailyRevenue.reduce((s, d) => s + d.harvestKg, 0);

  // Automated KPI Calculations
  const totalYieldKg = kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0);
  const avgReadinessPct =
    kumbungs.length > 0
      ? Math.round(kumbungs.reduce((sum, k) => sum + k.harvestReadinessPct, 0) / kumbungs.length)
      : 0;
  const totalWaterSavedL = kumbungs.reduce((sum, k) => sum + k.waterSavedLiters, 0);
  const avgEnergyKwh =
    kumbungs.length > 0
      ? Number(
          (kumbungs.reduce((sum, k) => sum + k.energyKwhPerKg, 0) / kumbungs.length).toFixed(2),
        )
      : 0;

  const latestDay = dailyRevenue[dailyRevenue.length - 1];
  const prevDay = dailyRevenue[dailyRevenue.length - 2];
  const todayRevenue = latestDay?.revenueIdr || 0;
  const todayOrders = latestDay?.ordersCount || 0;
  const dailyDeltaPct =
    prevDay && prevDay.revenueIdr > 0
      ? Number((((todayRevenue - prevDay.revenueIdr) / prevDay.revenueIdr) * 100).toFixed(1))
      : 0;

  const latestMonth = monthlySales[monthlySales.length - 1];
  const prevMonth = monthlySales[monthlySales.length - 2];
  const currentMonthSales = latestMonth?.revenueIdr || 0;
  const currentMarginPct = latestMonth?.marginPct || 0;
  const monthlyDeltaPct =
    prevMonth && prevMonth.revenueIdr > 0
      ? Number(
          (((currentMonthSales - prevMonth.revenueIdr) / prevMonth.revenueIdr) * 100).toFixed(1),
        )
      : 0;

  const lowStockItems = inventory.filter((i) => i.stockKg <= i.minThresholdKg);
  const healthyStockCount = Math.max(0, inventory.length - lowStockItems.length);
  const healthyStockPct =
    inventory.length > 0 ? Math.round((healthyStockCount / inventory.length) * 100) : 100;
  const totalStockKg = inventory.reduce((sum, i) => sum + i.stockKg, 0);
  const inTransitCount = orders.filter((o) => o.fulfillmentStatus === 'in_transit').length;
  const settledOrdersCount = orders.filter((o) => o.paymentStatus === 'settled').length;

  // Radial gauge SVG geometry
  const gaugeRadius = 26;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeDashOffset =
    gaugeCircumference - (Math.min(100, Math.max(0, avgReadinessPct)) / 100) * gaugeCircumference;

  const exportRows = dailyRevenue.map((d) => ({
    tanggal: d.date,
    pendapatan_idr: d.revenueIdr,
    jumlah_pesanan: d.ordersCount,
    panen_kg: d.harvestKg,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {t.overview.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{t.overview.lead}</p>
        </div>
        <ExportToolbar
          lang={lang}
          filename="kaffah_laporan_harian"
          title="Laporan Pendapatan & Panen Harian 4B Kaffah"
          subtitle="Islamicity 4B Kaffah Agro-IoT"
          columns={[
            { header: 'Tanggal', key: 'tanggal' },
            { header: 'Pendapatan (IDR)', key: 'pendapatan_idr' },
            { header: 'Total Pesanan', key: 'jumlah_pesanan' },
            { header: 'Panen Jamur (Kg)', key: 'panen_kg' },
          ]}
          rows={exportRows}
        />
      </div>

      {/* Hero Facility Visual & Automated Sustainability Summary */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[210px] bg-slate-900">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_mushroom_kumbung_1796115332936.jpg"
              alt="Kumbung Otomatisasi IoT Islamicity 4B Kaffah"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-emerald-950 p-6 text-emerald-400 text-sm font-medium">
              Kumbung Otomatisasi IoT 4B Kaffah
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end p-5">
            <div className="text-white">
              <p className="text-xs text-emerald-300 font-medium">
                {kumbungs.length} Kumbung Aktif · Sinkronisasi Otomatis
              </p>
              <p className="text-sm font-semibold mt-0.5">
                Mikroklimat Terkendali · Zero-Waste Organik
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {kpiCopy.heroKicker}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 text-balance">
              {kpiCopy.heroTitle}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Droplets className="w-3.5 h-3.5 text-sky-500" />
                {kpiCopy.waterSavedLabel}
              </span>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {totalWaterSavedL.toLocaleString('id-ID')} L
              </p>
            </div>

            <div>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                {kpiCopy.energyLabel}
              </span>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {avgEnergyKwh} kWh/kg
              </p>
            </div>

            <div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {kpiCopy.activeNodesLabel}
              </span>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {kumbungs.length} Unit
              </p>
            </div>

            <div>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <PackageCheck className="w-3.5 h-3.5 text-emerald-500" />
                {kpiCopy.ordersSettledLabel}
              </span>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {settledOrdersCount} / {orders.length}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t.status.cloudVerified}
            </span>
            <span className="font-mono truncate max-w-md">
              SHA-256 Digest: {cloudDigest.slice(0, 24)}...
            </span>
          </div>
        </div>
      </div>

      {/* Automated Visual KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Card 1: Automated Daily Revenue + Recharts Sparkline */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.overview.kpiRevenueToday}
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                Rp {(todayRevenue / 1_000_000).toFixed(2)} Jt
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                dailyDeltaPct >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {dailyDeltaPct >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {dailyDeltaPct >= 0 ? `+${dailyDeltaPct}%` : `${dailyDeltaPct}%`}
            </span>
          </div>

          <KpiRevenueSparkline data={dailyRevenue} />

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {todayOrders} {kpiCopy.ordersTodayNote} · {kpiCopy.vsYesterday}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
            >
              <span>{kpiCopy.openFinance}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Card 2: Harvest Efficiency & Chamber Readiness Gauge */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {kpiCopy.harvestEfficiencyTitle}
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {avgReadinessPct}%
              </p>
              <p className="mt-0.5 text-[11px] font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {kpiCopy.projectedTotal}: {totalYieldKg.toFixed(1)} kg
              </p>
            </div>

            {/* Radial Efficiency Ring */}
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={gaugeRadius}
                  fill="none"
                  strokeWidth="6"
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={gaugeRadius}
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeDashOffset}
                  className="stroke-emerald-500 transition-all duration-300"
                />
              </svg>
              <span className="absolute text-[11px] font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {avgReadinessPct}%
              </span>
            </div>
          </div>

          {/* Per-Chamber Readiness Mini-Bars */}
          <div className="grid grid-cols-4 gap-2 items-end h-12 pt-1">
            {kumbungs.slice(0, 4).map((node, idx) => (
              <div key={node.id} className="flex flex-col items-center gap-1">
                <div className="w-full h-7 rounded bg-slate-100 dark:bg-slate-800/80 flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded transition-all ${
                      node.harvestReadinessPct >= 80 ? 'bg-emerald-500' : 'bg-sky-500'
                    }`}
                    style={{ height: `${Math.max(12, node.harvestReadinessPct)}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  K{idx + 1} · {node.harvestReadinessPct}%
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">{kpiCopy.avgReadiness}</span>
            <button
              type="button"
              onClick={() => onNavigate('iot')}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
            >
              <span>{kpiCopy.openIot}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Card 3: Monthly Cooperative Sales + Mini Comparison Bars */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.overview.kpiMonthlySales}
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                Rp {(currentMonthSales / 1_000_000).toFixed(1)} Jt
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                monthlyDeltaPct >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {monthlyDeltaPct >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
              {monthlyDeltaPct >= 0 ? `+${monthlyDeltaPct}%` : `${monthlyDeltaPct}%`} {kpiCopy.vsLastMonth}
            </span>
          </div>

          <KpiMonthlyMiniBars data={monthlySales} />

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              {kpiCopy.coopShareNote} {currentMarginPct}%
            </span>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
            >
              <span>{kpiCopy.openFinance}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Card 4: Multi-Warehouse Stock Health & Cold-Chain Fulfillment */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {kpiCopy.stockHealthTitle}
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {totalStockKg.toLocaleString('id-ID')} kg
              </p>
            </div>
            <span
              className={`text-xs font-mono tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                lowStockItems.length > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {healthyStockPct}% OK
            </span>
          </div>

          <div className="space-y-2 py-2">
            <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${healthyStockPct}%` }}
              />
              {lowStockItems.length > 0 && (
                <div
                  className="h-full bg-amber-500 transition-all"
                  style={{ width: `${100 - healthyStockPct}%` }}
                />
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                {healthyStockCount} {kpiCopy.optimalSkus}
              </span>
              <span
                className={
                  lowStockItems.length > 0
                    ? 'text-amber-600 dark:text-amber-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {lowStockItems.length} {kpiCopy.lowStockSkus} · {inTransitCount} {kpiCopy.inTransitLabel}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => onNavigate('pos_inventory')}
              className="font-medium text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
            >
              <span>{kpiCopy.reviewStock}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('blockchain')}
              className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
            >
              <span>{kpiCopy.trackShipments}</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* AI Predictive Analytics & Automated Planting/Harvest Scheduling Module */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-500 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {predictiveCopy.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {predictiveCopy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1116]">
              {(
                ['balanced_efficiency', 'max_yield', 'continuous_supply'] as PredictiveScheduleObjective[]
              ).map((obj) => (
                <button
                  key={obj}
                  type="button"
                  disabled={predictiveLoading}
                  onClick={() => {
                    setPredictiveObjective(obj);
                    void runPredictiveAnalytics(obj);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    predictiveObjective === obj
                      ? 'bg-white dark:bg-[#16202A] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {predictiveCopy.objectives[obj]}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={predictiveLoading}
              onClick={() => void runPredictiveAnalytics(predictiveObjective)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {predictiveLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{predictiveCopy.loadingLabel}</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{predictiveCopy.refreshBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Historical Cycle Pattern Visualization + Predictive Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-3 border-t border-slate-200 dark:border-slate-800/80">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {predictiveCopy.chartTitle}
              </p>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {harvestHistory.length} {predictiveCopy.cyclesAnalyzedNote}
              </span>
            </div>
            <HistoricalHarvestPatternChart
              cycles={harvestHistory}
              projectedNextCycleKg={predictiveData?.projectedNextCycleKg}
              avgProjectedBePct={predictiveData?.avgBiologicalEfficiencyPct}
              lang={lang}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {predictiveCopy.efficiencyGainLabel}
                </span>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {predictiveData ? `+${predictiveData.efficiencyGainPct}%` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {predictiveCopy.avgBeLabel}
                </span>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {predictiveData ? `${predictiveData.avgBiologicalEfficiencyPct}%` : '—'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {predictiveCopy.nextCycleTotalLabel}
                </span>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
                  {predictiveData ? `${predictiveData.projectedNextCycleKg} kg` : '—'}
                </p>
              </div>
            </div>

            {predictiveError ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="break-words">{predictiveError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void runPredictiveAnalytics(predictiveObjective)}
                  className="px-2.5 py-1 rounded-md border border-rose-500/40 font-medium whitespace-nowrap shrink-0"
                >
                  {predictiveCopy.retryBtn}
                </button>
              </div>
            ) : predictiveLoading && !predictiveData ? (
              <div className="space-y-2" aria-busy="true">
                <div className="h-4 w-3/4 rounded bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
                <div className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
                <div className="h-4 w-5/6 rounded bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {predictiveCopy.summaryTitle}
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {predictiveData?.patternSummary}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Automated Planting & Harvest Schedule Table */}
        {predictiveData && predictiveData.schedules.length > 0 && (
          <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800/80 pt-3">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">{predictiveCopy.colChamber}</th>
                  <th className="py-2 px-3 font-medium">{predictiveCopy.colHistory}</th>
                  <th className="py-2 px-3 font-medium">{predictiveCopy.colAction}</th>
                  <th className="py-2 px-3 font-medium">{predictiveCopy.colPlanting}</th>
                  <th className="py-2 px-3 font-medium">{predictiveCopy.colHarvest}</th>
                  <th className="py-2 px-3 font-medium">{predictiveCopy.colRationale}</th>
                  <th className="py-2 pl-3 text-right font-medium">{predictiveCopy.colSchedule}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {predictiveData.schedules.map((sched) => {
                  const isScheduled = Boolean(scheduledIds[sched.kumbungId]);
                  return (
                    <tr
                      key={sched.kumbungId}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30 align-top"
                    >
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {sched.kumbungName}
                        </p>
                        <p className="text-[11px] text-slate-400">{sched.species}</p>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono tabular-nums">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            sched.historicalTrend === 'improving'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : sched.historicalTrend === 'declining'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {sched.historicalTrend === 'declining' ? (
                            <TrendingDown className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingUp className="w-3.5 h-3.5" />
                          )}
                          {predictiveCopy.trendLabels[sched.historicalTrend]}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {sched.avgHistoricalYieldKg} kg · BE {sched.biologicalEfficiencyPct}%
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-medium text-slate-900 dark:text-slate-100 block">
                          {predictiveCopy.actionLabels[sched.recommendedAction]}
                        </span>
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                          +{sched.expectedYieldGainPct}% · {sched.nextScheduleWindow}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {sched.nextPlantingDate}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {sched.nextHarvestDate}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 min-w-[210px]">
                        {sched.efficiencyRationale}
                      </td>
                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isScheduled}
                          onClick={() => handleConfirmSchedule(sched)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isScheduled
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-emerald-600 text-white hover:bg-emerald-500'
                          }`}
                        >
                          {isScheduled ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>{predictiveCopy.scheduledBtn}</span>
                            </>
                          ) : (
                            <>
                              <CalendarCheck2 className="w-3 h-3" />
                              <span>{predictiveCopy.scheduleBtn}</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* AI Harvest Yield Prediction Analysis Module */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-emerald-500 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {aiCopy.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{aiCopy.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="whitespace-nowrap">{aiCopy.cycleLabel}:</span>
              <select
                value={cycleFocus}
                onChange={(e) => setCycleFocus(e.target.value)}
                disabled={aiLoading}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {aiCopy.cycleOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void handleRunHarvestPrediction()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{aiCopy.runningLabel}</span>
                </>
              ) : aiPrediction ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{aiCopy.rerunBtn}</span>
                </>
              ) : (
                <>
                  <BrainCircuit className="w-3.5 h-3.5" />
                  <span>{aiCopy.runBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 7-Day Sensor Input Baseline Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400">{aiCopy.avgTemp7d}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {avgTempWeek}°C
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">{aiCopy.avgHum7d}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {avgHumWeek}%
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">{aiCopy.avgCo27d}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
              {avgCo2Week} ppm
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">{aiCopy.weeklyHarvest7d}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {lastWeekHarvestTotalKg.toLocaleString('id-ID')} kg
            </p>
          </div>
        </div>

        {aiError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRunHarvestPrediction()}
              className="px-3 py-1.5 rounded-lg font-medium border border-rose-500/40 hover:bg-rose-500/15 whitespace-nowrap shrink-0"
            >
              {aiCopy.retryBtn}
            </button>
          </div>
        )}

        {aiLoading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
              <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
              <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
            </div>
            <div className="h-32 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
          </div>
        ) : aiPrediction ? (
          <div className="space-y-5">
            {/* AI Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {aiCopy.projectedLabel}
                </p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {aiPrediction.totalProjectedKg.toFixed(1)} kg
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {aiCopy.baselineLabel}
                </p>
                {(() => {
                  const diffKg = aiPrediction.totalProjectedKg - aiPrediction.baselineKg;
                  const diffPct =
                    aiPrediction.baselineKg > 0
                      ? (diffKg / aiPrediction.baselineKg) * 100
                      : 0;
                  return (
                    <p
                      className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                        diffKg >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {diffKg >= 0 ? '+' : ''}
                      {diffKg.toFixed(1)} kg ({diffPct >= 0 ? '+' : ''}
                      {diffPct.toFixed(1)}%)
                    </p>
                  );
                })()}
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                  <CalendarClock className="w-3.5 h-3.5 text-sky-500" />
                  {aiCopy.windowLabel}
                </p>
                <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                  {aiPrediction.optimalWindowDays}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {aiCopy.confidenceLabel}
                </p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {aiPrediction.confidencePct}%
                </p>
                <p className="text-[10px] font-mono tabular-nums text-slate-400">
                  {new Date(aiPrediction.generatedAt).toLocaleTimeString()}
                </p>
              </div>
            </div>

            {/* Executive Summary + Environmental Drivers */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
              <div className="lg:col-span-7 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {aiCopy.title}
                </p>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {aiPrediction.executiveSummary}
                </p>
              </div>
              <div className="lg:col-span-5 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {aiCopy.driversTitle}
                </p>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  {aiPrediction.keyDrivers.map((driver, idx) => (
                    <li key={idx}>{driver}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Per-Chamber Yield & Growth Cycle Breakdown */}
            <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-800/80 pt-3">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">{aiCopy.colChamber}</th>
                    <th className="py-2 px-3 font-medium">{aiCopy.colCycle}</th>
                    <th className="py-2 px-3 text-right font-medium">{aiCopy.colPredicted}</th>
                    <th className="py-2 px-3 text-right font-medium">{aiCopy.colDelta}</th>
                    <th className="py-2 px-3 font-medium">{aiCopy.colWindow}</th>
                    <th className="py-2 px-3 font-medium">{aiCopy.colRisk}</th>
                    <th className="py-2 pl-3 font-medium">{aiCopy.colRecommendation}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                  {aiPrediction.chambers.map((ch) => (
                    <tr
                      key={ch.kumbungId}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30 align-top"
                    >
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {ch.kumbungName}
                        </p>
                        <p className="text-[11px] text-slate-400">{ch.species}</p>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {ch.growthCyclePhase}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {ch.predictedYieldKg.toFixed(1)} kg
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          ch.yieldDeltaPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {ch.yieldDeltaPct >= 0 ? '+' : ''}
                        {ch.yieldDeltaPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {ch.optimalHarvestDay}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            ch.riskLevel === 'high'
                              ? 'text-rose-600 dark:text-rose-400'
                              : ch.riskLevel === 'moderate'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {ch.riskLevel === 'low' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {ch.riskLevel === 'high'
                            ? aiCopy.riskHigh
                            : ch.riskLevel === 'moderate'
                              ? aiCopy.riskModerate
                              : aiCopy.riskLow}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-slate-600 dark:text-slate-300 min-w-[200px]">
                        {ch.recommendation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">{aiCopy.readyPrompt}</p>
        )}
      </section>

      {/* AI Growth Advisor Module */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2">
              <Sprout className="w-4 h-4 text-emerald-500 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {advisorCopy.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {advisorCopy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span className="whitespace-nowrap">{advisorCopy.focusLabel}:</span>
              <select
                value={advisorFocus}
                onChange={(e) =>
                  setAdvisorFocus(
                    e.target.value as 'all' | 'misting' | 'harvest' | 'ventilation',
                  )
                }
                disabled={advisorLoading}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
              >
                {advisorCopy.focusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={advisorLoading}
              onClick={() => void handleRunGrowthAdvisor()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {advisorLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{advisorCopy.loadingLabel}</span>
                </>
              ) : advisorData ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{advisorCopy.refreshBtn}</span>
                </>
              ) : (
                <>
                  <Sprout className="w-3.5 h-3.5" />
                  <span>{advisorCopy.generateBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Telemetry Snapshot Input Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400">{advisorCopy.liveTempRange}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {minLiveTemp}–{maxLiveTemp}°C
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">{advisorCopy.liveHumRange}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {minLiveHum}–{maxLiveHum}%
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">{advisorCopy.peakCo2}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
              {peakCo2} ppm
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">{advisorCopy.topReadiness}</span>
            <p className="mt-0.5 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
              {topReadyChamber
                ? `${topReadyChamber.harvestReadinessPct}% (${topReadyChamber.name})`
                : '-'}
            </p>
          </div>
        </div>

        {advisorError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{advisorError}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRunGrowthAdvisor()}
              className="px-3 py-1.5 rounded-lg font-medium border border-rose-500/40 hover:bg-rose-500/15 whitespace-nowrap shrink-0"
            >
              {advisorCopy.retryBtn}
            </button>
          </div>
        )}

        {advisorLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
            <div className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
            <div className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
            <div className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
            <div className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800/80 animate-pulse" />
          </div>
        ) : advisorData ? (
          <div className="space-y-4">
            {advisorData.overallStatus && (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {advisorData.overallStatus}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {advisorData.suggestions.map((suggestion) => {
                const isApplied = Boolean(appliedSuggestionIds[suggestion.id]);
                const hasPatch =
                  Boolean(suggestion.actuatorPatch) &&
                  Object.keys(suggestion.actuatorPatch ?? {}).length > 0 &&
                  Boolean(onActuateKumbung);

                const CategoryIcon =
                  suggestion.category === 'misting_cycle'
                    ? Droplets
                    : suggestion.category === 'ventilation_co2'
                      ? Fan
                      : suggestion.category === 'sterilization_uv'
                        ? ShieldAlert
                        : CalendarClock;

                return (
                  <div
                    key={suggestion.id}
                    className="rounded-lg bg-slate-50 dark:bg-[#0B1116] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                          <CategoryIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{advisorCopy.categoryLabels[suggestion.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            {suggestion.kumbungName}
                          </span>
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0 ${
                            suggestion.priority === 'high'
                              ? 'text-amber-600 dark:text-amber-400'
                              : suggestion.priority === 'medium'
                                ? 'text-sky-600 dark:text-sky-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {suggestion.priority === 'high' && (
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                          )}
                          {advisorCopy.priorityLabels[suggestion.priority]}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {suggestion.title}
                      </h3>

                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {suggestion.rationale}
                      </p>

                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 pt-1">
                        {suggestion.actionSummary}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {advisorCopy.yieldGainPrefix}
                        {suggestion.expectedYieldGainPct.toFixed(1)}%
                      </span>

                      <div className="flex items-center gap-2">
                        {hasPatch && (
                          <button
                            type="button"
                            disabled={isApplied}
                            onClick={() => handleApplySuggestion(suggestion)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              isApplied
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-emerald-600 text-white hover:bg-emerald-500'
                            }`}
                          >
                            {isApplied ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>{advisorCopy.appliedBtn}</span>
                              </>
                            ) : (
                              <>
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>{advisorCopy.applyBtn}</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate('iot')}
                          className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
                        >
                          <span>{advisorCopy.inspectChamber}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">{advisorCopy.readyPrompt}</p>
        )}
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.iotChartTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('iot')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Buka Kontrol IoT
            </button>
          </div>
          <TelemetryYieldChart data={telemetryHistory} />
          {iotWarnings.length > 0 && (
            <div
              role="alert"
              className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-start justify-between gap-3 text-xs text-amber-700 dark:text-amber-400"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">Peringatan Ambang IoT:</strong>{' '}
                  {iotWarnings.join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('iot')}
                className="font-medium underline whitespace-nowrap shrink-0"
              >
                Atur Ambang
              </button>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.revenueChartTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Laporan Koperasi
            </button>
          </div>
          <DailyRevenueBarChart data={dailyRevenue} />
        </div>
      </div>

      {/* Monthly Performance + Low Stock & Recent Orders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.overview.monthlyChartTitle}
          </h2>
          <MonthlyPerformanceChart data={monthlySales} />
        </div>

        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.recentOrders}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('blockchain')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Lacak Kiriman
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 px-3 font-medium">Pembeli</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 pl-3 text-right font-medium">Nilai (IDR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {order.customerAlias}
                      <span className="block text-[11px] text-slate-400">
                        {order.warehouseName} · WA {order.whatsappNotified ? 'Terkirim' : 'Antre'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          order.fulfillmentStatus === 'delivered'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {order.fulfillmentStatus === 'delivered'
                          ? 'Diterima'
                          : order.fulfillmentStatus === 'in_transit'
                            ? 'Dalam Kiriman'
                            : 'Dikemas'}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      Rp {order.totalIdr.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {lowStockItems.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Pengingat Stok Menipis: </span>
                {lowStockItems
                  .map((i) => `${i.name} (${i.warehouseName}: ${i.stockKg} kg)`)
                  .join(' · ')}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
