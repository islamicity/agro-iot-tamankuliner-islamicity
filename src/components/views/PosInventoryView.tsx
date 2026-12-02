import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  List,
  Minus,
  Plus,
  QrCode,
  ScanLine,
  ShoppingCart,
  Smartphone,
  Trash2,
  Warehouse,
  X,
} from 'lucide-react';
import {
  EncryptedCustomerRecord,
  Language,
  WarehouseItem,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import { ExportToolbar } from '../ExportToolbar';
import { InventoryQrModal } from '../InventoryQrModal';
import { ScannerView } from './ScannerView';

interface PosInventoryViewProps {
  lang: Language;
  inventory: WarehouseItem[];
  customers: EncryptedCustomerRecord[];
  searchQuery: string;
  scannedItemId?: string | null;
  onClearScannedItem?: () => void;
  onAdjustStock: (itemId: string, deltaKg: number) => Promise<void>;
  onCheckout: (payload: {
    warehouseId: string;
    customerId: string;
    paymentMethod: 'qris' | 'bank_api' | 'coop_wallet';
    lines: Array<{ itemId: string; qtyKg: number }>;
  }) => Promise<boolean>;
}

const POS_QR_COPY: Record<
  Language,
  {
    scannedBannerTitle: string;
    scannedBannerSubtitle: string;
    liveStock: string;
    pricePerKg: string;
    warehouse: string;
    batch: string;
    lowStock: string;
    inStock: string;
    qrAction: string;
    lookupPlaceholder: string;
    lookupBtn: string;
    lookupNotFound: string;
    closeScan: string;
    modeInventory: string;
    modeScanner: string;
  }
> = {
  id: {
    scannedBannerTitle: 'Detail Produk Terpindai & Stok Langsung',
    scannedBannerSubtitle: 'Data diperbarui real-time dari inventaris multi-gudang.',
    liveStock: 'Stok Tersedia',
    pricePerKg: 'Harga / Kg',
    warehouse: 'Gudang',
    batch: 'Batch',
    lowStock: 'Stok Menipis',
    inStock: 'Stok Aman',
    qrAction: 'QR',
    lookupPlaceholder: 'Tempel SKU / payload QR...',
    lookupBtn: 'Cek QR',
    lookupNotFound: 'Produk dengan kode/SKU tersebut tidak ditemukan.',
    closeScan: 'Tutup Detail',
    modeInventory: 'Inventaris & Kasir',
    modeScanner: 'Kamera Scanner',
  },
  en: {
    scannedBannerTitle: 'Scanned Product Details & Live Stock',
    scannedBannerSubtitle: 'Real-time product level synchronized across multi-warehouse inventory.',
    liveStock: 'Live Stock',
    pricePerKg: 'Price / Kg',
    warehouse: 'Warehouse',
    batch: 'Batch',
    lowStock: 'Low Stock',
    inStock: 'In Stock',
    qrAction: 'QR',
    lookupPlaceholder: 'Paste SKU / scanned QR payload...',
    lookupBtn: 'Lookup QR',
    lookupNotFound: 'No matching inventory item found for that QR code or SKU.',
    closeScan: 'Dismiss',
    modeInventory: 'Inventory & POS',
    modeScanner: 'Camera Scanner',
  },
  ar: {
    scannedBannerTitle: 'تفاصيل المنتج الممسوح والمخزون المباشر',
    scannedBannerSubtitle: 'بيانات محدثة لحظياً من مخزون المستودعات المتعددة.',
    liveStock: 'المخزون الحالي',
    pricePerKg: 'السعر / كجم',
    warehouse: 'المستودع',
    batch: 'الدفعة',
    lowStock: 'مخزون منخفض',
    inStock: 'متوفر',
    qrAction: 'QR',
    lookupPlaceholder: 'ألصق SKU أو بيانات QR...',
    lookupBtn: 'فحص QR',
    lookupNotFound: 'لم يتم العثور على منتج مطابق لهذا الرمز.',
    closeScan: 'إغلاق',
    modeInventory: 'المخزون والكاشير',
    modeScanner: 'ماسح الكاميرا',
  },
};

export const PosInventoryView: React.FC<PosInventoryViewProps> = ({
  lang,
  inventory,
  customers,
  searchQuery,
  scannedItemId,
  onClearScannedItem,
  onAdjustStock,
  onCheckout,
}) => {
  const t = TRANSLATIONS[lang];
  const qrCopy = POS_QR_COPY[lang];
  const [viewMode, setViewMode] = useState<'inventory' | 'scanner'>('inventory');
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [qrItemId, setQrItemId] = useState<string | null>(null);
  const [previewScannedId, setPreviewScannedId] = useState<string | null>(null);
  const [scanLookupInput, setScanLookupInput] = useState('');
  const [scanLookupError, setScanLookupError] = useState<string | null>(null);

  const [cart, setCart] = useState<Array<{ item: WarehouseItem; qtyKg: number }>>([]);
  const [customerId, setCustomerId] = useState<string>(customers[0]?.id || 'cust-01');
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'bank_api' | 'coop_wallet'>('bank_api');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const qrItem = useMemo(
    () => inventory.find((i) => i.id === qrItemId) || null,
    [inventory, qrItemId],
  );

  const effectiveScannedId = previewScannedId ?? scannedItemId ?? null;
  const activeScannedItem = useMemo(
    () => (effectiveScannedId ? inventory.find((i) => i.id === effectiveScannedId) || null : null),
    [inventory, effectiveScannedId],
  );

  const warehouses = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of inventory) {
      map.set(item.warehouseId, item.warehouseName);
    }
    return Array.from(map.entries());
  }, [inventory]);

  const categories = useMemo(
    () => Array.from(new Set(inventory.map((i) => i.category))),
    [inventory],
  );

  const filteredInventory = inventory.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.batchCode.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesWh = selectedWarehouse === 'all' || item.warehouseId === selectedWarehouse;
    const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesLow = !lowStockOnly || item.stockKg <= item.minThresholdKg;
    return matchesSearch && matchesWh && matchesCat && matchesLow;
  });

  const addToCart = (item: WarehouseItem) => {
    if (item.stockKg <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.item.id === item.id
            ? { ...c, qtyKg: Math.min(item.stockKg, c.qtyKg + 5) }
            : c,
        );
      }
      return [...prev, { item, qtyKg: Math.min(item.stockKg, 5) }];
    });
  };

  const updateCartQty = (itemId: string, nextQty: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.item.id === itemId
            ? { ...c, qtyKg: Math.max(0, Math.min(c.item.stockKg, nextQty)) }
            : c,
        )
        .filter((c) => c.qtyKg > 0),
    );
  };

  const cartTotal = cart.reduce((sum, line) => sum + line.qtyKg * line.item.unitPriceIdr, 0);

  const handleDismissScanned = () => {
    setPreviewScannedId(null);
    onClearScannedItem?.();
  };

  const handleScanLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = scanLookupInput.trim();
    if (!raw) return;

    let candidateId = '';
    let candidateSku = '';

    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { id?: string; sku?: string };
        candidateId = parsed.id?.trim() || '';
        candidateSku = parsed.sku?.trim() || '';
      } catch {
        // Fallback to raw string match
      }
    } else if (raw.includes('scanItem=') || raw.includes('sku=')) {
      try {
        const parsedUrl = new URL(raw.startsWith('http') ? raw : `https://local.test/?${raw.replace(/^\?/, '')}`);
        candidateId = parsedUrl.searchParams.get('scanItem')?.trim() || '';
        candidateSku = parsedUrl.searchParams.get('sku')?.trim() || '';
      } catch {
        // Fallback to raw string match
      }
    }

    const queryLower = raw.toLowerCase();
    const matched = inventory.find(
      (item) =>
        (candidateId && item.id === candidateId) ||
        (candidateSku && item.sku.toLowerCase() === candidateSku.toLowerCase()) ||
        item.id.toLowerCase() === queryLower ||
        item.sku.toLowerCase() === queryLower ||
        item.batchCode.toLowerCase() === queryLower,
    );

    if (matched) {
      setScanLookupError(null);
      setPreviewScannedId(matched.id);
      setScanLookupInput('');
    } else {
      setScanLookupError(qrCopy.lookupNotFound);
    }
  };

  const handleCompleteCheckout = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setFeedback(null);
    const ok = await onCheckout({
      warehouseId: cart[0].item.warehouseId,
      customerId: customerId || customers[0]?.id || 'cust-01',
      paymentMethod,
      lines: cart.map((c) => ({ itemId: c.item.id, qtyKg: c.qtyKg })),
    });
    setSubmitting(false);
    if (ok) {
      setCart([]);
      setFeedback('Pembayaran berhasil, stok gudang terpotong otomatis & notifikasi WhatsApp terkirim.');
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  const exportRows = filteredInventory.map((i) => ({
    sku: i.sku,
    produk: i.name,
    kategori: i.category,
    gudang: i.warehouseName,
    stok_kg: i.stockKg,
    batas_min_kg: i.minThresholdKg,
    harga_idr: i.unitPriceIdr,
    batch: i.batchCode,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.pos.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.pos.lead}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1116]">
            <button
              type="button"
              onClick={() => setViewMode('inventory')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'inventory'
                  ? 'bg-white dark:bg-[#111921] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{qrCopy.modeInventory}</span>
              {cart.length > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-emerald-600 dark:text-emerald-400">
                  ({cart.length})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('scanner')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'scanner'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{qrCopy.modeScanner}</span>
            </button>
          </div>

          <ExportToolbar
            lang={lang}
            filename="kaffah_inventaris_gudang"
            title="Laporan Stok Multi-Gudang & Harga Produk"
            subtitle="Sinkronisasi Kasir Otomatis"
            columns={[
              { header: 'SKU', key: 'sku' },
              { header: 'Nama Produk', key: 'produk' },
              { header: 'Kategori', key: 'kategori' },
              { header: 'Lokasi Gudang', key: 'gudang' },
              { header: 'Stok (Kg)', key: 'stok_kg' },
              { header: 'Batas Min (Kg)', key: 'batas_min_kg' },
              { header: 'Harga/Kg (IDR)', key: 'harga_idr' },
              { header: 'Kode Batch', key: 'batch' },
            ]}
            rows={exportRows}
          />
        </div>
      </div>

      {viewMode === 'scanner' ? (
        <ScannerView
          lang={lang}
          inventory={inventory}
          onItemScanned={(id) => setPreviewScannedId(id)}
          onAdjustStock={onAdjustStock}
          onAddToCart={addToCart}
          onClose={() => setViewMode('inventory')}
        />
      ) : (
        <>

      {/* Mobile Scanned Product & Live Stock Lookup Card */}
      {activeScannedItem && (
        <section
          aria-label={qrCopy.scannedBannerTitle}
          className="rounded-xl border border-emerald-500/40 bg-white dark:bg-[#111921] p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {qrCopy.scannedBannerTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {qrCopy.scannedBannerSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismissScanned}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              aria-label={qrCopy.closeScan}
            >
              <X className="w-3.5 h-3.5" />
              <span>{qrCopy.closeScan}</span>
            </button>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-800/80">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={
                  activeScannedItem.imageUrl ||
                  '/src/assets/images/product_oyster_mushroom_1796115333302.jpg'
                }
                alt={activeScannedItem.name}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-lg object-cover shrink-0 bg-slate-800"
              />
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {activeScannedItem.name}
                </p>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {activeScannedItem.sku} · {qrCopy.batch} {activeScannedItem.batchCode} ·{' '}
                  {activeScannedItem.category}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {qrCopy.warehouse}: {activeScannedItem.warehouseName}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 sm:gap-6">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {qrCopy.liveStock}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-lg font-bold font-mono tabular-nums ${
                    activeScannedItem.stockKg <= activeScannedItem.minThresholdKg
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {activeScannedItem.stockKg <= activeScannedItem.minThresholdKg ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  {activeScannedItem.stockKg} kg
                </span>
                <span className="block text-[10px] text-slate-400">
                  {activeScannedItem.stockKg <= activeScannedItem.minThresholdKg
                    ? qrCopy.lowStock
                    : qrCopy.inStock}{' '}
                  (Min {activeScannedItem.minThresholdKg} kg)
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {qrCopy.pricePerKg}
                </span>
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  Rp {activeScannedItem.unitPriceIdr.toLocaleString('id-ID')}
                </span>
                <span className="block text-[10px] font-mono text-slate-400">
                  {activeScannedItem.updatedAt}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void onAdjustStock(activeScannedItem.id, -5)}
                disabled={activeScannedItem.stockKg < 5}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                -5kg
              </button>
              <button
                type="button"
                onClick={() => void onAdjustStock(activeScannedItem.id, 10)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                +10kg
              </button>
              <button
                type="button"
                onClick={() => addToCart(activeScannedItem)}
                disabled={activeScannedItem.stockKg <= 0}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                + Kasir
              </button>
              <button
                type="button"
                onClick={() => setQrItemId(activeScannedItem.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{qrCopy.qrAction}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Filters & QR Scanner Lookup Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Warehouse className="w-4 h-4 text-slate-500" />
            <select
              aria-label="Filter gudang"
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#111921] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
            >
              <option value="all">{t.pos.allWarehouses}</option>
              {warehouses.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Filter kategori"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#111921] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
          >
            <option value="all">{t.pos.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              lowStockOnly
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                : 'bg-white dark:bg-[#111921] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.pos.lowStockOnly}
          </button>
        </div>

        <form onSubmit={handleScanLookupSubmit} className="flex items-center gap-2">
          <div className="relative">
            <ScanLine className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={scanLookupInput}
              onChange={(e) => {
                setScanLookupInput(e.target.value);
                if (scanLookupError) setScanLookupError(null);
              }}
              placeholder={qrCopy.lookupPlaceholder}
              aria-label={qrCopy.lookupPlaceholder}
              className="pl-8 pr-3 py-1.5 w-56 sm:w-64 rounded-lg text-xs bg-white dark:bg-[#111921] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111921] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {qrCopy.lookupBtn}
          </button>
        </form>
      </div>

      {scanLookupError && (
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">{scanLookupError}</p>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Multi-Warehouse Stock Grid */}
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Produk & Batch</th>
                  <th className="py-3 px-3 font-medium">Gudang</th>
                  <th className="py-3 px-3 text-right font-medium">Stok (Kg)</th>
                  <th className="py-3 px-3 text-right font-medium">Harga / Kg</th>
                  <th className="py-3 px-4 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {filteredInventory.map((item) => {
                  const isLow = item.stockKg <= item.minThresholdKg;
                  const isScanned = activeScannedItem?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/30 ${
                        isScanned ? 'bg-emerald-500/5' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              item.imageUrl ||
                              '/src/assets/images/product_oyster_mushroom_1796115333302.jpg'
                            }
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover shrink-0 bg-slate-800"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {item.sku} · {item.batchCode} · {item.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {item.warehouseName}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            isLow
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.stockKg} kg
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {isLow ? 'Stok Menipis' : `Min ${item.minThresholdKg} kg`}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        Rp {item.unitPriceIdr.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQrItemId(item.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                            title={`QR Code ${item.name}`}
                            aria-label={`QR Code ${item.name}`}
                          >
                            <QrCode className="w-3 h-3" />
                            <span>{qrCopy.qrAction}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onAdjustStock(item.id, 10)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                            title="Tambah stok 10 kg"
                          >
                            +10kg
                          </button>
                          <button
                            type="button"
                            onClick={() => addToCart(item)}
                            disabled={item.stockKg <= 0}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap shrink-0"
                          >
                            + Kasir
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Integrated POS / Cashier Terminal */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-500" />
              <span>{t.pos.cartTitle}</span>
            </h2>
            <span className="text-xs font-mono text-slate-500">{cart.length} item</span>
          </div>

          {cart.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border-y border-slate-200 dark:border-slate-800/80">
              {t.pos.emptyCart}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border-y border-slate-200 dark:border-slate-800/80">
              {cart.map((line) => (
                <div key={line.item.id} className="py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {line.item.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      Rp {(line.qtyKg * line.item.unitPriceIdr).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.item.id, line.qtyKg - 1)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700"
                      aria-label="Kurangi"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-mono w-10 text-center">
                      {line.qtyKg}kg
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.item.id, line.qtyKg + 1)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700"
                      aria-label="Tambah"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCartQty(line.item.id, 0)}
                      className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                      aria-label="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.pos.selectCustomer}
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.alias} ({c.maskedPhone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {t.pos.paymentMethod}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['bank_api', 'API Bank'],
                    ['qris', 'QRIS'],
                    ['coop_wallet', 'Dompet 4B'],
                  ] as const
                ).map(([method, label]) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                      paymentMethod === method
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-[#0B1116] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 text-sm font-semibold">
              <span className="text-slate-600 dark:text-slate-300">Total Pembayaran</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                Rp {cartTotal.toLocaleString('id-ID')}
              </span>
            </div>

            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={() => void handleCompleteCheckout()}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-40 transition-colors"
            >
              {submitting ? 'Memproses...' : t.pos.checkoutBtn}
            </button>

            {feedback && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {feedback}
              </p>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      <InventoryQrModal
        lang={lang}
        item={qrItem}
        onClose={() => setQrItemId(null)}
        onPreviewScanned={(id) => setPreviewScannedId(id)}
      />
    </div>
  );
};
