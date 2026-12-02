import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Flashlight,
  ImageUp,
  PackageCheck,
  Pause,
  Play,
  RefreshCw,
  ScanLine,
  ShoppingCart,
  SwitchCamera,
  Trash2,
  X,
} from 'lucide-react';
import { Language, WarehouseItem } from '../../types/platform';

type ScanActionMode = 'inspect' | 'add_10' | 'sub_5' | 'add_cart';

interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  itemId: string;
  itemName: string;
  sku: string;
  stockAfterKg: number;
  actionLabel: string;
}

export interface ScannerViewProps {
  lang: Language;
  inventory: WarehouseItem[];
  onItemScanned: (itemId: string) => void;
  onAdjustStock: (itemId: string, deltaKg: number) => Promise<void>;
  onAddToCart: (item: WarehouseItem) => void;
  onClose?: () => void;
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

const SCANNER_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    startCamera: string;
    stopCamera: string;
    pauseScan: string;
    resumeScan: string;
    uploadImage: string;
    torch: string;
    cameraSelect: string;
    modeLabel: string;
    modeInspect: string;
    modeAdd10: string;
    modeSub5: string;
    modeCart: string;
    awaitingTitle: string;
    awaitingDesc: string;
    cameraActive: string;
    cameraPaused: string;
    cameraOff: string;
    permissionDenied: string;
    noCameraFound: string;
    cameraErrorGeneric: string;
    unrecognizedQr: string;
    lastScanned: string;
    noScanYet: string;
    noScanYetDesc: string;
    liveStock: string;
    pricePerKg: string;
    warehouse: string;
    batch: string;
    lowStock: string;
    inStock: string;
    viewInInventory: string;
    historyTitle: string;
    historyEmpty: string;
    clearHistory: string;
    closeScanner: string;
    actionMatched: string;
    actionAdd10: string;
    actionSub5: string;
    actionCart: string;
    insufficientStock: string;
  }
