import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  QrCode,
  Smartphone,
  X,
} from 'lucide-react';
import { Language, WarehouseItem } from '../types/platform';

interface InventoryQrModalProps {
  lang: Language;
  item: WarehouseItem | null;
  onClose: () => void;
  onPreviewScanned: (itemId: string) => void;
}

type QrPayloadMode = 'url' | 'json';

const QR_MODAL_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    modeUrl: string;
    modeJson: string;
    scanHintUrl: string;
    scanHintJson: string;
    stockLabel: string;
    priceLabel: string;
    warehouseLabel: string;
    batchLabel: string;
    lowStock: string;
    optimalStock: string;
    downloadPng: string;
    downloadSvg: string;
    copyLink: string;
    copied: string;
    previewMobile: string;
    close: string;
  }
> = {
  id: {
    title: 'Generator QR Code Produk Gudang',
    subtitle:
      'Pindai menggunakan kamera ponsel untuk membuka detail produk dan stok terkini secara instan.',
    modeUrl: 'Tautan Scan Seluler',
    modeJson: 'Payload JSON Offline',
    scanHintUrl: 'Arahkan kamera HP ke QR Code untuk membuka halaman stok langsung produk ini.',
    scanHintJson: 'Format data terstruktur untuk pemindai inventaris gudang offline.',
    stockLabel: 'Stok Saat Ini',
    priceLabel: 'Harga / Kg',
    warehouseLabel: 'Lokasi Gudang',
    batchLabel: 'Kode Batch',
    lowStock: 'Stok Menipis',
    optimalStock: 'Stok Aman',
    downloadPng: 'Unduh PNG',
    downloadSvg: 'Unduh SVG',
    copyLink: 'Salin Tautan',
    copied: 'Tersalin',
    previewMobile: 'Pratinjau Tampilan Scan HP',
    close: 'Tutup',
  },
  en: {
    title: 'Inventory Item QR Code Generator',
    subtitle:
      'Scan with any mobile device camera to instantly retrieve product details and live stock levels.',
    modeUrl: 'Mobile Scan URL',
    modeJson: 'Offline JSON Payload',
    scanHintUrl: 'Point a mobile camera at this QR code to open the live stock lookup card.',
    scanHintJson: 'Structured payload formatted for offline warehouse handheld QR scanners.',
    stockLabel: 'Current Stock',
    priceLabel: 'Unit Price / Kg',
    warehouseLabel: 'Warehouse',
    batchLabel: 'Batch Code',
    lowStock: 'Low Stock',
    optimalStock: 'In Stock',
    downloadPng: 'Download PNG',
    downloadSvg: 'Download SVG',
    copyLink: 'Copy Scan Link',
    copied: 'Copied',
    previewMobile: 'Preview Mobile Scan View',
    close: 'Close',
  },
  ar: {
    title: 'مولد رمز QR لمنتجات المستودع',
    subtitle:
      'امسح الرمز بكاميرا الهاتف المحمول لعرض تفاصيل المنتج ومستويات المخزون الحالية فوراً.',
    modeUrl: 'رابط المسح عبر الهاتف',
    modeJson: 'بيانات JSON محلية',
    scanHintUrl: 'وجّه كاميرا الهاتف نحو رمز QR لفتح بطاقة المخزون المباشرة لهذا المنتج.',
    scanHintJson: 'بيانات مهيكلة لأجهزة مسح المستودعات غير المتصلة بالإنترنت.',
    stockLabel: 'المخزون الحالي',
    priceLabel: 'السعر / كجم',
    warehouseLabel: 'المستودع',
    batchLabel: 'رمز الدفعة',
    lowStock: 'مخزون منخفض',
    optimalStock: 'متوفر',
    downloadPng: 'تنزيل PNG',
    downloadSvg: 'تنزيل SVG',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ',
    previewMobile: 'معاينة شاشة المسح',
    close: 'إغلاق',
  },
};

