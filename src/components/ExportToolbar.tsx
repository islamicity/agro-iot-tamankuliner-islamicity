import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Sheet, Table } from 'lucide-react';
import {
  ExportColumn,
  exportToCSV,
  exportToExcel,
  exportToGoogleSheets,
  exportToPDF,
} from '../lib/exports';
import { TRANSLATIONS } from '../lib/i18n';
import { Language } from '../types/platform';

interface ExportToolbarProps {
  lang: Language;
  filename: string;
  title: string;
  subtitle: string;
  columns: ExportColumn[];
  rows: Array<Record<string, string | number | boolean>>;
}

export const ExportToolbar: React.FC<ExportToolbarProps> = ({
  lang,
  filename,
  title,
  subtitle,
  columns,
  rows,
}) => {
  const t = TRANSLATIONS[lang];
  const [sheetsToast, setSheetsToast] = useState<string | null>(null);

  const handleSheets = async () => {
    const res = await exportToGoogleSheets(filename, columns, rows);
    setSheetsToast(
      res.copiedToClipboard
        ? 'Data disalin ke clipboard & diunduh (.csv) untuk ditempel ke Google Sheets.'
        : 'File import Google Sheets (.csv) berhasil diunduh.',
    );
    setTimeout(() => setSheetsToast(null), 4000);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => exportToPDF(filename, title, subtitle, columns, rows)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#16202A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
      >
        <FileText className="w-3.5 h-3.5 text-rose-500" />
        <span>{t.actions.exportPdf}</span>
      </button>

      <button
        type="button"
        onClick={() => exportToExcel(filename, title, columns, rows)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#16202A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
        <span>{t.actions.exportExcel}</span>
      </button>

      <button
        type="button"
        onClick={() => exportToCSV(filename, columns, rows)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#16202A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
      >
        <Table className="w-3.5 h-3.5 text-sky-500" />
        <span>{t.actions.exportCsv}</span>
      </button>

      <button
        type="button"
        onClick={() => void handleSheets()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
      >
        <Sheet className="w-3.5 h-3.5" />
        <span>{t.actions.exportSheets}</span>
      </button>

      {sheetsToast && (
        <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
          {sheetsToast}
        </span>
      )}
    </div>
  );
};
