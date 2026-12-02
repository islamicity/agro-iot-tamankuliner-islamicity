import { OfflineMutation } from '../types/platform';

const CACHE_KEY = 'kaffah_agro_snapshot_v1';
const QUEUE_KEY = 'kaffah_agro_offline_queue_v1';

export function saveOfflineSnapshot<T>(key: string, data: T): void {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed: Record<string, unknown> = raw ? JSON.parse(raw) : {};
    parsed[key] = data;
    parsed._savedAt = new Date().toISOString();
    localStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadOfflineSnapshot<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[key] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function getOfflineQueue(): OfflineMutation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineMutation(
  mutation: Omit<OfflineMutation, 'id' | 'createdAt'>,
): OfflineMutation[] {
  const queue = getOfflineQueue();
  const next: OfflineMutation = {
    ...mutation,
    id: `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [...queue, next];
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota failures
  }
  return updated;
}

export function clearOfflineQueue(): void {
  localStorage.removeItem(QUEUE_KEY);
}

export async function flushOfflineQueue(): Promise<{
  syncedCount: number;
  remaining: OfflineMutation[];
}> {
  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, remaining: [] };
  }

  const remaining: OfflineMutation[] = [];
  let syncedCount = 0;

  for (const item of queue) {
    try {
      const res = await fetch(item.endpoint, {
        method: item.method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) {
        syncedCount += 1;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { syncedCount, remaining };
}
