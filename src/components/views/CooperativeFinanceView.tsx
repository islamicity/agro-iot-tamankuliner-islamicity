import React, { useState } from 'react';
import { CheckCircle2, FileDown, Mail, Send } from 'lucide-react';
import {
  CoopLedgerEntry,
  DailyRevenuePoint,
  Language,
  MonthlySalesPoint,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import { exportSalesPerformancePDF } from '../../lib/exports';
import { DailyRevenueBarChart, MonthlyPerformanceChart } from '../Charts';
import { ExportToolbar } from '../ExportToolbar';

const FINANCE_PDF_COPY: Record<
  Language,
  {
    downloadSummaryPdf: string;
    summaryTitle: string;
    totalMonthlyLabel: string;
    farmerShareLabel: string;
    sevenDayRevenueLabel: string;
    settledApiLabel: string;
    downloadedPrefix: string;
    pagesWord: string;
  }
> = {
  id: {
    downloadSummaryPdf: 'Unduh Ringkasan Penjualan (PDF)',
    summaryTitle: 'Ringkasan Performa Penjualan Siap Ekspor PDF',
    totalMonthlyLabel: 'Akumulasi Penjualan Bulanan',
    farmerShareLabel: 'Bagi Hasil Petani (80%)',
    sevenDayRevenueLabel: 'Pendapatan 7 Hari Terakhir',
    settledApiLabel: 'Pencairan Lunas API Bank',
    downloadedPrefix: 'Laporan PDF lokal berhasil diunduh:',
    pagesWord: 'halaman',
  },
  en: {
    downloadSummaryPdf: 'Download Sales Summary (PDF)',
    summaryTitle: 'Sales Performance Summary Ready for PDF Export',
    totalMonthlyLabel: 'Cumulative Monthly Sales',
    farmerShareLabel: 'Farmer Profit Share (80%)',
    sevenDayRevenueLabel: 'Last 7-Day Revenue',
    settledApiLabel: 'Settled Bank API Payouts',
    downloadedPrefix: 'Local PDF report downloaded:',
    pagesWord: 'pages',
  },
  ar: {
    downloadSummaryPdf: 'تنزيل ملخص المبيعات (PDF)',
    summaryTitle: 'ملخص أداء المبيعات الجاهز للتصدير PDF',
    totalMonthlyLabel: 'إجمالي المبيعات الشهرية',
    farmerShareLabel: 'حصة أرباح المزارعين (80%)',
    sevenDayRevenueLabel: 'إيرادات آخر 7 أيام',
    settledApiLabel: 'المدفوعات البنكية المكتملة',
    downloadedPrefix: 'تم تنزيل تقرير PDF محلياً:',
    pagesWord: 'صفحات',
  },
};

interface CooperativeFinanceViewProps {
  lang: Language;
  ledger: CoopLedgerEntry[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  adminEmail: string;
  onSettleBank: (payload: {
    memberName: string;
    amountIdr: number;
    type: 'harvest_payout' | 'bank_settlement';
  }) => Promise<void>;
  onSendWeeklyEmail: (email: string) => Promise<void>;
}

export const CooperativeFinanceView: React.FC<CooperativeFinanceViewProps> = ({
  lang,
  ledger,
  dailyRevenue,
  monthlySales,
  adminEmail,
  onSettleBank,
  onSendWeeklyEmail,
}) => {
  const t = TRANSLATIONS[lang];
  const pdfCopy = FINANCE_PDF_COPY[lang];
  const [memberName, setMemberName] = useState('Kelompok Tani Jamur Bogor 01');
  const [amountIdr, setAmountIdr] = useState('2500000');
  const [reportEmail, setReportEmail] = useState(adminEmail || 'tamankuliner.islamicity@gmail.com');
  const [emailSentMsg, setEmailSentMsg] = useState<string | null>(null);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const totalSettled = ledger
    .filter((l) => l.status === 'settled')
    .reduce((sum, l) => sum + l.amountIdr, 0);

  const totalMonthlySales = monthlySales.reduce((sum, m) => sum + m.revenueIdr, 0);
  const totalFarmerShare = monthlySales.reduce((sum, m) => sum + m.coopShareIdr, 0);
  const sevenDayRevenue = dailyRevenue.reduce((sum, d) => sum + d.revenueIdr, 0);
  const sevenDayOrders = dailyRevenue.reduce((sum, d) => sum + d.ordersCount, 0);

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountIdr);
    if (!memberName.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    await onSettleBank({ memberName, amountIdr: numeric, type: 'harvest_payout' });
  };

  const handleWeeklyDispatch = async () => {
    await onSendWeeklyEmail(reportEmail);
    setEmailSentMsg(`Ringkasan mingguan otomatis dikirim ke ${reportEmail}`);
    setTimeout(() => setEmailSentMsg(null), 5000);
  };

  const handleDownloadSalesPdf = () => {
    const result = exportSalesPerformancePDF({
      lang,
      adminEmail: reportEmail || adminEmail || 'admin@islamicity-kaffah.id',
      dailyRevenue,
      monthlySales,
      ledger,
    });
    setPdfFeedback(`${pdfCopy.downloadedPrefix} ${result.filename} (${result.pageCount} ${pdfCopy.pagesWord})`);
    setTimeout(() => setPdfFeedback(null), 6000);
  };

  const exportRows = ledger.map((l) => ({
    referensi: l.bankRef,
    anggota: l.memberName,
    jenis: l.type,
    jumlah_idr: l.amountIdr,
    status: l.status,
    tanggal: l.createdAt,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.finance.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.finance.lead}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadSalesPdf}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{pdfCopy.downloadSummaryPdf}</span>
          </button>
          <ExportToolbar
            lang={lang}
            filename="kaffah_keuangan_koperasi"
            title="Laporan Keuangan Koperasi & Penyelesaian API Perbankan"
            subtitle="Islamicity 4B Kaffah Cooperative"
            columns={[
              { header: 'Referensi Bank', key: 'referensi' },
              { header: 'Anggota / Sumber', key: 'anggota' },
              { header: 'Jenis Transaksi', key: 'jenis' },
              { header: 'Nominal (IDR)', key: 'jumlah_idr' },
              { header: 'Status', key: 'status' },
              { header: 'Waktu', key: 'tanggal' },
            ]}
            rows={exportRows}
          />
        </div>
      </div>

      {pdfFeedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{pdfFeedback}</span>
        </div>
      )}

      {/* Executive Sales Summary Strip (Included in Local jsPDF Export) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {pdfCopy.summaryTitle}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            jsPDF · A4 · {monthlySales.length} bln · {dailyRevenue.length} hr · {ledger.length} entri
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {pdfCopy.totalMonthlyLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              Rp {totalMonthlySales.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {pdfCopy.farmerShareLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              Rp {totalFarmerShare.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {pdfCopy.sevenDayRevenueLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
              Rp {sevenDayRevenue.toLocaleString('id-ID')}
            </p>
            <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500">
              {sevenDayOrders} order
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {pdfCopy.settledApiLabel}
            </p>
            <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              Rp {totalSettled.toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* Revenue & Monthly Summary Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            {t.overview.revenueChartTitle}
          </h2>
          <DailyRevenueBarChart data={dailyRevenue} />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            {t.overview.monthlyChartTitle}
          </h2>
          <MonthlyPerformanceChart data={monthlySales} />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Banking Payout Form + Weekly Admin Email */}
        <div className="xl:col-span-5 space-y-6">
          <form
            onSubmit={(e) => void handleSettle(e)}
            className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                API Perbankan Instan Koperasi
              </h2>
              <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                Rp {totalSettled.toLocaleString('id-ID')}
              </span>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Penerima Anggota Koperasi / Petani
              </label>
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Nominal Pencairan (IDR)</label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={amountIdr}
                onChange={(e) => setAmountIdr(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t.finance.settleBankBtn}</span>
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-500" />
              <span>{t.finance.weeklyReportTitle}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mengirim ringkasan analitik pendapatan, volume panen, dan peringatan stok gudang setiap minggu ke email admin.
            </p>
            <div className="flex gap-2">
              <input
                type="email"
                value={reportEmail}
                onChange={(e) => setReportEmail(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => void handleWeeklyDispatch()}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-medium hover:opacity-90 whitespace-nowrap"
              >
                {t.actions.sendWeeklyEmail}
              </button>
            </div>
            {emailSentMsg && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {emailSentMsg}
              </p>
            )}
          </div>
        </div>

        {/* Cooperative Ledger Table */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Buku Besar Koperasi & Transaksi Digital
            </h2>
            <span className="text-xs font-mono text-slate-500">{ledger.length} entri</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Referensi</th>
                  <th className="py-3 px-3 font-medium">Anggota / Sumber</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Nominal (IDR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono text-slate-900 dark:text-slate-100">
                      {entry.bankRef}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {entry.memberName}
                      </p>
                      <p className="text-[11px] text-slate-400">{entry.type}</p>
                    </td>
                    <td className="py-3 px-3 text-emerald-600 dark:text-emerald-400 font-medium">
                      {entry.status === 'settled' ? 'Lunas (API)' : 'Menunggu'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      Rp {entry.amountIdr.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
