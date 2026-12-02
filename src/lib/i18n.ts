import { Language } from '../types/platform';

export const TRANSLATIONS: Record<
  Language,
  {
    brand: string;
    subtitle: string;
    nav: {
      overview: string;
      iot: string;
      pos_inventory: string;
      blockchain: string;
      finance: string;
      security_api: string;
    };
    status: {
      online: string;
      offline: string;
      synced: string;
      queued: string;
      cloudVerified: string;
    };
    actions: {
      syncNow: string;
      exportPdf: string;
      exportExcel: string;
      exportCsv: string;
      exportSheets: string;
      signInGoogle: string;
      signOut: string;
      installApp: string;
      enablePush: string;
      sendWeeklyEmail: string;
      verify2FA: string;
      searchPlaceholder: string;
    };
    overview: {
      title: string;
      lead: string;
      kpiYield: string;
      kpiRevenueToday: string;
      kpiMonthlySales: string;
      kpiLowStock: string;
      iotChartTitle: string;
      revenueChartTitle: string;
      monthlyChartTitle: string;
      recentOrders: string;
    };
    iot: {
      title: string;
      lead: string;
      misting: string;
      exhaust: string;
      uvSterilizer: string;
      autoMode: string;
      readiness: string;
      projectedYield: string;
      waterSaved: string;
      energyIntensity: string;
    };
    pos: {
      title: string;
      lead: string;
      allWarehouses: string;
      allCategories: string;
      lowStockOnly: string;
      cartTitle: string;
      checkoutBtn: string;
      paymentMethod: string;
      selectCustomer: string;
      emptyCart: string;
    };
    blockchain: {
      title: string;
      lead: string;
      verifyChain: string;
      buyerTrackerTitle: string;
      trackPlaceholder: string;
      mintEvent: string;
    };
    finance: {
      title: string;
      lead: string;
      coopBalance: string;
      settledToday: string;
      settleBankBtn: string;
      weeklyReportTitle: string;
    };
    security: {
      title: string;
      lead: string;
      vaultTitle: string;
      addCustomer: string;
      revealPii: string;
      twoFactorTitle: string;
      apiTitle: string;
      rbacRole: string;
    };
  }
