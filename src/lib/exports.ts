import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  CoopLedgerEntry,
  DailyRevenuePoint,
  Language,
  MonthlySalesPoint,
} from '../types/platform';

export interface ExportColumn {
  header: string;
  key: string;
}

export function exportToCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const headerLine = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((c) => {
        const val = row[c.key] ?? '';
        return `"${String(val).replace(/"/g, '""')}"`;
      })
      .join(','),
  );
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${filename}.csv`);
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const formattedRows = rows.map((row) => {
    const out: Record<string, string | number | boolean> = {};
    for (const col of columns) {
      out[col.header] = row[col.key] ?? '';
    }
    return out;
  });
  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportToPDF(
  filename: string,
  title: string,
  subtitle: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFillColor(11, 17, 22);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 64, 'F');

  doc.setTextColor(16, 185, 129);
  doc.setFontSize(14);
  doc.text('ISLAMICITY 4B KAFFAH AGRO-IOT', 40, 28);

  doc.setTextColor(241, 245, 249);
  doc.setFontSize(11);
  doc.text(title, 40, 46);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(9);
  doc.text(`${subtitle} · ${new Date().toLocaleString()}`, 40, 82);

  autoTable(doc, {
    startY: 96,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => String(row[c.key] ?? ''))),
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(`${filename}.pdf`);
}

export interface SalesPerformancePdfParams {
  lang: Language;
  adminEmail: string;
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  ledger: CoopLedgerEntry[];
  filename?: string;
}

export interface SalesPerformancePdfResult {
  filename: string;
  pageCount: number;
  generatedAt: string;
}

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY?: number };
};

function formatIdrCompact(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function exportSalesPerformancePDF({
  lang,
  adminEmail,
  dailyRevenue,
  monthlySales,
  ledger,
  filename,
}: SalesPerformancePdfParams): SalesPerformancePdfResult {
  // Standard PDF Type1 Helvetica supports Latin characters cleanly; use English labels for 'ar' so glyphs never break.
  const isId = lang === 'id';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' }) as JsPdfWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const resolvedName = filename || `kaffah_ringkasan_performa_penjualan_${dateStamp}`;

  // Header Banner
  doc.setFillColor(11, 17, 22);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 82, pageWidth, 3, 'F');

  doc.setTextColor(16, 185, 129);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('ISLAMICITY 4B KAFFAH AGRO-IOT COOPERATIVE', marginX, 26);

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(15);
  doc.text(
    isId
      ? 'Laporan Ringkasan Performa Penjualan & Keuangan Koperasi'
      : 'Cooperative Sales Performance & Financial Summary Report',
    marginX,
    47,
  );

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.text(
    `${isId ? 'Admin' : 'Admin'}: ${adminEmail}   |   ${isId ? 'Diunduh Lokal' : 'Generated Locally'}: ${now.toLocaleString(isId ? 'id-ID' : 'en-US')}`,
    marginX,
    66,
  );

  // Aggregate KPI Metrics
  const totalMonthlyGross = monthlySales.reduce((sum, m) => sum + m.revenueIdr, 0);
  const totalFarmerShare = monthlySales.reduce((sum, m) => sum + m.coopShareIdr, 0);
  const totalCoopMargin = Math.max(0, totalMonthlyGross - totalFarmerShare);
  const latestMonth = monthlySales[monthlySales.length - 1];
  const prevMonth = monthlySales.length > 1 ? monthlySales[monthlySales.length - 2] : undefined;
  const momGrowthPct =
    latestMonth && prevMonth && prevMonth.revenueIdr > 0
      ? ((latestMonth.revenueIdr - prevMonth.revenueIdr) / prevMonth.revenueIdr) * 100
      : 0;

  const sevenDayRevenue = dailyRevenue.reduce((sum, d) => sum + d.revenueIdr, 0);
  const sevenDayOrders = dailyRevenue.reduce((sum, d) => sum + d.ordersCount, 0);
  const sevenDayHarvest = dailyRevenue.reduce((sum, d) => sum + d.harvestKg, 0);
  const totalSettledLedger = ledger
    .filter((l) => l.status === 'settled')
    .reduce((sum, l) => sum + l.amountIdr, 0);

  // KPI Summary Cards Row (4 columns)
  const kpiY = 100;
  const cardGap = 10;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 58;

  const kpiCards = [
    {
      label: isId ? 'TOTAL PENJUALAN BULANAN' : 'CUMULATIVE MONTHLY SALES',
      value: formatIdrCompact(totalMonthlyGross),
      sub: latestMonth
        ? `${latestMonth.month}: ${momGrowthPct >= 0 ? '+' : ''}${momGrowthPct.toFixed(1)}% MoM`
        : '-',
      accent: [16, 185, 129] as [number, number, number],
    },
    {
      label: isId ? 'BAGI HASIL PETANI (80%)' : 'FARMER PROFIT SHARE (80%)',
      value: formatIdrCompact(totalFarmerShare),
      sub: `${isId ? 'Margin koperasi' : 'Coop margin'}: ${formatIdrCompact(totalCoopMargin)}`,
      accent: [14, 165, 233] as [number, number, number],
    },
    {
      label: isId ? 'PENDAPATAN HARIAN (7 HARI)' : '7-DAY DAILY REVENUE',
      value: formatIdrCompact(sevenDayRevenue),
      sub: `${sevenDayOrders} ${isId ? 'order' : 'orders'} · ${sevenDayHarvest.toFixed(0)} kg`,
      accent: [245, 158, 11] as [number, number, number],
    },
    {
      label: isId ? 'PENCAIRAN LUNAS (API BANK)' : 'SETTLED BANK DISBURSEMENTS',
      value: formatIdrCompact(totalSettledLedger),
      sub: `${ledger.filter((l) => l.status === 'settled').length}/${ledger.length} ${isId ? 'entri lunas' : 'settled entries'}`,
      accent: [139, 92, 246] as [number, number, number],
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, kpiY, cardWidth, cardHeight, 4, 4, 'FD');

    doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.rect(x, kpiY, cardWidth, 3, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 8, kpiY + 15);

    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, x + 8, kpiY + 32);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(card.sub, x + 8, kpiY + 47);
  });

  // Section 1: Monthly Sales Performance Table
  let cursorY = kpiY + cardHeight + 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isId
      ? '1. Ringkasan Performa Penjualan Bulanan & Distribusi Bagi Hasil'
      : '1. Monthly Sales Performance & Profit-Sharing Summary',
    marginX,
    cursorY,
  );

  const avgMarginPct =
    monthlySales.length > 0
      ? monthlySales.reduce((sum, m) => sum + m.marginPct, 0) / monthlySales.length
      : 0;

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [
      [
        isId ? 'Periode Bulan' : 'Month',
        isId ? 'Penjualan Kotor (IDR)' : 'Gross Sales (IDR)',
        isId ? 'Bagi Hasil Petani 80% (IDR)' : 'Farmer Share 80% (IDR)',
        isId ? 'Margin Koperasi 20% (IDR)' : 'Coop Margin 20% (IDR)',
        isId ? 'Margin (%)' : 'Margin (%)',
      ],
    ],
    body: monthlySales.map((m) => [
      m.month,
      formatIdrCompact(m.revenueIdr),
      formatIdrCompact(m.coopShareIdr),
      formatIdrCompact(Math.max(0, m.revenueIdr - m.coopShareIdr)),
      `${m.marginPct.toFixed(1)}%`,
    ]),
    foot: [
      [
        isId ? 'TOTAL KUMULATIF' : 'CUMULATIVE TOTAL',
        formatIdrCompact(totalMonthlyGross),
        formatIdrCompact(totalFarmerShare),
        formatIdrCompact(totalCoopMargin),
        `${avgMarginPct.toFixed(1)}%`,
      ],
    ],
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [16, 185, 129],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  // Section 2: 7-Day Daily Revenue Analytics
  cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 120) + 20;
  if (cursorY > pageHeight - 140) {
    doc.addPage();
    cursorY = 44;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isId
      ? '2. Analitik Pendapatan Harian & Volume Panen (7 Hari Terakhir)'
      : '2. Daily Revenue & Harvest Volume Analytics (Last 7 Days)',
    marginX,
    cursorY,
  );

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [
      [
        isId ? 'Tanggal' : 'Date',
        isId ? 'Pendapatan Harian (IDR)' : 'Daily Revenue (IDR)',
        isId ? 'Jumlah Pesanan' : 'Orders',
        isId ? 'Rata-Rata / Order (IDR)' : 'Avg / Order (IDR)',
        isId ? 'Volume Panen (kg)' : 'Harvest (kg)',
      ],
    ],
    body: dailyRevenue.map((d) => {
      const avgOrder = d.ordersCount > 0 ? d.revenueIdr / d.ordersCount : 0;
      return [
        d.date,
        formatIdrCompact(d.revenueIdr),
        String(d.ordersCount),
        formatIdrCompact(avgOrder),
        `${d.harvestKg.toFixed(1)} kg`,
      ];
    }),
    foot: [
      [
        isId ? 'TOTAL 7 HARI' : '7-DAY TOTAL',
        formatIdrCompact(sevenDayRevenue),
        String(sevenDayOrders),
        formatIdrCompact(sevenDayOrders > 0 ? sevenDayRevenue / sevenDayOrders : 0),
        `${sevenDayHarvest.toFixed(1)} kg`,
      ],
    ],
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [14, 116, 144],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  // Section 3: Cooperative Ledger & Instant Bank Settlements
  cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 120) + 20;
  if (cursorY > pageHeight - 130) {
    doc.addPage();
    cursorY = 44;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    isId
      ? '3. Buku Besar Koperasi & Riwayat Penyelesaian API Perbankan'
      : '3. Cooperative Ledger & Instant Banking API Settlements',
    marginX,
    cursorY,
  );

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [
      [
        isId ? 'Referensi Bank' : 'Bank Ref',
        isId ? 'Anggota / Sumber' : 'Member / Source',
        isId ? 'Jenis' : 'Type',
        isId ? 'Status' : 'Status',
        isId ? 'Nominal (IDR)' : 'Amount (IDR)',
        isId ? 'Tanggal' : 'Timestamp',
      ],
    ],
    body: ledger.map((entry) => [
      entry.bankRef,
      entry.memberName,
      entry.type.replace(/_/g, ' '),
      entry.status === 'settled' ? (isId ? 'Lunas (API)' : 'Settled') : isId ? 'Menunggu' : 'Pending',
      formatIdrCompact(entry.amountIdr),
      entry.createdAt ? new Date(entry.createdAt).toLocaleDateString(isId ? 'id-ID' : 'en-US') : '-',
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 4.5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      4: { halign: 'right' },
    },
  });

  // Add page footer to every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 32, pageWidth - marginX, pageHeight - 32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      isId
        ? 'Dokumen ini dibuat secara lokal melalui jsPDF · Islamicity 4B Kaffah Agro-IoT'
        : 'Generated locally via jsPDF · Islamicity 4B Kaffah Agro-IoT',
      marginX,
      pageHeight - 18,
    );
    doc.text(
      `${isId ? 'Halaman' : 'Page'} ${i} / ${pageCount}`,
      pageWidth - marginX,
      pageHeight - 18,
      { align: 'right' },
    );
  }

  doc.save(`${resolvedName}.pdf`);

  return {
    filename: `${resolvedName}.pdf`,
    pageCount,
    generatedAt: now.toISOString(),
  };
}

export async function exportToGoogleSheets(
  filename: string,
  columns: ExportColumn[],
  rows: Array<Record<string, string | number | boolean>>,
): Promise<{ copiedToClipboard: boolean }> {
  const tsvHeader = columns.map((c) => c.header).join('\t');
  const tsvRows = rows.map((row) =>
    columns.map((c) => String(row[c.key] ?? '').replace(/\t|\n/g, ' ')).join('\t'),
  );
  const tsv = [tsvHeader, ...tsvRows].join('\n');

  let copiedToClipboard = false;
  try {
    await navigator.clipboard.writeText(tsv);
    copiedToClipboard = true;
  } catch {
    copiedToClipboard = false;
  }

  // Also download a Google Sheets compatible .csv import file
  exportToCSV(`${filename}_google_sheets`, columns, rows);
  return { copiedToClipboard };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