> = {
  id: {
    title: 'Pemindai Kamera QR Inventaris',
    subtitle:
      'Arahkan kamera perangkat ke label QR produk untuk melihat stok langsung atau memperbarui inventaris secara cepat.',
    startCamera: 'Aktifkan Kamera',
    stopCamera: 'Matikan Kamera',
    pauseScan: 'Jeda Pindai',
    resumeScan: 'Lanjut Pindai',
    uploadImage: 'Pindai Gambar QR',
    torch: 'Lampu Kilat',
    cameraSelect: 'Pilih Kamera',
    modeLabel: 'Aksi Otomatis Saat Terpindai',
    modeInspect: 'Cek Detail Saja',
    modeAdd10: 'Auto +10 kg',
    modeSub5: 'Auto -5 kg',
    modeCart: 'Auto + Kasir',
    awaitingTitle: 'Kamera Siap Dipindai',
    awaitingDesc:
      'Klik Aktifkan Kamera untuk membaca QR Code secara real-time, atau unggah gambar QR dari perangkat.',
    cameraActive: 'Kamera Aktif · Menunggu QR Code',
    cameraPaused: 'Pemindaian Dijeda',
    cameraOff: 'Kamera Nonaktif',
    permissionDenied:
      'Akses kamera ditolak oleh browser. Izinkan akses kamera di pengaturan situs atau gunakan Pindai Gambar QR.',
    noCameraFound:
      'Tidak ditemukan perangkat kamera aktif. Hubungkan kamera atau gunakan fitur Pindai Gambar QR.',
    cameraErrorGeneric:
      'Gagal membuka kamera perangkat. Pastikan tidak sedang dipakai aplikasi lain atau unggah gambar QR.',
    unrecognizedQr: 'QR terbaca namun tidak cocok dengan produk inventaris mana pun:',
    lastScanned: 'Produk Terpindai Terakhir',
    noScanYet: 'Belum ada produk terpindai',
    noScanYetDesc:
      'Hasil pemindaian QR akan menampilkan stok terkini, lokasi gudang, serta tombol aksi cepat di sini.',
    liveStock: 'Stok Langsung',
    pricePerKg: 'Harga / Kg',
    warehouse: 'Gudang',
    batch: 'Batch',
    lowStock: 'Stok Menipis',
    inStock: 'Stok Aman',
    viewInInventory: 'Lihat di Daftar Inventaris',
    historyTitle: 'Riwayat Pindai Sesi Ini',
    historyEmpty: 'Belum ada aktivitas pemindaian di sesi ini.',
    clearHistory: 'Bersihkan',
    closeScanner: 'Kembali ke Daftar',
    actionMatched: 'Detail Dicek',
    actionAdd10: 'Stok +10 kg',
    actionSub5: 'Stok -5 kg',
    actionCart: 'Masuk Kasir',
    insufficientStock: 'Stok Kurang (<5 kg)',
  },
  en: {
    title: 'Camera QR Inventory Scanner',
    subtitle:
      'Point your device camera at any product QR label to inspect live stock or trigger instant warehouse updates.',
    startCamera: 'Start Camera',
    stopCamera: 'Stop Camera',
    pauseScan: 'Pause',
    resumeScan: 'Resume',
    uploadImage: 'Scan QR Image',
    torch: 'Flashlight',
    cameraSelect: 'Select Camera',
    modeLabel: 'Auto-Action on Scan',
    modeInspect: 'Inspect Only',
    modeAdd10: 'Auto +10 kg',
    modeSub5: 'Auto -5 kg',
    modeCart: 'Auto + Cashier',
    awaitingTitle: 'Camera Ready for Scanning',
    awaitingDesc:
      'Click Start Camera to read product QR labels in real time, or upload a QR image from your device.',
    cameraActive: 'Camera Live · Align QR inside frame',
    cameraPaused: 'Scanning Paused',
    cameraOff: 'Camera Off',
    permissionDenied:
      'Camera permission was denied. Allow camera access in browser settings or use Scan QR Image.',
    noCameraFound:
      'No camera device detected. Connect a webcam or use Scan QR Image instead.',
    cameraErrorGeneric:
      'Unable to start the device camera. Check if another app is using it or upload a QR image.',
    unrecognizedQr: 'Decoded QR payload did not match any inventory SKU or ID:',
    lastScanned: 'Last Scanned Item',
    noScanYet: 'No item scanned yet',
    noScanYetDesc:
      'Scanned items appear here immediately with live warehouse stock levels and quick adjustment actions.',
    liveStock: 'Live Stock',
    pricePerKg: 'Price / Kg',
    warehouse: 'Warehouse',
    batch: 'Batch',
    lowStock: 'Low Stock',
    inStock: 'In Stock',
    viewInInventory: 'Open in Inventory',
    historyTitle: 'Session Scan Log',
    historyEmpty: 'No scans recorded in this session yet.',
    clearHistory: 'Clear',
    closeScanner: 'Back to Inventory',
    actionMatched: 'Inspected',
    actionAdd10: 'Stock +10 kg',
    actionSub5: 'Stock -5 kg',
    actionCart: 'Added to Cart',
    insufficientStock: 'Insufficient (<5 kg)',
  },
  ar: {
    title: 'ماسح رمز QR بالكاميرا للمخزون',
    subtitle:
      'وجّه كاميرا الجهاز نحو ملصق QR للمنتج لفحص المخزون المباشر أو تحديث الكميات بسرعة.',
    startCamera: 'تشغيل الكاميرا',
    stopCamera: 'إيقاف الكاميرا',
    pauseScan: 'إيقاف مؤقت',
    resumeScan: 'استئناف',
    uploadImage: 'مسح صورة QR',
    torch: 'الفلاش',
    cameraSelect: 'اختر الكاميرا',
    modeLabel: 'إجراء تلقائي عند المسح',
    modeInspect: 'فحص فقط',
    modeAdd10: 'تلقائي +10 كجم',
    modeSub5: 'تلقائي -5 كجم',
    modeCart: 'تلقائي + الكاشير',
    awaitingTitle: 'الكاميرا جاهزة للمسح',
    awaitingDesc:
      'اضغط تشغيل الكاميرا لقراءة رموز QR مباشرة، أو ارفع صورة رمز QR من جهازك.',
    cameraActive: 'الكاميرا نشطة · وجّه الرمز داخل الإطار',
    cameraPaused: 'المسح متوقف مؤقتاً',
    cameraOff: 'الكاميرا متوقفة',
    permissionDenied:
      'تم رفض إذن الكاميرا. فعّل الإذن من إعدادات المتصفح أو استخدم مسح صورة QR.',
    noCameraFound: 'لم يتم العثور على كاميرا. وصّل كاميرا أو استخدم مسح صورة QR.',
    cameraErrorGeneric: 'تعذر تشغيل الكاميرا. تأكد من عدم استخدامها أو ارفع صورة QR.',
    unrecognizedQr: 'تمت قراءة الرمز لكنه لا يطابق أي منتج في المخزون:',
    lastScanned: 'آخر منتج ممسوح',
    noScanYet: 'لم يتم مسح أي منتج بعد',
    noScanYetDesc:
      'تظهر هنا تفاصيل المنتج الممسوح ومستويات المخزون الحالية وأزرار التعديل السريع.',
    liveStock: 'المخزون الحالي',
    pricePerKg: 'السعر / كجم',
    warehouse: 'المستودع',
    batch: 'الدفعة',
    lowStock: 'مخزون منخفض',
    inStock: 'متوفر',
    viewInInventory: 'عرض في المخزون',
    historyTitle: 'سجل المسح لهذه الجلسة',
    historyEmpty: 'لا توجد عمليات مسح مسجلة بعد.',
    clearHistory: 'مسح السجل',
    closeScanner: 'العودة للقائمة',
    actionMatched: 'تم الفحص',
    actionAdd10: 'المخزون +10 كجم',
    actionSub5: 'المخزون -5 كجم',
    actionCart: 'أضيف للكاشير',
    insufficientStock: 'مخزون غير كافٍ',
  },
};

