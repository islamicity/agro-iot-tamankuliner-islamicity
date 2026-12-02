import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import {
  Bell,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { BlockchainTrackingView } from './components/views/BlockchainTrackingView';
import { CooperativeFinanceView } from './components/views/CooperativeFinanceView';
import { DEFAULT_IOT_THRESHOLDS, IotKumbungView } from './components/views/IotKumbungView';
import { OverviewView } from './components/views/OverviewView';
import { PosInventoryView } from './components/views/PosInventoryView';
import { VaultApiSecurityView } from './components/views/VaultApiSecurityView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import { TRANSLATIONS } from './lib/i18n';
import {
  enqueueOfflineMutation,
  flushOfflineQueue,
  getOfflineQueue,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from './lib/offlineSync';
import {
  AlertNotification,
  ApiIntegration,
  BlockchainEvent,
  CoopLedgerEntry,
  DailyRevenuePoint,
  DecryptedCustomerPII,
  EncryptedCustomerRecord,
  HistoricalCycleRecord,
  IotThresholdConfig,
  KumbungNode,
  Language,
  MonthlySalesPoint,
  NavSection,
  PosOrder,
  TelemetryPoint,
  UserRole,
  WarehouseItem,
} from './types/platform';

interface BootstrapResponse {
  kumbungs: KumbungNode[];
  harvestHistory?: HistoricalCycleRecord[];
  inventory: WarehouseItem[];
  orders: PosOrder[];
  blockchainEvents: BlockchainEvent[];
  coopLedger: CoopLedgerEntry[];
  customers: EncryptedCustomerRecord[];
  notifications: AlertNotification[];
  integrations: ApiIntegration[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  cloudVerification: {
    digest: string;
    verifiedAt: string;
    algorithm: string;
  };
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [darkMode, setDarkMode] = useState(true);
  const [lang, setLang] = useState<Language>('id');
  const [scannedQuery, setScannedQuery] = useState<{ id?: string; sku?: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('scanItem')?.trim() || undefined;
    const sku = params.get('sku')?.trim() || undefined;
    return id || sku ? { id, sku } : null;
  });
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    if (typeof window === 'undefined') return 'overview';
    const params = new URLSearchParams(window.location.search);
    return params.get('scanItem') || params.get('sku') ? 'pos_inventory' : 'overview';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  // Auth & RBAC & 2FA state (2FA token stored in React memory only)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>('admin');
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);

  // Operational platform state with offline snapshot fallback
  const [kumbungs, setKumbungs] = useState<KumbungNode[]>(() =>
    loadOfflineSnapshot('kumbungs', []),
  );
  const [harvestHistory, setHarvestHistory] = useState<HistoricalCycleRecord[]>(() =>
    loadOfflineSnapshot('harvestHistory', []),
  );
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetryPoint[]>(() =>
    loadOfflineSnapshot('telemetryHistory', [
      { time: '20:40', temperature: 24.2, humidity: 85.4, co2Ppm: 670, yieldKg: 142 },
      { time: '20:45', temperature: 24.5, humidity: 86.1, co2Ppm: 690, yieldKg: 145 },
      { time: '20:50', temperature: 24.3, humidity: 85.9, co2Ppm: 685, yieldKg: 147 },
      { time: '20:55', temperature: 24.4, humidity: 86.2, co2Ppm: 680, yieldKg: 148.5 },
    ]),
  );
  const [inventory, setInventory] = useState<WarehouseItem[]>(() =>
    loadOfflineSnapshot('inventory', []),
  );
  const [orders, setOrders] = useState<PosOrder[]>(() => loadOfflineSnapshot('orders', []));
  const [blockchainEvents, setBlockchainEvents] = useState<BlockchainEvent[]>(() =>
    loadOfflineSnapshot('blockchainEvents', []),
  );
  const [coopLedger, setCoopLedger] = useState<CoopLedgerEntry[]>(() =>
    loadOfflineSnapshot('coopLedger', []),
  );
  const [customers, setCustomers] = useState<EncryptedCustomerRecord[]>(() =>
    loadOfflineSnapshot('customers', []),
  );
  const [notifications, setNotifications] = useState<AlertNotification[]>(() =>
    loadOfflineSnapshot('notifications', []),
  );
  const [integrations, setIntegrations] = useState<ApiIntegration[]>(() =>
    loadOfflineSnapshot('integrations', []),
  );
  const [dailyRevenue, setDailyRevenue] = useState<DailyRevenuePoint[]>(() =>
    loadOfflineSnapshot('dailyRevenue', []),
  );
  const [monthlySales, setMonthlySales] = useState<MonthlySalesPoint[]>(() =>
    loadOfflineSnapshot('monthlySales', []),
  );
  const [cloudDigest, setCloudDigest] = useState('verifying...');
  const [offlineQueueCount, setOfflineQueueCount] = useState(() => getOfflineQueue().length);
  const [loading, setLoading] = useState(true);
  const [iotThresholds, setIotThresholds] = useState<IotThresholdConfig>(() =>
    loadOfflineSnapshot('iotThresholds', DEFAULT_IOT_THRESHOLDS),
  );
  const iotThresholdsRef = useRef<IotThresholdConfig>(iotThresholds);
  const thresholdCooldownRef = useRef<Record<string, number>>({});

  useEffect(() => {
    iotThresholdsRef.current = iotThresholds;
  }, [iotThresholds]);

  const t = TRANSLATIONS[lang];

  const resolvedScannedItemId = useMemo(() => {
    if (!scannedQuery) return null;
    if (scannedQuery.id) {
      const matchById = inventory.find((item) => item.id === scannedQuery.id);
      if (matchById) return matchById.id;
    }
    if (scannedQuery.sku) {
      const targetSku = scannedQuery.sku.toLowerCase();
      const matchBySku = inventory.find((item) => item.sku.toLowerCase() === targetSku);
      if (matchBySku) return matchBySku.id;
    }
    return scannedQuery.id || null;
  }, [inventory, scannedQuery]);

  const handleClearScannedItem = useCallback(() => {
    setScannedQuery(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('scanItem');
      url.searchParams.delete('sku');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  // Dark mode DOM class synchronization
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Firestore startup testConnection + Auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data() as { role?: UserRole; preferredLang?: Language };
            if (data.role) setRole(data.role);
            if (data.preferredLang) setLang(data.preferredLang);
          } else {
            const isOwnerAdmin = user.email === 'tamankuliner.islamicity@gmail.com';
            const assignedRole: UserRole = isOwnerAdmin ? 'admin' : 'farmer';
            const now = new Date().toISOString();
            await setDoc(userRef, {
              uid: user.uid,
              email: user.email || 'operator@kaffah.id',
              displayName: user.displayName || 'Anggota Koperasi 4B',
              role: assignedRole,
              cooperativeMemberId: `COOP-4B-${user.uid.slice(0, 6).toUpperCase()}`,
              twoFactorEnabled: false,
              preferredLang: lang,
              createdAt: now,
              updatedAt: now,
            });
            setRole(assignedRole);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      }
    });
    return () => unsub();
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load platform state');
      const data = (await res.json()) as BootstrapResponse;
      setKumbungs(data.kumbungs);
      if (Array.isArray(data.harvestHistory)) {
        setHarvestHistory(data.harvestHistory);
        saveOfflineSnapshot('harvestHistory', data.harvestHistory);
      }
      setInventory(data.inventory);
      setOrders(data.orders);
      setBlockchainEvents(data.blockchainEvents);
      setCoopLedger(data.coopLedger);
      setCustomers(data.customers);
      setNotifications(data.notifications);
      setIntegrations(data.integrations);
      setDailyRevenue(data.dailyRevenue);
      setMonthlySales(data.monthlySales);
      setCloudDigest(data.cloudVerification.digest);

      saveOfflineSnapshot('kumbungs', data.kumbungs);
      saveOfflineSnapshot('inventory', data.inventory);
      saveOfflineSnapshot('orders', data.orders);
      saveOfflineSnapshot('blockchainEvents', data.blockchainEvents);
      saveOfflineSnapshot('coopLedger', data.coopLedger);
      saveOfflineSnapshot('customers', data.customers);
      saveOfflineSnapshot('notifications', data.notifications);
      saveOfflineSnapshot('integrations', data.integrations);
      saveOfflineSnapshot('dailyRevenue', data.dailyRevenue);
      saveOfflineSnapshot('monthlySales', data.monthlySales);
    } catch {
      // Retain offline cached state cleanly
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Real-Time IoT SSE stream
  useEffect(() => {
    if (!isOnline) return;
    const evtSource = new EventSource('/api/iot/stream');
    evtSource.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as { kumbungs: KumbungNode[]; timestamp: string };
        setKumbungs(parsed.kumbungs);
        saveOfflineSnapshot('kumbungs', parsed.kumbungs);

        if (parsed.kumbungs.length > 0) {
          const avgTemp =
            parsed.kumbungs.reduce((s, k) => s + k.temperature, 0) / parsed.kumbungs.length;
          const avgHum =
            parsed.kumbungs.reduce((s, k) => s + k.humidity, 0) / parsed.kumbungs.length;
          const avgCo2 = Math.round(
            parsed.kumbungs.reduce((s, k) => s + k.co2Ppm, 0) / parsed.kumbungs.length,
          );
          const totalYield = parsed.kumbungs.reduce((s, k) => s + k.estimatedYieldKg, 0);
          const timeLabel = new Date(parsed.timestamp).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setTelemetryHistory((prev) => {
            const next = [
              ...prev.slice(-11),
              {
                time: timeLabel,
                temperature: Number(avgTemp.toFixed(1)),
                humidity: Number(avgHum.toFixed(1)),
                co2Ppm: avgCo2,
                yieldKg: Number((totalYield / 3.5).toFixed(1)),
              },
            ];
            saveOfflineSnapshot('telemetryHistory', next);
            return next;
          });
          evaluateThresholdsAndNotify(parsed.kumbungs, iotThresholdsRef.current, false);
        }
      } catch {
        // Ignore malformed frame
      }
    };
    return () => evtSource.close();
  }, [isOnline]);

  // Automatic Offline Queue Sync when returning online
  const handleSyncNow = useCallback(async () => {
    const result = await flushOfflineQueue();
    setOfflineQueueCount(result.remaining.length);
    if (result.syncedCount > 0) {
      await loadBootstrap();
    }
  }, [loadBootstrap]);

  useEffect(() => {
    if (isOnline && offlineQueueCount > 0) {
      void handleSyncNow();
    }
  }, [isOnline, offlineQueueCount, handleSyncNow]);

  const triggerPushNotification = useCallback((title: string, body: string) => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '/pwa-192x192.png' });
    }
  }, []);

  const addAlertNotification = useCallback(
    async (payload: {
      title: string;
      message: string;
      severity: 'info' | 'warning' | 'critical';
      channel?: AlertNotification['channel'];
    }) => {
      const localRecord: AlertNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        channel: payload.channel ?? 'system',
        severity: payload.severity,
        title: payload.title,
        message: payload.message,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => {
        const next = [localRecord, ...prev].slice(0, 60);
        saveOfflineSnapshot('notifications', next);
        return next;
      });
      triggerPushNotification(localRecord.title, localRecord.message);

      if (isOnline) {
        try {
          const res = await fetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const { notification } = (await res.json()) as { notification: AlertNotification };
            setNotifications((prev) => {
              const next = prev.map((n) => (n.id === localRecord.id ? notification : n));
              saveOfflineSnapshot('notifications', next);
              return next;
            });
          }
        } catch {
          // Retain local notification when network is unavailable
        }
      }
    },
    [isOnline, triggerPushNotification],
  );

  const evaluateThresholdsAndNotify = useCallback(
    (nodes: KumbungNode[], rules: IotThresholdConfig, forceImmediate = false) => {
      if (!rules.enabled || nodes.length === 0) return;
      const now = Date.now();
      const cooldownMs = 60_000;

      for (const node of nodes) {
        const reasons: string[] = [];
        let severity: 'warning' | 'critical' = 'warning';

        if (node.temperature < rules.tempMinC) {
          reasons.push(`Suhu ${node.temperature.toFixed(1)}°C (< ${rules.tempMinC}°C)`);
        } else if (node.temperature > rules.tempMaxC) {
          reasons.push(`Suhu ${node.temperature.toFixed(1)}°C (> ${rules.tempMaxC}°C)`);
          if (node.temperature - rules.tempMaxC >= 2) severity = 'critical';
        }

        if (node.humidity < rules.humidityMinPct) {
          reasons.push(`Kelembapan ${node.humidity.toFixed(1)}% (< ${rules.humidityMinPct}%)`);
        } else if (node.humidity > rules.humidityMaxPct) {
          reasons.push(`Kelembapan ${node.humidity.toFixed(1)}% (> ${rules.humidityMaxPct}%)`);
        }

        if (node.co2Ppm > rules.co2MaxPpm) {
          reasons.push(`CO2 ${node.co2Ppm} ppm (> ${rules.co2MaxPpm} ppm)`);
          if (node.co2Ppm - rules.co2MaxPpm >= 150) severity = 'critical';
        }

        if (reasons.length === 0) continue;
        if (reasons.length >= 2) severity = 'critical';

        const key = `${node.id}:${reasons.map((r) => r.split(' ')[0]).join(',')}`;
        const lastSent = thresholdCooldownRef.current[key] || 0;
        if (!forceImmediate && now - lastSent < cooldownMs) continue;

        thresholdCooldownRef.current[key] = now;
        void addAlertNotification({
          title: `Peringatan Sensor IoT: ${node.name}`,
          message: `${reasons.join(' · ')} (${node.location})`,
          severity,
          channel: 'system',
        });
      }
    },
    [addAlertNotification],
  );

  const handleUpdateIotThresholds = useCallback(
    (next: IotThresholdConfig) => {
      setIotThresholds(next);
      iotThresholdsRef.current = next;
      saveOfflineSnapshot('iotThresholds', next);
      thresholdCooldownRef.current = {};
      evaluateThresholdsAndNotify(kumbungs, next, true);
    },
    [evaluateThresholdsAndNotify, kumbungs],
  );

  const activeIotWarnings = useMemo(() => {
    if (!iotThresholds.enabled) return [];
    const warnings: string[] = [];
    for (const node of kumbungs) {
      const issues: string[] = [];
      if (node.temperature < iotThresholds.tempMinC) {
        issues.push(`Suhu ${node.temperature.toFixed(1)}°C < ${iotThresholds.tempMinC}°C`);
      } else if (node.temperature > iotThresholds.tempMaxC) {
        issues.push(`Suhu ${node.temperature.toFixed(1)}°C > ${iotThresholds.tempMaxC}°C`);
      }
      if (node.humidity < iotThresholds.humidityMinPct) {
        issues.push(`RH ${node.humidity.toFixed(1)}% < ${iotThresholds.humidityMinPct}%`);
      } else if (node.humidity > iotThresholds.humidityMaxPct) {
        issues.push(`RH ${node.humidity.toFixed(1)}% > ${iotThresholds.humidityMaxPct}%`);
      }
      if (node.co2Ppm > iotThresholds.co2MaxPpm) {
        issues.push(`CO₂ ${node.co2Ppm} > ${iotThresholds.co2MaxPpm} ppm`);
      }
      if (issues.length > 0) {
        warnings.push(`${node.name}: ${issues.join(' · ')}`);
      }
    }
    return warnings;
  }, [iotThresholds, kumbungs]);

  const handleRequestPush = async () => {
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      await Notification.requestPermission();
    }
  };

  const handleActuateKumbung = async (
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
  ) => {
    setKumbungs((prev) => prev.map((k) => (k.id === kumbungId ? { ...k, ...patch } : k)));
    if (!isOnline) {
      const q = enqueueOfflineMutation({
        type: 'iot_actuate',
        endpoint: `/api/iot/kumbungs/${kumbungId}/actuate`,
        method: 'POST',
        payload: patch as Record<string, unknown>,
      });
      setOfflineQueueCount(q.length);
      return;
    }
    const res = await fetch(`/api/iot/kumbungs/${kumbungId}/actuate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const { node } = (await res.json()) as { node: KumbungNode };
      setKumbungs((prev) => prev.map((k) => (k.id === node.id ? node : k)));
    }
  };

  const handleAdjustStock = async (itemId: string, deltaKg: number) => {
    if (!isOnline) {
      const q = enqueueOfflineMutation({
        type: 'stock_adjust',
        endpoint: '/api/inventory/adjust',
        method: 'POST',
        payload: { itemId, deltaKg },
      });
      setOfflineQueueCount(q.length);
      setInventory((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, stockKg: Math.max(0, i.stockKg + deltaKg) } : i)),
      );
      return;
    }
    const res = await fetch('/api/inventory/adjust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, deltaKg }),
    });
    if (res.ok) {
      const { item, alert } = (await res.json()) as {
        item: WarehouseItem;
        alert: AlertNotification | null;
      };
      setInventory((prev) => prev.map((i) => (i.id === item.id ? item : i)));
      if (alert) {
        setNotifications((prev) => [alert, ...prev]);
        triggerPushNotification(alert.title, alert.message);
      }
    }
  };

  const handleCheckout = async (payload: {
    warehouseId: string;
    customerId: string;
    paymentMethod: 'qris' | 'bank_api' | 'coop_wallet';
    lines: Array<{ itemId: string; qtyKg: number }>;
  }) => {
    if (!isOnline) {
      const q = enqueueOfflineMutation({
        type: 'pos_checkout',
        endpoint: '/api/pos/checkout',
        method: 'POST',
        payload,
      });
      setOfflineQueueCount(q.length);
      return true;
    }
    const res = await fetch('/api/pos/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      order: PosOrder;
      block: BlockchainEvent;
      ledgerEntry: CoopLedgerEntry;
      notifications: AlertNotification[];
      inventory: WarehouseItem[];
    };
    setOrders((prev) => [data.order, ...prev]);
    setBlockchainEvents((prev) => [...prev, data.block]);
    setCoopLedger((prev) => [data.ledgerEntry, ...prev]);
    setInventory(data.inventory);
    setNotifications((prev) => [...data.notifications, ...prev]);
    if (data.notifications[0]) {
      triggerPushNotification(data.notifications[0].title, data.notifications[0].message);
    }

    // Sync new order into Firestore when user is authenticated
    if (firebaseUser && firebaseUser.emailVerified) {
      try {
        await setDoc(doc(collection(db, 'orders'), data.order.id), {
          id: data.order.id,
          orderNumber: data.order.orderNumber,
          warehouseId: data.order.warehouseId,
          customerAlias: data.order.customerAlias,
          totalIdr: data.order.totalIdr,
          paymentMethod: data.order.paymentMethod,
          paymentStatus: data.order.paymentStatus,
          fulfillmentStatus: data.order.fulfillmentStatus,
          blockchainHash: data.order.blockchainHash,
          whatsappNotified: data.order.whatsappNotified,
          createdBy: firebaseUser.uid,
          createdAt: data.order.createdAt,
          updatedAt: data.order.updatedAt,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${data.order.id}`);
      }
    }
    return true;
  };

  const handleUpdateOrderStatus = async (
    orderId: string,
    fulfillmentStatus: 'packed' | 'in_transit' | 'delivered',
  ) => {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fulfillmentStatus }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        order: PosOrder;
        notification: AlertNotification;
      };
      setOrders((prev) => prev.map((o) => (o.id === data.order.id ? data.order : o)));
      setNotifications((prev) => [data.notification, ...prev]);
      triggerPushNotification(data.notification.title, data.notification.message);
    }
  };

  const handleVerifyChain = async () => {
    const res = await fetch('/api/blockchain/verify', { method: 'POST' });
    if (!res.ok) return null;
    return (await res.json()) as { valid: boolean; blockCount: number; headHash: string };
  };

  const handleMintBlock = async (payload: {
    batchCode: string;
    stage: string;
    location: string;
    actorName: string;
  }) => {
    const res = await fetch('/api/blockchain/mint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const { block } = (await res.json()) as { block: BlockchainEvent };
      setBlockchainEvents((prev) => [...prev, block]);
    }
  };

  const handleSettleBank = async (payload: {
    memberName: string;
    amountIdr: number;
    type: 'harvest_payout' | 'bank_settlement';
  }) => {
    const res = await fetch('/api/banking/settle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const { entry, notification } = (await res.json()) as {
        entry: CoopLedgerEntry;
        notification: AlertNotification;
      };
      setCoopLedger((prev) => [entry, ...prev]);
      setNotifications((prev) => [notification, ...prev]);
      triggerPushNotification(notification.title, notification.message);
    }
  };

  const handleSendWeeklyEmail = async (email: string) => {
    const res = await fetch('/api/reports/weekly-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      const { notification } = (await res.json()) as { notification: AlertNotification };
      setNotifications((prev) => [notification, ...prev]);
    }
  };

  const handleAddCustomer = async (payload: {
    alias: string;
    segment: EncryptedCustomerRecord['segment'];
    city: string;
    fullName: string;
    whatsapp: string;
    email: string;
    address: string;
  }) => {
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const { customer } = (await res.json()) as { customer: EncryptedCustomerRecord };
      setCustomers((prev) => [customer, ...prev]);
    }
  };

  const handleRevealCustomer = async (id: string) => {
    if (!twoFactorToken) return null;
    const res = await fetch(`/api/customers/${id}/reveal`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${twoFactorToken}` },
    });
    if (!res.ok) return null;
    return (await res.json()) as DecryptedCustomerPII;
  };

  const handleSetup2FA = async () => {
    const subject = firebaseUser?.email || 'tamankuliner.islamicity@gmail.com';
    const res = await fetch('/api/auth/2fa/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject }),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      secret: string;
      otpauthUri: string;
      enabled: boolean;
      currentCode: string;
    };
  };

  const handleVerify2FA = async (code: string) => {
    const subject = firebaseUser?.email || 'tamankuliner.islamicity@gmail.com';
    const res = await fetch('/api/auth/2fa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, code }),
    });
    if (!res.ok) return false;
    const { sessionToken } = (await res.json()) as { sessionToken: string };
    setTwoFactorToken(sessionToken);
    return true;
  };

  const handleAddIntegration = async (payload: {
    name: string;
    type: ApiIntegration['type'];
    endpointUrl: string;
  }) => {
    const res = await fetch('/api/integrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const { integration, generatedKeyOnce } = (await res.json()) as {
      integration: ApiIntegration;
      generatedKeyOnce: string;
    };
    setIntegrations((prev) => [integration, ...prev]);
    return generatedKeyOnce;
  };

  const handleTestIntegration = async (id: string) => {
    const res = await fetch(`/api/integrations/${id}/test`, { method: 'POST' });
    if (res.ok) {
      const { integration } = (await res.json()) as { integration: ApiIntegration };
      setIntegrations((prev) => prev.map((i) => (i.id === integration.id ? integration : i)));
    }
  };

  const handleMarkNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (isOnline) {
      await fetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <ErrorBoundary>
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="min-h-screen flex bg-slate-50 dark:bg-[#0B1116] text-slate-900 dark:text-slate-100"
      >
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          lang={lang}
          role={role}
          userName={firebaseUser?.displayName || 'H. Ahmad Fauzan'}
          userEmail={firebaseUser?.email || 'tamankuliner.islamicity@gmail.com'}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Workspace Header */}
          <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F171E]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800/80 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[160px] xl:max-w-[220px]">
                {t.nav[activeSection]}
              </span>

              <div className="relative hidden md:block w-56 lg:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.actions.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-[#16202A] border border-transparent focus:border-emerald-500 focus:outline-none text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Online / Offline Sync Status */}
              <button
                type="button"
                onClick={() => void handleSyncNow()}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  isOnline
                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10'
                    : 'text-amber-700 dark:text-amber-300 bg-amber-500/15'
                }`}
              >
                {isOnline ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">
                  {isOnline
                    ? offlineQueueCount > 0
                      ? `${t.actions.syncNow} (${offlineQueueCount})`
                      : t.status.online
                    : `${t.status.offline} (${offlineQueueCount})`}
                </span>
                {offlineQueueCount > 0 && isOnline && <RefreshCw className="w-3 h-3 animate-spin" />}
              </button>

              {/* Multi-Language Switcher */}
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as Language)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#16202A] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80"
              >
                <option value="id">ID</option>
                <option value="en">EN</option>
                <option value="ar">AR</option>
              </select>

              {/* Dark / Light Mode Toggle */}
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Notification Center */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    void handleRequestPush();
                  }}
                  className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111921] shadow-xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold">Notifikasi Real-Time & WhatsApp</span>
                      <button
                        type="button"
                        onClick={() => void handleMarkNotificationsRead()}
                        className="text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline"
                      >
                        Tandai terbaca
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800/70">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-3.5 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {n.channel.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Google Cloud Auth */}
              {firebaseUser ? (
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.actions.signOut}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithPopup(auth, googleProvider)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.actions.signInGoogle}</span>
                </button>
              )}
            </div>
          </header>

          {/* Main Workspace Content */}
          <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
            {loading && kumbungs.length === 0 ? (
              <div className="space-y-4">
                <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                <div className="h-56 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : (
              <>
                {activeSection === 'overview' && (
                  <OverviewView
                    lang={lang}
                    kumbungs={kumbungs}
                    harvestHistory={harvestHistory}
                    telemetryHistory={telemetryHistory}
                    dailyRevenue={dailyRevenue}
                    monthlySales={monthlySales}
                    inventory={inventory}
                    orders={orders}
                    cloudDigest={cloudDigest}
                    iotWarnings={activeIotWarnings}
                    onNavigate={setActiveSection}
                    onActuateKumbung={(id, patch) => void handleActuateKumbung(id, patch)}
                    onScheduleAction={(title, message) => {
                      const entry: AlertNotification = {
                        id: `sched-${Date.now()}`,
                        channel: 'system',
                        severity: 'info',
                        title,
                        message,
                        read: false,
                        createdAt: new Date().toISOString(),
                      };
                      setNotifications((prev) => [entry, ...prev]);
                    }}
                  />
                )}
                {activeSection === 'iot' && (
                  <IotKumbungView
                    lang={lang}
                    kumbungs={kumbungs}
                    telemetryHistory={telemetryHistory}
                    searchQuery={searchQuery}
                    thresholds={iotThresholds}
                    onUpdateThresholds={handleUpdateIotThresholds}
                    onActuate={(id, patch) => void handleActuateKumbung(id, patch)}
                  />
                )}
                {activeSection === 'pos_inventory' && (
                  <PosInventoryView
                    lang={lang}
                    inventory={inventory}
                    customers={customers}
                    searchQuery={searchQuery}
                    scannedItemId={resolvedScannedItemId}
                    onClearScannedItem={handleClearScannedItem}
                    onAdjustStock={handleAdjustStock}
                    onCheckout={handleCheckout}
                  />
                )}
                {activeSection === 'blockchain' && (
                  <BlockchainTrackingView
                    lang={lang}
                    events={blockchainEvents}
                    orders={orders}
                    searchQuery={searchQuery}
                    onVerifyChain={handleVerifyChain}
                    onMintBlock={handleMintBlock}
                    onUpdateOrderStatus={handleUpdateOrderStatus}
                  />
                )}
                {activeSection === 'finance' && (
                  <CooperativeFinanceView
                    lang={lang}
                    ledger={coopLedger}
                    dailyRevenue={dailyRevenue}
                    monthlySales={monthlySales}
                    adminEmail={firebaseUser?.email || 'tamankuliner.islamicity@gmail.com'}
                    onSettleBank={handleSettleBank}
                    onSendWeeklyEmail={handleSendWeeklyEmail}
                  />
                )}
                {activeSection === 'security_api' && (
                  <VaultApiSecurityView
                    lang={lang}
                    customers={customers}
                    integrations={integrations}
                    role={role}
                    userEmail={firebaseUser?.email || 'tamankuliner.islamicity@gmail.com'}
                    twoFactorToken={twoFactorToken}
                    onChangeRole={setRole}
                    onAddCustomer={handleAddCustomer}
                    onRevealCustomer={handleRevealCustomer}
                    onSetup2FA={handleSetup2FA}
                    onVerify2FA={handleVerify2FA}
                    onAddIntegration={handleAddIntegration}
                    onTestIntegration={handleTestIntegration}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  );
}