> = {
  id: {
    brand: 'Islamicity 4B Kaffah',
    subtitle: 'Infrastruktur Komunitas Petani Jamur IoT',
    nav: {
      overview: 'Ringkasan Utama',
      iot: 'IoT & Panen Presisi',
      pos_inventory: 'Kasir & Multi-Gudang',
      blockchain: 'Rantai Pasok & Kiriman',
      finance: 'Koperasi & Perbankan',
      security_api: 'Brankas, 2FA & API',
    },
    status: {
      online: 'Terhubung Cloud',
      offline: 'Mode Offline',
      synced: 'Tersinkronisasi',
      queued: 'Antrean Offline',
      cloudVerified: 'Terverifikasi Cloud',
    },
    actions: {
      syncNow: 'Sinkronkan',
      exportPdf: 'Ekspor PDF',
      exportExcel: 'Ekspor Excel',
      exportCsv: 'Ekspor CSV',
      exportSheets: 'Google Sheets',
      signInGoogle: 'Masuk Google',
      signOut: 'Keluar',
      installApp: 'Pasang Aplikasi',
      enablePush: 'Aktifkan Notifikasi',
      sendWeeklyEmail: 'Kirim Ringkasan Mingguan',
      verify2FA: 'Verifikasi 2FA',
      searchPlaceholder: 'Cari batch, SKU, pesanan, atau kumbung...',
    },
    overview: {
      title: 'Pusat Kendali Komunitas Jamur 4B Kaffah',
      lead: 'Pemantauan mikroklimat kumbung real-time, transparansi logistik blockchain, dan penyelesaian keuangan koperasi petani.',
      kpiYield: 'Estimasi Panen Aktif',
      kpiRevenueToday: 'Pendapatan Harian Otomatis',
      kpiMonthlySales: 'Performa Penjualan Bulanan',
      kpiLowStock: 'Peringatan Stok Menipis',
      iotChartTitle: 'Telemetri Mikroklimat & Prediksi Hasil Panen',
      revenueChartTitle: 'Analitik Pendapatan Harian (7 Hari)',
      monthlyChartTitle: 'Ringkasan Penjualan & Bagi Hasil Bulanan',
      recentOrders: 'Pesanan Terbaru & Status WhatsApp',
    },
    iot: {
      title: 'Otomatisasi Kumbung IoT & Analisis Panen Presisi',
      lead: 'Kontrol aktuator misting, sirkulasi CO2, sterilisasi UV-C, dan metrik efisiensi keberlanjutan secara langsung.',
      misting: 'Pengkabutan',
      exhaust: 'Kipas Sirkulasi',
      uvSterilizer: 'Sterilisasi UV-C',
      autoMode: 'Mode Otomatis',
      readiness: 'Kesiapan Panen',
      projectedYield: 'Proyeksi Hasil',
      waterSaved: 'Hemat Air',
      energyIntensity: 'Intensitas Energi',
    },
    pos: {
      title: 'Inventaris Multi-Gudang & Kasir Terintegrasi',
      lead: 'Pemotongan stok otomatis per gudang saat transaksi kasir selesai dengan pengingat batas minimum instan.',
      allWarehouses: 'Semua Gudang',
      allCategories: 'Semua Kategori',
      lowStockOnly: 'Hanya Stok Menipis',
      cartTitle: 'Terminal Kasir Koperasi',
      checkoutBtn: 'Proses Pembayaran Instan',
      paymentMethod: 'Metode Pembayaran Digital',
      selectCustomer: 'Pelanggan Terenkripsi',
      emptyCart: 'Pilih produk jamur dari daftar gudang untuk memulai transaksi kasir.',
    },
    blockchain: {
      title: 'Logistik Blockchain & Pelacakan Pembeli Akhir',
      lead: 'Jejak audit kriptografi SHA-256 dari lahan budidaya hingga pengiriman rantai dingin ke pembeli akhir.',
      verifyChain: 'Verifikasi Integritas Rantai',
      buyerTrackerTitle: 'Dasbor Pelacakan Kiriman Pembeli Akhir',
      trackPlaceholder: 'Masukkan nomor pesanan atau kode batch (mis. ORD-2026-0891)...',
      mintEvent: 'Catat Blok Logistik',
    },
    finance: {
      title: 'Pembayaran Digital Koperasi & API Perbankan Instan',
      lead: 'Distribusi bagi hasil petani otomatis, penyelesaian API bank syariah/nasional, dan laporan mingguan admin.',
      coopBalance: 'Dana Koperasi Tersedia',
      settledToday: 'Penyelesaian Bank Hari Ini',
      settleBankBtn: 'Proses Pembayaran Anggota',
      weeklyReportTitle: 'Pengiriman Ringkasan Mingguan Email Admin',
    },
    security: {
      title: 'Database Pelanggan Terenkripsi, RBAC, 2FA & API',
      lead: 'Enkripsi PII AES-256-GCM sisi server, autentikasi dua faktor TOTP, sinkronisasi lintas perangkat, dan webhook pihak ketiga.',
      vaultTitle: 'Brankas Pelanggan Terenkripsi AES-256-GCM',
      addCustomer: 'Tambah Pelanggan Terenkripsi',
      revealPii: 'Dekripsi Resmi',
      twoFactorTitle: 'Autentikasi Dua Faktor (TOTP 2FA)',
      apiTitle: 'Integrasi API & Webhook Pihak Ketiga',
      rbacRole: 'Peran Akses',
    },
  },
  en: {
    brand: 'Islamicity 4B Kaffah',
    subtitle: 'IoT Mushroom Cooperative Superapp',
    nav: {
      overview: 'Executive Overview',
      iot: 'IoT & Precision Harvest',
      pos_inventory: 'POS & Multi-Warehouse',
      blockchain: 'Blockchain & Shipments',
      finance: 'Cooperative Banking',
      security_api: 'Vault, 2FA & API',
    },
    status: {
      online: 'Cloud Connected',
      offline: 'Offline Mode',
      synced: 'Synced',
      queued: 'Offline Queue',
      cloudVerified: 'Cloud Verified',
    },
    actions: {
      syncNow: 'Sync Now',
      exportPdf: 'Export PDF',
      exportExcel: 'Export Excel',
      exportCsv: 'Export CSV',
      exportSheets: 'Google Sheets',
      signInGoogle: 'Sign in Google',
      signOut: 'Sign Out',
      installApp: 'Install App',
      enablePush: 'Enable Push Alerts',
      sendWeeklyEmail: 'Send Weekly Summary',
      verify2FA: 'Verify 2FA',
      searchPlaceholder: 'Search batch, SKU, order, or chamber...',
    },
    overview: {
      title: '4B Kaffah Mushroom Community Command Center',
      lead: 'Real-time chamber microclimate automation, immutable blockchain traceability, and cooperative financial settlement.',
      kpiYield: 'Active Harvest Projection',
      kpiRevenueToday: 'Automated Daily Revenue',
      kpiMonthlySales: 'Monthly Sales Performance',
      kpiLowStock: 'Low-Stock Alerts',
      iotChartTitle: 'Microclimate Telemetry & Precision Yield Forecast',
      revenueChartTitle: 'Daily Revenue Analytics (7 Days)',
      monthlyChartTitle: 'Monthly Sales & Cooperative Share',
      recentOrders: 'Recent Orders & WhatsApp Dispatch',
    },
    iot: {
      title: 'IoT Chamber Automation & Precision Harvest Analytics',
      lead: 'Live misting, CO2 exhaust, UV-C sterilization relays, and sustainable resource efficiency tracking.',
      misting: 'Misting',
      exhaust: 'Exhaust Fan',
      uvSterilizer: 'UV-C Sterilizer',
      autoMode: 'Auto Climate',
      readiness: 'Harvest Readiness',
      projectedYield: 'Projected Yield',
      waterSaved: 'Water Saved',
      energyIntensity: 'Energy Intensity',
    },
    pos: {
      title: 'Multi-Warehouse Inventory & Integrated POS',
      lead: 'Automated cross-warehouse stock deduction on cashier checkout with instant minimum-threshold alerts.',
      allWarehouses: 'All Warehouses',
      allCategories: 'All Categories',
      lowStockOnly: 'Low Stock Only',
      cartTitle: 'Cooperative POS Terminal',
      checkoutBtn: 'Settle Instant Payment',
      paymentMethod: 'Digital Payment Method',
      selectCustomer: 'Encrypted Customer',
      emptyCart: 'Select mushroom inventory items from the warehouse grid to start checkout.',
    },
    blockchain: {
      title: 'Blockchain Supply Chain & End-Buyer Tracking',
      lead: 'SHA-256 cryptographic chain from cultivation chambers through cold-chain logistics to final buyers.',
      verifyChain: 'Verify Chain Integrity',
      buyerTrackerTitle: 'End-Buyer Shipment Tracking Dashboard',
      trackPlaceholder: 'Enter order number or batch code (e.g. ORD-2026-0891)...',
      mintEvent: 'Record Supply Block',
    },
    finance: {
      title: 'Cooperative Digital Payments & Instant Banking API',
      lead: 'Automated farmer profit-sharing payouts, instant banking settlements, and weekly admin email digests.',
      coopBalance: 'Cooperative Pool Balance',
      settledToday: 'Bank Settlements Today',
      settleBankBtn: 'Disburse Member Payout',
      weeklyReportTitle: 'Weekly Admin Summary Email Dispatch',
    },
    security: {
      title: 'Encrypted Customer Vault, RBAC, 2FA & Third-Party API',
      lead: 'Server-side AES-256-GCM PII encryption, TOTP two-factor authentication, cross-device sync, and outbound webhooks.',
      vaultTitle: 'AES-256-GCM Encrypted Customer Database',
      addCustomer: 'Add Encrypted Customer',
      revealPii: 'Authorized Decrypt',
      twoFactorTitle: 'Two-Factor Authentication (TOTP 2FA)',
      apiTitle: 'Third-Party API & Webhook Integrations',
      rbacRole: 'Access Role',
    },
  },
  ar: {
    brand: 'إسلاميسيتي 4B كافة',
    subtitle: 'منصة إنترنت الأشياء لمزارعي الفطر',
    nav: {
      overview: 'نظرة عامة',
      iot: 'المراقبة والحصاد الدقيق',
      pos_inventory: 'نقاط البيع والمستودعات',
      blockchain: 'سلسلة الكتل والشحنات',
      finance: 'مدفوعات التعاونية والبنك',
      security_api: 'الخزنة المشفرة و API',
    },
    status: {
      online: 'متصل بالسحابة',
      offline: 'وضع غير متصل',
      synced: 'متزامن',
      queued: 'قائمة انتظار محلية',
      cloudVerified: 'موثق سحابياً',
    },
    actions: {
      syncNow: 'مزامنة الآن',
      exportPdf: 'تصدير PDF',
      exportExcel: 'تصدير Excel',
      exportCsv: 'تصدير CSV',
      exportSheets: 'جداول جوجل',
      signInGoogle: 'تسجيل دخول جوجل',
      signOut: 'تسجيل خروج',
      installApp: 'تثبيت التطبيق',
      enablePush: 'تفعيل الإشعارات',
      sendWeeklyEmail: 'إرسال الملخص الأسبوعي',
      verify2FA: 'تحقق ثنائي',
      searchPlaceholder: 'ابحث عن الدفعة أو المنتج أو الطلب...',
    },
    overview: {
      title: 'مركز قيادة مجتمع مزارعي الفطر 4B كافة',
      lead: 'مراقبة مناخ الغرف الزراعية لحظياً، وتتبع البلوكتشين، والتسويات المالية للتعاونية.',
      kpiYield: 'تقدير الحصاد النشط',
      kpiRevenueToday: 'الإيراد اليومي التلقائي',
      kpiMonthlySales: 'أداء المبيعات الشهري',
      kpiLowStock: 'تنبيهات انخفاض المخزون',
      iotChartTitle: 'القياس عن بُعد وتوقعات الحصاد',
      revenueChartTitle: 'تحليلات الإيرادات اليومية',
      monthlyChartTitle: 'ملخص المبيعات الشهرية',
      recentOrders: 'أحدث الطلبات وإشعارات واتساب',
    },
    iot: {
      title: 'أتمتة غرف الفطر وتحليلات الحصاد المستدام',
      lead: 'التحكم الفوري في الضباب والتهوية والتعقيم بالأشعة فوق البنفسجية وكفاءة الموارد.',
      misting: 'الضباب',
      exhaust: 'مروحة التهوية',
      uvSterilizer: 'التعقيم UV-C',
      autoMode: 'الوضع التلقائي',
      readiness: 'جاهزية الحصاد',
      projectedYield: 'الإنتاج المتوقع',
      waterSaved: 'توفير المياه',
      energyIntensity: 'كثافة الطاقة',
    },
    pos: {
      title: 'إدارة المستودعات المتعددة ونقاط البيع',
      lead: 'خصم المخزون تلقائياً عبر المستودعات عند الدفع مع تنبيهات فورية للحد الأدنى.',
      allWarehouses: 'كل المستودعات',
      allCategories: 'كل الفئات',
      lowStockOnly: 'المخزون المنخفض فقط',
      cartTitle: 'نقطة بيع التعاونية',
      checkoutBtn: 'إتمام الدفع الفوري',
      paymentMethod: 'وسيلة الدفع الرقمي',
      selectCustomer: 'عميل مشفر',
      emptyCart: 'اختر منتجات الفطر من قائمة المستودع لبدء عملية البيع.',
    },
    blockchain: {
      title: 'تتبع البلوكتشين ولوحة شحنات المشتري',
      lead: 'سجل تشفير SHA-256 من المزرعة عبر سلسلة التبريد حتى التسليم النهائي.',
      verifyChain: 'التحقق من سلامة السلسلة',
      buyerTrackerTitle: 'لوحة تتبع الشحنات للمشتري النهائي',
      trackPlaceholder: 'أدخل رقم الطلب أو رمز الدفعة...',
      mintEvent: 'تسجيل كتلة لوجستية',
    },
    finance: {
      title: 'المدفوعات الرقمية للتعاونية وواجهة البنك الفورية',
      lead: 'توزيع أرباح المزارعين تلقائياً، والتسويات البنكية، والتقارير الأسبوعية للإدارة.',
      coopBalance: 'رصيد التعاونية المتاح',
      settledToday: 'التسويات البنكية اليوم',
      settleBankBtn: 'صرف مستحقات الأعضاء',
      weeklyReportTitle: 'إرسال التقرير الأسبوعي لبريد المدير',
    },
    security: {
      title: 'قاعدة العملاء المشفرة والتحقق الثنائي و API',
      lead: 'تشفير AES-256-GCM لبيانات العملاء، ومصادقة TOTP الثنائية، وربط الأنظمة الخارجية.',
      vaultTitle: 'خزنة العملاء المشفرة AES-256-GCM',
      addCustomer: 'إضافة عميل مشفر',
      revealPii: 'فك التشفير المصرح',
      twoFactorTitle: 'المصادقة الثنائية TOTP',
      apiTitle: 'تكامل API و Webhooks للجهات الخارجية',
      rbacRole: 'دور الوصول',
    },
  },
};