export const ScannerView: React.FC<ScannerViewProps> = ({
  lang,
  inventory,
  onItemScanned,
  onAdjustStock,
  onAddToCart,
  onClose,
}) => {
  const copy = SCANNER_COPY[lang];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<BarcodeDetectorLike | null>(null);
  const lastScanStampRef = useRef<{ payload: string; at: number }>({ payload: '', at: 0 });
  const isDecodingRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [actionMode, setActionMode] = useState<ScanActionMode>('inspect');
  const [lastMatchedItemId, setLastMatchedItemId] = useState<string | null>(null);
  const [unrecognizedPayload, setUnrecognizedPayload] = useState<string | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanHistoryEntry[]>([]);

  const lastMatchedItem = useMemo(
    () => (lastMatchedItemId ? inventory.find((i) => i.id === lastMatchedItemId) || null : null),
    [inventory, lastMatchedItemId],
  );

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setPaused(false);
    setTorchSupported(false);
    setTorchOn(false);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
    } catch {
      // Ignore enumeration failures
    }
  }, []);

  const startCameraStream = useCallback(
    async (deviceIdOverride?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(copy.noCameraFound);
        return;
      }

      stopCameraStream();
      setStartingCamera(true);
      setCameraError(null);

      try {
        const targetId = deviceIdOverride ?? selectedDeviceId;
        const constraints: MediaStreamConstraints = {
          audio: false,
          video: targetId
            ? { deviceId: { exact: targetId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play();
        }

        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
          const settings = videoTrack.getSettings();
          if (settings.deviceId && !targetId) {
            setSelectedDeviceId(settings.deviceId);
          }
          const caps =
            typeof videoTrack.getCapabilities === 'function'
              ? (videoTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean })
              : null;
          setTorchSupported(Boolean(caps?.torch));
        }

        setCameraActive(true);
        setPaused(false);
        await refreshDevices();
      } catch (err) {
        const errorName = err instanceof Error ? err.name : '';
        if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
          setCameraError(copy.permissionDenied);
        } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
          setCameraError(copy.noCameraFound);
        } else {
          setCameraError(copy.cameraErrorGeneric);
        }
        stopCameraStream();
      } finally {
        setStartingCamera(false);
      }
    },
    [
      copy.cameraErrorGeneric,
      copy.noCameraFound,
      copy.permissionDenied,
      refreshDevices,
      selectedDeviceId,
      stopCameraStream,
    ],
  );

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, []);

  // Initialize native BarcodeDetector once if available
  useEffect(() => {
    if (typeof window !== 'undefined' && window.BarcodeDetector) {
      try {
        detectorRef.current = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch {
        detectorRef.current = null;
      }
    }
  }, []);

  const resolveInventoryItem = useCallback(
    (rawPayload: string): WarehouseItem | null => {
      const trimmed = rawPayload.trim();
      if (!trimmed) return null;

      let candidateId = '';
      let candidateSku = '';

      if (trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed) as { id?: string; sku?: string };
          candidateId = parsed.id?.trim() || '';
          candidateSku = parsed.sku?.trim() || '';
        } catch {
          // Ignore malformed JSON
        }
      } else if (trimmed.includes('scanItem=') || trimmed.includes('sku=')) {
        try {
          const url = new URL(
            trimmed.startsWith('http')
              ? trimmed
              : `https://local.test/?${trimmed.replace(/^\?/, '')}`,
          );
          candidateId = url.searchParams.get('scanItem')?.trim() || '';
          candidateSku = url.searchParams.get('sku')?.trim() || '';
        } catch {
          // Ignore malformed URL
        }
      }

      const lower = trimmed.toLowerCase();
      return (
        inventory.find(
          (item) =>
            (candidateId && item.id === candidateId) ||
            (candidateSku && item.sku.toLowerCase() === candidateSku.toLowerCase()) ||
            item.id.toLowerCase() === lower ||
            item.sku.toLowerCase() === lower ||
            item.batchCode.toLowerCase() === lower,
        ) || null
      );
    },
    [inventory],
  );

  const handleDecodedPayload = useCallback(
    async (rawPayload: string, bypassDebounce = false) => {
      const now = Date.now();
      if (
        !bypassDebounce &&
        lastScanStampRef.current.payload === rawPayload &&
        now - lastScanStampRef.current.at < 2000
      ) {
        return;
      }
      lastScanStampRef.current = { payload: rawPayload, at: now };

      const matched = resolveInventoryItem(rawPayload);
      if (!matched) {
        setUnrecognizedPayload(rawPayload);
        return;
      }

      setUnrecognizedPayload(null);
      setLastMatchedItemId(matched.id);
      onItemScanned(matched.id);

      let actionLabel = copy.actionMatched;
      let projectedStock = matched.stockKg;

      if (actionMode === 'add_10') {
        projectedStock = matched.stockKg + 10;
        actionLabel = copy.actionAdd10;
        await onAdjustStock(matched.id, 10);
      } else if (actionMode === 'sub_5') {
        if (matched.stockKg >= 5) {
          projectedStock = matched.stockKg - 5;
          actionLabel = copy.actionSub5;
          await onAdjustStock(matched.id, -5);
        } else {
          actionLabel = copy.insufficientStock;
        }
      } else if (actionMode === 'add_cart') {
        if (matched.stockKg > 0) {
          onAddToCart(matched);
          actionLabel = copy.actionCart;
        } else {
          actionLabel = copy.insufficientStock;
        }
      }

      const timeStr = new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      setScanHistory((prev) => [
        {
          id: `${matched.id}-${now}`,
          timestamp: timeStr,
          itemId: matched.id,
          itemName: matched.name,
          sku: matched.sku,
          stockAfterKg: projectedStock,
          actionLabel,
        },
        ...prev.slice(0, 14),
      ]);
    },
    [
      actionMode,
      copy.actionAdd10,
      copy.actionCart,
      copy.actionMatched,
      copy.actionSub5,
      copy.insufficientStock,
      onAddToCart,
      onAdjustStock,
      onItemScanned,
      resolveInventoryItem,
    ],
  );

  // Continuous QR frame scanning loop while camera is live and unpaused
  useEffect(() => {
    if (!cameraActive || paused) return;

    const timer = window.setInterval(async () => {
      if (isDecodingRef.current) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) return;

      isDecodingRef.current = true;
      try {
        // Primary path: hardware-accelerated BarcodeDetector when supported
        if (detectorRef.current) {
          try {
            const detections = await detectorRef.current.detect(video);
            const raw = detections.find((d) => d.rawValue)?.rawValue;
            if (raw) {
              await handleDecodedPayload(raw);
              return;
            }
          } catch {
            // Fall through to jsQR canvas path
          }
        }

        // Cross-browser fallback path: canvas + jsQR
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (decoded?.data) {
          await handleDecodedPayload(decoded.data);
        }
      } finally {
        isDecodingRef.current = false;
      }
    }, 180);

    return () => {
      window.clearInterval(timer);
    };
  }, [cameraActive, paused, handleDecodedPayload]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Ignore if device refuses constraint
    }
  };

  const handleSwitchCamera = async (nextDeviceId: string) => {
    setSelectedDeviceId(nextDeviceId);
    if (cameraActive) {
      await startCameraStream(nextDeviceId);
    }
  };

  const handleCycleCamera = async () => {
    if (devices.length < 2) return;
    const currentIndex = devices.findIndex((d) => d.deviceId === selectedDeviceId);
    const nextDevice = devices[(currentIndex + 1) % devices.length];
    if (nextDevice) {
      await handleSwitchCamera(nextDevice.deviceId);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas');
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        if (decoded?.data) {
          void handleDecodedPayload(decoded.data, true);
        } else {
          setUnrecognizedPayload(file.name);
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setUnrecognizedPayload(file.name);
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  const isLow = lastMatchedItem ? lastMatchedItem.stockKg <= lastMatchedItem.minThresholdKg : false;

  return (
    <div className="space-y-6">
      {/* Scanner Header & Auto-Action Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{copy.title}</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={() => {
                stopCameraStream();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>{copy.closeScanner}</span>
            </button>
          )}
        </div>

        {/* Auto-Action Mode Selector */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {copy.modeLabel}
          </span>
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1116]">
            {(
              [
                ['inspect', copy.modeInspect],
                ['add_10', copy.modeAdd10],
                ['sub_5', copy.modeSub5],
                ['add_cart', copy.modeCart],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setActionMode(mode)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  actionMode === mode
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 2-Column Split: Camera Viewport + Live Scanned Product & History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Camera Viewport */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-950 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Scanning Frame Reticle when Camera is Live */}
            {cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-52 h-52 sm:w-60 sm:h-60 relative">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-emerald-400 rounded-tl-md" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-emerald-400 rounded-tr-md" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-emerald-400 rounded-bl-md" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-emerald-400 rounded-br-md" />
                </div>
                <div className="absolute inset-x-0 bottom-0 px-4 py-2.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex items-center justify-between text-xs text-slate-100">
                  <span className="font-medium">
                    {paused ? copy.cameraPaused : copy.cameraActive}
                  </span>
                  <span className="font-mono text-[11px] text-slate-300">QR</span>
                </div>
              </div>
            )}

            {/* Idle / Permission Fallback State */}
            {!cameraActive && (
              <div className="p-6 text-center max-w-sm space-y-3">
                <div className="mx-auto w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-emerald-400">
                  {cameraError ? (
                    <CameraOff className="w-5 h-5 text-amber-400" />
                  ) : (
                    <Camera className="w-5 h-5" />
                  )}
                </div>
                <h3 className="text-sm font-semibold text-slate-100">{copy.awaitingTitle}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {cameraError || copy.awaitingDesc}
                </p>
              </div>
            )}
          </div>

          {/* Camera Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  disabled={startingCamera}
                  onClick={() => void startCameraStream()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{startingCamera ? '...' : copy.startCamera}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    <CameraOff className="w-3.5 h-3.5" />
                    <span>{copy.stopCamera}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{paused ? copy.resumeScan : copy.pauseScan}</span>
                  </button>
                </>
              )}

              {torchSupported && cameraActive && (
                <button
                  type="button"
                  onClick={() => void handleToggleTorch()}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    torchOn
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  <span>{copy.torch}</span>
                </button>
              )}

              {devices.length > 1 && (
                <button
                  type="button"
                  onClick={() => void handleCycleCamera()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  title={copy.cameraSelect}
                >
                  <SwitchCamera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {devices.length > 0 && (
                <select
                  aria-label={copy.cameraSelect}
                  value={selectedDeviceId}
                  onChange={(e) => void handleSwitchCamera(e.target.value)}
                  className="px-2.5 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 max-w-[180px] truncate"
                >
                  {devices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId}>
                      {dev.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <ImageUp className="w-3.5 h-3.5" />
                <span>{copy.uploadImage}</span>
              </button>
            </div>
          </div>

          {unrecognizedPayload && (
            <div className="flex items-start justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/80 text-xs text-amber-600 dark:text-amber-400">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-medium">{copy.unrecognizedQr}</p>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {unrecognizedPayload}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUnrecognizedPayload(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Scanned Product Live Detail + Session Scan Log */}
        <div className="xl:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.lastScanned}
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                {cameraActive
                  ? paused
                    ? copy.cameraPaused
                    : 'LIVE'
                  : copy.cameraOff}
              </span>
            </div>

            {!lastMatchedItem ? (
              <div className="py-8 text-center space-y-2 border-t border-slate-200 dark:border-slate-800/80">
                <PackageCheck className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {copy.noScanYet}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  {copy.noScanYetDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800/80">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      lastMatchedItem.imageUrl ||
                      '/src/assets/images/product_oyster_mushroom_1796115333302.jpg'
                    }
                    alt={lastMatchedItem.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-800"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {lastMatchedItem.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {lastMatchedItem.sku} · {copy.batch} {lastMatchedItem.batchCode}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {copy.warehouse}: {lastMatchedItem.warehouseName}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 py-3 border-y border-slate-200 dark:border-slate-800/80">
                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {copy.liveStock}
                    </span>
                    <span
                      className={`mt-0.5 inline-flex items-center gap-1.5 text-base font-bold font-mono tabular-nums ${
                        isLow
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isLow ? (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )}
                      {lastMatchedItem.stockKg} kg
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      {isLow ? copy.lowStock : copy.inStock} (Min {lastMatchedItem.minThresholdKg}{' '}
                      kg)
                    </span>
                  </div>

                  <div>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {copy.pricePerKg}
                    </span>
                    <span className="mt-0.5 block text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      Rp {lastMatchedItem.unitPriceIdr.toLocaleString('id-ID')}
                    </span>
                    <span className="block text-[10px] font-mono text-slate-400">
                      {lastMatchedItem.updatedAt}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onAdjustStock(lastMatchedItem.id, -5)}
                    disabled={lastMatchedItem.stockKg < 5}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    -5kg
                  </button>
                  <button
                    type="button"
                    onClick={() => void onAdjustStock(lastMatchedItem.id, 10)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    +10kg
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToCart(lastMatchedItem)}
                    disabled={lastMatchedItem.stockKg <= 0}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>+ Kasir</span>
                  </button>
                  {onClose && (
                    <button
                      type="button"
                      onClick={() => {
                        stopCameraStream();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{copy.viewInInventory}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Session Scan History Log */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.historyTitle}
              </h3>
              {scanHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScanHistory([])}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{copy.clearHistory}</span>
                </button>
              )}
            </div>

            {scanHistory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 border-t border-slate-200 dark:border-slate-800/80">
                {copy.historyEmpty}
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800/70 border-t border-slate-200 dark:border-slate-800/80 max-h-64 overflow-y-auto">
                {scanHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {entry.itemName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {entry.timestamp} · {entry.sku} · {entry.actionLabel}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                      {entry.stockAfterKg} kg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