export const InventoryQrModal: React.FC<InventoryQrModalProps> = ({
  lang,
  item,
  onClose,
  onPreviewScanned,
}) => {
  const copy = QR_MODAL_COPY[lang];
  const [mode, setMode] = useState<QrPayloadMode>('url');
  const [pngDataUrl, setPngDataUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const scanUrl = item
    ? `${window.location.origin}/?scanItem=${encodeURIComponent(item.id)}&sku=${encodeURIComponent(item.sku)}`
    : '';

  const payloadText = item
    ? mode === 'url'
      ? scanUrl
      : JSON.stringify({
          id: item.id,
          sku: item.sku,
          name: item.name,
          category: item.category,
          batchCode: item.batchCode,
          warehouse: item.warehouseName,
          stockKg: item.stockKg,
          unitPriceIdr: item.unitPriceIdr,
          updatedAt: item.updatedAt,
        })
    : '';

  useEffect(() => {
    if (!item || !payloadText) return;
    let cancelled = false;

    void QRCode.toDataURL(payloadText, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }).then((url) => {
      if (!cancelled) setPngDataUrl(url);
    });

    void QRCode.toString(payloadText, {
      type: 'svg',
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    }).then((svg) => {
      if (!cancelled) setSvgMarkup(svg);
    });

    return () => {
      cancelled = true;
    };
  }, [item, payloadText]);

  if (!item) return null;

  const isLow = item.stockKg <= item.minThresholdKg;

  const handleDownloadPng = () => {
    if (!pngDataUrl) return;
    const link = document.createElement('a');
    link.href = pngDataUrl;
    link.download = `qr_${item.sku.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `qr_${item.sku.toLowerCase()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(payloadText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111921] p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-emerald-500 shrink-0" />
              <h2
                id="qr-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {copy.title}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={copy.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1116]">
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'url'
                ? 'bg-white dark:bg-[#16202A] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {copy.modeUrl}
          </button>
          <button
            type="button"
            onClick={() => setMode('json')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'json'
                ? 'bg-white dark:bg-[#16202A] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {copy.modeJson}
          </button>
        </div>

        {/* QR Display + Live Product Details */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 flex flex-col items-center justify-center p-3 rounded-lg bg-white border border-slate-200">
            {pngDataUrl ? (
              <img
                src={pngDataUrl}
                alt={`QR Code ${item.name} (${item.sku})`}
                className="w-44 h-44 object-contain"
              />
            ) : (
              <div className="w-44 h-44 bg-slate-100 animate-pulse rounded" />
            )}
            <span className="mt-1.5 text-[11px] font-mono tabular-nums font-semibold text-slate-700">
              {item.sku}
            </span>
          </div>

          <div className="sm:col-span-7 space-y-3 text-xs">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.name}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.category}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-200 dark:border-slate-800/80">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {copy.stockLabel}
                </span>
                <span
                  className={`mt-0.5 inline-flex items-center gap-1 text-sm font-bold font-mono tabular-nums ${
                    isLow
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {isLow ? (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  {item.stockKg} kg
                </span>
                <span className="block text-[10px] text-slate-400">
                  {isLow ? copy.lowStock : copy.optimalStock} (Min {item.minThresholdKg} kg)
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {copy.priceLabel}
                </span>
                <span className="mt-0.5 block text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  Rp {item.unitPriceIdr.toLocaleString('id-ID')}
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {copy.warehouseLabel}
                </span>
                <span className="mt-0.5 block font-medium text-slate-800 dark:text-slate-200">
                  {item.warehouseName}
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {copy.batchLabel}
                </span>
                <span className="mt-0.5 block font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                  {item.batchCode}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {mode === 'url' ? copy.scanHintUrl : copy.scanHintJson}
            </p>
          </div>
        </div>

        {/* Encoded Target Preview */}
        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
            {payloadText}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyPayload()}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? copy.copied : copy.copyLink}</span>
          </button>
        </div>

        {/* Actions Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onPreviewScanned(item.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{copy.previewMobile}</span>
            <ExternalLink className="w-3 h-3" />
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.downloadSvg}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{copy.downloadPng}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
