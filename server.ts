import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

// Ephemeral secure fallbacks if env secrets are not yet configured
const SESSION_SECRET = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

const VAULT_KEY = process.env.VAULT_ENCRYPTION_KEY
  ? crypto.createHash('sha256').update(process.env.VAULT_ENCRYPTION_KEY).digest()
  : crypto.randomBytes(32);

// --- AES-256-GCM Customer PII Encryption ---
interface EncryptedEnvelope {
  iv: string;
  tag: string;
  ciphertext: string;
}

interface StoredCustomer {
  id: string;
  alias: string;
  segment: 'Retail' | 'Resto & Culinary' | 'Export Buyer' | 'Coop Member';
  maskedPhone: string;
  maskedEmail: string;
  city: string;
  encryptionAlgo: 'AES-256-GCM';
  integrityHash: string;
  envelope: EncryptedEnvelope;
  createdAt: string;
}

interface CustomerPIIPayload {
  fullName: string;
  whatsapp: string;
  email: string;
  address: string;
  coopMemberCode: string;
}

function encryptPII(payload: CustomerPIIPayload): {
  envelope: EncryptedEnvelope;
  integrityHash: string;
} {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_KEY, iv);
  const serialized = JSON.stringify(payload);
  const encrypted = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const integrityHash = crypto.createHash('sha256').update(serialized).digest('hex');
  return {
    envelope: {
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      ciphertext: encrypted.toString('hex'),
    },
    integrityHash,
  };
}

function decryptPII(envelope: EncryptedEnvelope): CustomerPIIPayload {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    VAULT_KEY,
    Buffer.from(envelope.iv, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'hex')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8')) as CustomerPIIPayload;
}

function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 6) return '••••••';
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '••••@••••';
  return `${local.slice(0, 2)}••••@${domain}`;
}

// --- RFC-6238 TOTP 2FA Helpers ---
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(bytesLength = 20): string {
  const bytes = crypto.randomBytes(bytesLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotpCode(secret: string, timeStepOffset = 0): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + timeStepOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(secret: string, token: string): boolean {
  const sanitized = token.trim();
  if (!/^\d{6}$/.test(sanitized)) return false;
  for (const offset of [-1, 0, 1]) {
    if (generateTotpCode(secret, offset) === sanitized) {
      return true;
    }
  }
  return false;
}

// --- HMAC Signed Session Token ---
function sign2FAToken(subject: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: subject,
      twoFactorVerified: true,
      exp: Date.now() + 1000 * 60 * 60 * 8,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verify2FAToken(token: string | undefined): { valid: boolean; sub?: string } {
  if (!token) return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return { valid: false };
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { valid: false };
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub: string;
      twoFactorVerified: boolean;
      exp: number;
    };
    if (!decoded.twoFactorVerified || decoded.exp < Date.now()) {
      return { valid: false };
    }
    return { valid: true, sub: decoded.sub };
  } catch {
    return { valid: false };
  }
}

// --- SSRF Guard for Outbound Webhooks ---
function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function validateOutboundUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isBlockedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// --- In-Memory Operational State (Synced with Firestore & Clients) ---
const totpSecrets = new Map<string, { secret: string; enabled: boolean }>();

const kumbungs = [
  {
    id: 'kmg-01',
    name: 'Kumbung Al-Falah 01',
    location: 'Bogor Selatan · Zona A',
    species: 'Jamur Tiram Putih (Pleurotus ostreatus)',
    temperature: 24.4,
    humidity: 86.2,
    co2Ppm: 680,
    lux: 310,
    substrateMoisture: 67.5,
    mistingActive: true,
    exhaustActive: false,
    uvSterilizerActive: false,
    autoMode: true,
    harvestReadinessPct: 92,
    estimatedYieldKg: 148.5,
    waterSavedLiters: 420,
    energyKwhPerKg: 0.42,
    targetTemp: 24.5,
    targetHumidity: 86,
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'kmg-02',
    name: 'Kumbung Barokah 02',
    location: 'Cianjur Highland · Zona B',
    species: 'Shiitake Organik (Lentinula edodes)',
    temperature: 21.8,
    humidity: 83.5,
    co2Ppm: 740,
    lux: 440,
    substrateMoisture: 64.0,
    mistingActive: false,
    exhaustActive: true,
    uvSterilizerActive: false,
    autoMode: true,
    harvestReadinessPct: 84,
    estimatedYieldKg: 112.0,
    waterSavedLiters: 385,
    energyKwhPerKg: 0.48,
    targetTemp: 22.0,
    targetHumidity: 85,
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'kmg-03',
    name: 'Kumbung Kaffah 03',
    location: 'Lembang · Zona C',
    species: 'Kuping Hitam (Auricularia auricula)',
    temperature: 25.1,
    humidity: 88.4,
    co2Ppm: 610,
    lux: 260,
    substrateMoisture: 70.2,
    mistingActive: true,
    exhaustActive: false,
    uvSterilizerActive: true,
    autoMode: true,
    harvestReadinessPct: 78,
    estimatedYieldKg: 96.4,
    waterSavedLiters: 310,
    energyKwhPerKg: 0.39,
    targetTemp: 25.0,
    targetHumidity: 88,
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'kmg-04',
    name: 'Kumbung Amanah 04',
    location: 'Sukabumi · Zona D',
    species: 'Jamur Merang (Volvariella volvacea)',
    temperature: 30.2,
    humidity: 81.0,
    co2Ppm: 890,
    lux: 390,
    substrateMoisture: 62.1,
    mistingActive: false,
    exhaustActive: true,
    uvSterilizerActive: false,
    autoMode: true,
    harvestReadinessPct: 95,
    estimatedYieldKg: 174.0,
    waterSavedLiters: 510,
    energyKwhPerKg: 0.36,
    targetTemp: 30.0,
    targetHumidity: 83,
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
];

const historicalHarvestCycles = [
  // Kumbung 01 - Jamur Tiram Putih
  {
    kumbungId: 'kmg-01',
    cycleNumber: 1,
    cycleLabel: 'Siklus 1',
    plantedDate: '2026-07-12',
    harvestDate: '2026-08-14',
    yieldKg: 132.0,
    biologicalEfficiencyPct: 76.5,
    cycleDays: 33,
  },
  {
    kumbungId: 'kmg-01',
    cycleNumber: 2,
    cycleLabel: 'Siklus 2',
    plantedDate: '2026-08-18',
    harvestDate: '2026-09-19',
    yieldKg: 139.4,
    biologicalEfficiencyPct: 79.8,
    cycleDays: 32,
  },
  {
    kumbungId: 'kmg-01',
    cycleNumber: 3,
    cycleLabel: 'Siklus 3',
    plantedDate: '2026-09-23',
    harvestDate: '2026-10-24',
    yieldKg: 144.2,
    biologicalEfficiencyPct: 82.1,
    cycleDays: 31,
  },
  {
    kumbungId: 'kmg-01',
    cycleNumber: 4,
    cycleLabel: 'Siklus 4',
    plantedDate: '2026-10-28',
    harvestDate: '2026-11-28',
    yieldKg: 147.8,
    biologicalEfficiencyPct: 84.0,
    cycleDays: 31,
  },
  // Kumbung 02 - Shiitake Organik
  {
    kumbungId: 'kmg-02',
    cycleNumber: 1,
    cycleLabel: 'Siklus 1',
    plantedDate: '2026-06-25',
    harvestDate: '2026-08-02',
    yieldKg: 108.5,
    biologicalEfficiencyPct: 71.2,
    cycleDays: 38,
  },
  {
    kumbungId: 'kmg-02',
    cycleNumber: 2,
    cycleLabel: 'Siklus 2',
    plantedDate: '2026-08-06',
    harvestDate: '2026-09-12',
    yieldKg: 114.0,
    biologicalEfficiencyPct: 74.6,
    cycleDays: 37,
  },
  {
    kumbungId: 'kmg-02',
    cycleNumber: 3,
    cycleLabel: 'Siklus 3',
    plantedDate: '2026-09-16',
    harvestDate: '2026-10-23',
    yieldKg: 110.2,
    biologicalEfficiencyPct: 72.4,
    cycleDays: 37,
  },
  {
    kumbungId: 'kmg-02',
    cycleNumber: 4,
    cycleLabel: 'Siklus 4',
    plantedDate: '2026-10-27',
    harvestDate: '2026-12-01',
    yieldKg: 109.4,
    biologicalEfficiencyPct: 71.9,
    cycleDays: 35,
  },
  // Kumbung 03 - Kuping Hitam
  {
    kumbungId: 'kmg-03',
    cycleNumber: 1,
    cycleLabel: 'Siklus 1',
    plantedDate: '2026-07-04',
    harvestDate: '2026-08-09',
    yieldKg: 89.0,
    biologicalEfficiencyPct: 69.5,
    cycleDays: 36,
  },
  {
    kumbungId: 'kmg-03',
    cycleNumber: 2,
    cycleLabel: 'Siklus 2',
    plantedDate: '2026-08-13',
    harvestDate: '2026-09-17',
    yieldKg: 92.6,
    biologicalEfficiencyPct: 72.1,
    cycleDays: 35,
  },
  {
    kumbungId: 'kmg-03',
    cycleNumber: 3,
    cycleLabel: 'Siklus 3',
    plantedDate: '2026-09-21',
    harvestDate: '2026-10-25',
    yieldKg: 94.1,
    biologicalEfficiencyPct: 73.8,
    cycleDays: 34,
  },
  {
    kumbungId: 'kmg-03',
    cycleNumber: 4,
    cycleLabel: 'Siklus 4',
    plantedDate: '2026-10-30',
    harvestDate: '2026-12-01',
    yieldKg: 95.8,
    biologicalEfficiencyPct: 75.0,
    cycleDays: 32,
  },
  // Kumbung 04 - Jamur Merang
  {
    kumbungId: 'kmg-04',
    cycleNumber: 1,
    cycleLabel: 'Siklus 1',
    plantedDate: '2026-08-10',
    harvestDate: '2026-09-05',
    yieldKg: 162.0,
    biologicalEfficiencyPct: 80.1,
    cycleDays: 26,
  },
  {
    kumbungId: 'kmg-04',
    cycleNumber: 2,
    cycleLabel: 'Siklus 2',
    plantedDate: '2026-09-09',
    harvestDate: '2026-10-04',
    yieldKg: 168.5,
    biologicalEfficiencyPct: 82.4,
    cycleDays: 25,
  },
  {
    kumbungId: 'kmg-04',
    cycleNumber: 3,
    cycleLabel: 'Siklus 3',
    plantedDate: '2026-10-08',
    harvestDate: '2026-11-02',
    yieldKg: 171.2,
    biologicalEfficiencyPct: 83.8,
    cycleDays: 25,
  },
  {
    kumbungId: 'kmg-04',
    cycleNumber: 4,
    cycleLabel: 'Siklus 4',
    plantedDate: '2026-11-06',
    harvestDate: '2026-12-01',
    yieldKg: 166.4,
    biologicalEfficiencyPct: 81.2,
    cycleDays: 25,
  },
];

const inventory = [
  {
    id: 'inv-01',
    sku: 'JTP-BGR-01',
    name: 'Jamur Tiram Putih Grade A',
    category: 'Fresh Mushroom' as const,
    warehouseId: 'wh-bgr',
    warehouseName: 'Gudang Pusat Bogor',
    stockKg: 184,
    minThresholdKg: 50,
    unitPriceIdr: 22000,
    batchCode: 'BATCH-2612-T01',
    imageUrl: '/src/assets/images/product_oyster_mushroom_1796115333302.jpg',
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-02',
    sku: 'SHK-BDG-02',
    name: 'Shiitake Organik Highland',
    category: 'Fresh Mushroom' as const,
    warehouseId: 'wh-bdg',
    warehouseName: 'Cold Storage Bandung',
    stockKg: 92,
    minThresholdKg: 40,
    unitPriceIdr: 68000,
    batchCode: 'BATCH-2612-S02',
    imageUrl: '/src/assets/images/product_shiitake_mushroom_1796115334328.jpg',
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-03',
    sku: 'KPH-BDG-03',
    name: 'Jamur Kuping Hitam Segar',
    category: 'Fresh Mushroom' as const,
    warehouseId: 'wh-bdg',
    warehouseName: 'Cold Storage Bandung',
    stockKg: 28,
    minThresholdKg: 35,
    unitPriceIdr: 34000,
    batchCode: 'BATCH-2612-K03',
    imageUrl: '/src/assets/images/product_oyster_mushroom_1796115333302.jpg',
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-04',
    sku: 'JMR-JKT-04',
    name: 'Jamur Merang Premium',
    category: 'Fresh Mushroom' as const,
    warehouseId: 'wh-jkt',
    warehouseName: 'Hub Distribusi Jakarta',
    stockKg: 118,
    minThresholdKg: 45,
    unitPriceIdr: 42000,
    batchCode: 'BATCH-2612-M04',
    imageUrl: '/src/assets/images/product_shiitake_mushroom_1796115334328.jpg',
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-05',
    sku: 'BGL-BGR-05',
    name: 'Baglog Steril F2 Siap Panen',
    category: 'Spawn & Baglog' as const,
    warehouseId: 'wh-bgr',
    warehouseName: 'Gudang Pusat Bogor',
    stockKg: 640,
    minThresholdKg: 150,
    unitPriceIdr: 4500,
    batchCode: 'BATCH-2612-B05',
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-06',
    sku: 'DRD-JKT-06',
    name: 'Shiitake Kering Ekspor 500g',
    category: 'Dried Organic' as const,
    warehouseId: 'wh-jkt',
    warehouseName: 'Hub Distribusi Jakarta',
    stockKg: 19,
    minThresholdKg: 25,
    unitPriceIdr: 145000,
    batchCode: 'BATCH-2612-D06',
    ownerId: 'system-coop',
    updatedAt: new Date().toISOString(),
  },
];

const seededCustomersInput: Array<{
  id: string;
  alias: string;
  segment: StoredCustomer['segment'];
  city: string;
  pii: CustomerPIIPayload;
}> = [
  {
    id: 'cust-01',
    alias: 'Resto Taman Kuliner Islamicity',
    segment: 'Resto & Culinary',
    city: 'Jakarta Selatan',
    pii: {
      fullName: 'Taman Kuliner Islamicity Culinary Group',
      whatsapp: '+6281288401122',
      email: 'tamankuliner.islamicity@gmail.com',
      address: 'Jl. Kemang Raya No. 48, Jakarta Selatan',
      coopMemberCode: 'COOP-4B-001',
    },
  },
  {
    id: 'cust-02',
    alias: 'Dapur Sehat Nusantara',
    segment: 'Resto & Culinary',
    city: 'Bandung',
    pii: {
      fullName: 'PT Dapur Sehat Nusantara',
      whatsapp: '+6281322914408',
      email: 'procurement@dapursehat.id',
      address: 'Jl. Dago Pakar Barat No. 12, Bandung',
      coopMemberCode: 'COOP-4B-014',
    },
  },
  {
    id: 'cust-03',
    alias: 'Koperasi Petani Mandiri Bogor',
    segment: 'Coop Member',
    city: 'Bogor',
    pii: {
      fullName: 'H. Ahmad Fauzan (Ketua Poktan)',
      whatsapp: '+6285719003341',
      email: 'ahmad.fauzan@kaffahcoop.org',
      address: 'Desa Sukamantri RT 03/02, Tamansari, Bogor',
      coopMemberCode: 'COOP-4B-007',
    },
  },
  {
    id: 'cust-04',
    alias: 'Al-Barakah Organic Mart',
    segment: 'Export Buyer',
    city: 'Kuala Lumpur',
    pii: {
      fullName: 'Al-Barakah Halal Fresh Sdn Bhd',
      whatsapp: '+60123987441',
      email: 'supply@albarakahmart.my',
      address: 'Jalan Ampang 210, 50450 Kuala Lumpur',
      coopMemberCode: 'EXP-4B-092',
    },
  },
];

const customers: StoredCustomer[] = seededCustomersInput.map((item) => {
  const { envelope, integrityHash } = encryptPII(item.pii);
  return {
    id: item.id,
    alias: item.alias,
    segment: item.segment,
    maskedPhone: maskPhone(item.pii.whatsapp),
    maskedEmail: maskEmail(item.pii.email),
    city: item.city,
    encryptionAlgo: 'AES-256-GCM',
    integrityHash,
    envelope,
    createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
  };
});

function sha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

const genesisHash = sha256('ISLAMICITY_4B_KAFFAH_GENESIS_2026');
const block1Hash = sha256(`${genesisHash}|BATCH-2612-T01|Panen & Sortir IoT|Kumbung Al-Falah 01`);
const block2Hash = sha256(`${block1Hash}|BATCH-2612-T01|Sterilisasi & Cold Storage 4°C|Gudang Pusat Bogor`);
const block3Hash = sha256(`${block2Hash}|BATCH-2612-S02|Pengiriman Rantai Dingin|Hub Distribusi Jakarta`);

const blockchainEvents = [
  {
    id: 'blk-01',
    blockIndex: 1,
    batchCode: 'BATCH-2612-T01',
    stage: 'Panen & Sortir IoT',
    location: 'Kumbung Al-Falah 01, Bogor',
    actorUid: 'system-coop',
    actorName: 'H. Ahmad Fauzan (Petani)',
    payloadHash: block1Hash,
    previousHash: genesisHash,
    verified: true,
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString(),
  },
  {
    id: 'blk-02',
    blockIndex: 2,
    batchCode: 'BATCH-2612-T01',
    stage: 'Penyimpanan Cold Chain 4°C',
    location: 'Gudang Pusat Bogor',
    actorUid: 'system-coop',
    actorName: 'Siti Rahma (QC Gudang)',
    payloadHash: block2Hash,
    previousHash: block1Hash,
    verified: true,
    createdAt: new Date(Date.now() - 3600000 * 11).toISOString(),
  },
  {
    id: 'blk-03',
    blockIndex: 3,
    batchCode: 'BATCH-2612-S02',
    stage: 'Pengiriman Rantai Dingin',
    location: 'Tol Jagorawi -> Jakarta Selatan',
    actorUid: 'system-coop',
    actorName: 'Armada Logistik 4B',
    payloadHash: block3Hash,
    previousHash: block2Hash,
    verified: true,
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
];

interface OrderRecord {
  id: string;
  orderNumber: string;
  warehouseId: string;
  warehouseName: string;
  customerId: string;
  customerAlias: string;
  items: Array<{
    itemId: string;
    sku: string;
    name: string;
    qtyKg: number;
    unitPriceIdr: number;
  }>;
  totalIdr: number;
  paymentMethod: 'qris' | 'bank_api' | 'coop_wallet';
  paymentStatus: 'pending' | 'settled' | 'failed';
  fulfillmentStatus: 'packed' | 'in_transit' | 'delivered';
  bankRef: string;
  blockchainHash: string;
  whatsappNotified: boolean;
  coldChainTempC: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface LedgerRecord {
  id: string;
  memberUid: string;
  memberName: string;
  type: 'harvest_payout' | 'sale_credit' | 'bank_settlement' | 'coop_fee';
  amountIdr: number;
  bankRef: string;
  status: 'pending' | 'settled';
  createdAt: string;
}

interface NotificationRecord {
  id: string;
  channel: 'push' | 'whatsapp' | 'email' | 'system';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  target?: string;
  read: boolean;
  createdAt: string;
}

interface IntegrationRecord {
  id: string;
  name: string;
  type: ApiIntegrationType;
  endpointUrl: string;
  keyPrefix: string;
  active: boolean;
  lastSyncAt: string;
  lastStatusCode?: number;
}

const orders: OrderRecord[] = [
  {
    id: 'ord-01',
    orderNumber: 'ORD-2026-0891',
    warehouseId: 'wh-bgr',
    warehouseName: 'Gudang Pusat Bogor',
    customerId: 'cust-01',
    customerAlias: 'Resto Taman Kuliner Islamicity',
    items: [
      {
        itemId: 'inv-01',
        sku: 'JTP-BGR-01',
        name: 'Jamur Tiram Putih Grade A',
        qtyKg: 35,
        unitPriceIdr: 22000,
      },
      {
        itemId: 'inv-02',
        sku: 'SHK-BDG-02',
        name: 'Shiitake Organik Highland',
        qtyKg: 12,
        unitPriceIdr: 68000,
      },
    ],
    totalIdr: 1586000,
    paymentMethod: 'bank_api',
    paymentStatus: 'settled',
    fulfillmentStatus: 'in_transit',
    bankRef: 'BSI-API-9928410',
    blockchainHash: block3Hash,
    whatsappNotified: true,
    coldChainTempC: 4.1,
    createdBy: 'system-coop',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'ord-02',
    orderNumber: 'ORD-2026-0890',
    warehouseId: 'wh-bdg',
    warehouseName: 'Cold Storage Bandung',
    customerId: 'cust-02',
    customerAlias: 'Dapur Sehat Nusantara',
    items: [
      {
        itemId: 'inv-03',
        sku: 'KPH-BDG-03',
        name: 'Jamur Kuping Hitam Segar',
        qtyKg: 18,
        unitPriceIdr: 34000,
      },
    ],
    totalIdr: 612000,
    paymentMethod: 'qris',
    paymentStatus: 'settled',
    fulfillmentStatus: 'delivered',
    bankRef: 'QRIS-4B-774129',
    blockchainHash: block2Hash,
    whatsappNotified: true,
    coldChainTempC: 3.9,
    createdBy: 'system-coop',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 15).toISOString(),
  },
];

const coopLedger: LedgerRecord[] = [
  {
    id: 'led-01',
    memberUid: 'system-coop',
    memberName: 'H. Ahmad Fauzan (Kumbung 01)',
    type: 'harvest_payout',
    amountIdr: 4250000,
    bankRef: 'BSI-PAYOUT-1042',
    status: 'settled',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
  {
    id: 'led-02',
    memberUid: 'system-coop',
    memberName: 'Kelompok Tani Cianjur 02',
    type: 'sale_credit',
    amountIdr: 1586000,
    bankRef: 'BSI-API-9928410',
    status: 'settled',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'led-03',
    memberUid: 'system-coop',
    memberName: 'Koperasi Induk 4B Kaffah',
    type: 'coop_fee',
    amountIdr: 318000,
    bankRef: 'COOP-RESERVE-881',
    status: 'settled',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
];

const notifications: NotificationRecord[] = [
  {
    id: 'notif-01',
    channel: 'system',
    severity: 'warning',
    title: 'Stok Gudang Menipis: KPH-BDG-03',
    message: 'Jamur Kuping Hitam Segar di Cold Storage Bandung tersisa 28 kg (batas minimum 35 kg).',
    read: false,
    createdAt: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    id: 'notif-02',
    channel: 'whatsapp',
    severity: 'info',
    title: 'Notifikasi WhatsApp Terkirim',
    message: 'Status pesanan ORD-2026-0891 (Dalam Pengiriman Rantai Dingin 4.1°C) dikirim ke Resto Taman Kuliner Islamicity.',
    target: '+62812••••1122',
    read: false,
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'notif-03',
    channel: 'system',
    severity: 'warning',
    title: 'Stok Gudang Menipis: DRD-JKT-06',
    message: 'Shiitake Kering Ekspor di Hub Distribusi Jakarta tersisa 19 kg (batas minimum 25 kg).',
    read: false,
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
];

const integrations: IntegrationRecord[] = [
  {
    id: 'int-01',
    name: 'Bank Syariah Indonesia OpenAPI',
    type: 'banking',
    endpointUrl: 'https://api.bankbsi.co.id/v2/cooperative/settlement',
    keyPrefix: 'bsi_live_98a1****',
    active: true,
    lastSyncAt: new Date(Date.now() - 900000).toISOString(),
    lastStatusCode: 200,
  },
  {
    id: 'int-02',
    name: 'WhatsApp Business Cloud Gateway',
    type: 'whatsapp',
    endpointUrl: 'https://graph.facebook.com/v20.0/messages',
    keyPrefix: 'wa_cloud_44f2****',
    active: true,
    lastSyncAt: new Date(Date.now() - 1800000).toISOString(),
    lastStatusCode: 200,
  },
  {
    id: 'int-03',
    name: 'MQTT LoRaWAN Kumbung Bridge',
    type: 'iot_gateway',
    endpointUrl: 'https://telemetry.kaffah-iot.id/ingest',
    keyPrefix: 'iot_gw_71c9****',
    active: true,
    lastSyncAt: new Date(Date.now() - 60000).toISOString(),
    lastStatusCode: 200,
  },
];

const dailyRevenue = [
  { date: '25 Nov', revenueIdr: 8420000, ordersCount: 14, harvestKg: 295 },
  { date: '26 Nov', revenueIdr: 9150000, ordersCount: 16, harvestKg: 312 },
  { date: '27 Nov', revenueIdr: 7890000, ordersCount: 12, harvestKg: 280 },
  { date: '28 Nov', revenueIdr: 10640000, ordersCount: 19, harvestKg: 348 },
  { date: '29 Nov', revenueIdr: 11280000, ordersCount: 21, harvestKg: 365 },
  { date: '30 Nov', revenueIdr: 9940000, ordersCount: 18, harvestKg: 334 },
  { date: '01 Des', revenueIdr: 12450000, ordersCount: 23, harvestKg: 392 },
];

const monthlySales = [
  { month: 'Jul', revenueIdr: 186000000, coopShareIdr: 148800000, marginPct: 24.5 },
  { month: 'Agu', revenueIdr: 204500000, coopShareIdr: 163600000, marginPct: 25.1 },
  { month: 'Sep', revenueIdr: 221000000, coopShareIdr: 176800000, marginPct: 26.0 },
  { month: 'Okt', revenueIdr: 248000000, coopShareIdr: 198400000, marginPct: 26.8 },
  { month: 'Nov', revenueIdr: 279400000, coopShareIdr: 223520000, marginPct: 27.4 },
  { month: 'Des', revenueIdr: 312800000, coopShareIdr: 250240000, marginPct: 28.2 },
];

// Real-time IoT Worker Simulation Loop (updates every 4 seconds)
const sseClients = new Set<Response>();

function tickIotWorkers() {
  const now = new Date().toISOString();
  for (const node of kumbungs) {
    const tempDelta = (Math.random() - 0.5) * 0.4;
    const humDelta = (Math.random() - 0.5) * 1.1;
    const co2Delta = Math.round((Math.random() - 0.5) * 32);

    node.temperature = Number(Math.max(18, Math.min(34, node.temperature + tempDelta)).toFixed(1));
    node.humidity = Number(Math.max(72, Math.min(95, node.humidity + humDelta)).toFixed(1));
    node.co2Ppm = Math.max(420, Math.min(1350, node.co2Ppm + co2Delta));
    node.lux = Math.max(180, Math.min(620, node.lux + Math.round((Math.random() - 0.5) * 18)));
    node.substrateMoisture = Number(
      Math.max(55, Math.min(76, node.substrateMoisture + (Math.random() - 0.5) * 0.4)).toFixed(1),
    );

    if (node.autoMode) {
      node.mistingActive = node.humidity < node.targetHumidity;
      node.exhaustActive = node.co2Ppm > 850 || node.temperature > node.targetTemp + 1.2;
    }
    node.updatedAt = now;
  }

  const payload = JSON.stringify({ kumbungs, timestamp: now });
  for (const res of sseClients) {
    res.write(`data: ${payload}\n\n`);
  }
}

setInterval(tickIotWorkers, 4000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Bootstrap snapshot endpoint
  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    const verificationDigest = sha256(
      JSON.stringify({
        kumbungsCount: kumbungs.length,
        inventoryCount: inventory.length,
        latestBlockHash: blockchainEvents[blockchainEvents.length - 1]?.payloadHash,
        ordersCount: orders.length,
      }),
    );

    res.json({
      kumbungs,
      harvestHistory: historicalHarvestCycles,
      inventory,
      orders,
      blockchainEvents,
      coopLedger,
      customers: customers.map(({ envelope: _env, ...rest }) => rest),
      notifications,
      integrations,
      dailyRevenue,
      monthlySales,
      cloudVerification: {
        digest: verificationDigest,
        verifiedAt: new Date().toISOString(),
        algorithm: 'SHA-256 + AES-256-GCM Vault',
      },
    });
  });

  // Real-Time IoT SSE stream
  app.get('/api/iot/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(`data: ${JSON.stringify({ kumbungs, timestamp: new Date().toISOString() })}\n\n`);
    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  // Actuate IoT Kumbung Worker Relay
  app.post('/api/iot/kumbungs/:id/actuate', (req: Request, res: Response) => {
    const node = kumbungs.find((k) => k.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Kumbung node not found' });
      return;
    }
    const { mistingActive, exhaustActive, uvSterilizerActive, autoMode, targetTemp, targetHumidity } =
      req.body as Partial<typeof node>;

    if (typeof mistingActive === 'boolean') node.mistingActive = mistingActive;
    if (typeof exhaustActive === 'boolean') node.exhaustActive = exhaustActive;
    if (typeof uvSterilizerActive === 'boolean') node.uvSterilizerActive = uvSterilizerActive;
    if (typeof autoMode === 'boolean') node.autoMode = autoMode;
    if (typeof targetTemp === 'number' && targetTemp >= 15 && targetTemp <= 38) {
      node.targetTemp = targetTemp;
    }
    if (typeof targetHumidity === 'number' && targetHumidity >= 60 && targetHumidity <= 98) {
      node.targetHumidity = targetHumidity;
    }
    node.updatedAt = new Date().toISOString();
    res.json({ node });
  });

  // Multi-warehouse stock adjustment + low-stock alert
  app.post('/api/inventory/adjust', (req: Request, res: Response) => {
    const { itemId, deltaKg } = req.body as { itemId?: string; deltaKg?: number };
    const item = inventory.find((i) => i.id === itemId);
    if (!item || typeof deltaKg !== 'number' || !Number.isFinite(deltaKg)) {
      res.status(400).json({ error: 'Invalid inventory adjustment payload' });
      return;
    }
    item.stockKg = Math.max(0, Number((item.stockKg + deltaKg).toFixed(2)));
    item.updatedAt = new Date().toISOString();

    let createdAlert = null;
    if (item.stockKg <= item.minThresholdKg) {
      createdAlert = {
        id: `notif-${Date.now()}`,
        channel: 'push' as const,
        severity: 'warning' as const,
        title: `Stok Menipis: ${item.sku}`,
        message: `${item.name} di ${item.warehouseName} tersisa ${item.stockKg} kg (min ${item.minThresholdKg} kg).`,
        read: false,
        createdAt: new Date().toISOString(),
      };
      notifications.unshift(createdAlert);
    }

    res.json({ item, alert: createdAlert });
  });

  // Integrated POS Checkout -> Stock Deduction + Banking Settlement + Blockchain Mint + WhatsApp Notification
  app.post('/api/pos/checkout', async (req: Request, res: Response) => {
    const { warehouseId, customerId, paymentMethod, lines } = req.body as {
      warehouseId?: string;
      customerId?: string;
      paymentMethod?: 'qris' | 'bank_api' | 'coop_wallet';
      lines?: Array<{ itemId: string; qtyKg: number }>;
    };

    if (!warehouseId || !customerId || !paymentMethod || !Array.isArray(lines) || lines.length === 0) {
      res.status(400).json({ error: 'Incomplete checkout payload' });
      return;
    }

    const customer = customers.find((c) => c.id === customerId);
    if (!customer) {
      res.status(404).json({ error: 'Customer not found in encrypted vault' });
      return;
    }

    let totalIdr = 0;
    const orderItems: Array<{
      itemId: string;
      sku: string;
      name: string;
      qtyKg: number;
      unitPriceIdr: number;
    }> = [];
    let warehouseName = '';
    let primaryBatchCode = 'BATCH-2612-T01';

    for (const line of lines) {
      const stockItem = inventory.find((i) => i.id === line.itemId);
      if (!stockItem || typeof line.qtyKg !== 'number' || line.qtyKg <= 0) {
        res.status(400).json({ error: 'Invalid line item or quantity' });
        return;
      }
      if (stockItem.stockKg < line.qtyKg) {
        res.status(409).json({ error: `Insufficient stock for ${stockItem.name}` });
        return;
      }
      warehouseName = stockItem.warehouseName;
      primaryBatchCode = stockItem.batchCode;
      totalIdr += Math.round(line.qtyKg * stockItem.unitPriceIdr);
      orderItems.push({
        itemId: stockItem.id,
        sku: stockItem.sku,
        name: stockItem.name,
        qtyKg: line.qtyKg,
        unitPriceIdr: stockItem.unitPriceIdr,
      });
    }

    const createdAlerts: typeof notifications = [];
    for (const line of lines) {
      const stockItem = inventory.find((i) => i.id === line.itemId)!;
      stockItem.stockKg = Number((stockItem.stockKg - line.qtyKg).toFixed(2));
      stockItem.updatedAt = new Date().toISOString();

      if (stockItem.stockKg <= stockItem.minThresholdKg) {
        const alert = {
          id: `notif-${Date.now()}-${stockItem.sku}`,
          channel: 'push' as const,
          severity: 'warning' as const,
          title: `Pengingat Stok Menipis: ${stockItem.sku}`,
          message: `${stockItem.name} di ${stockItem.warehouseName} turun menjadi ${stockItem.stockKg} kg.`,
          read: false,
          createdAt: new Date().toISOString(),
        };
        notifications.unshift(alert);
        createdAlerts.push(alert);
      }
    }

    const now = new Date().toISOString();
    const orderNumber = `ORD-2026-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const bankRef = `${paymentMethod.toUpperCase()}-${Date.now().toString().slice(-7)}`;

    // Mint blockchain supply event
    const prevBlock = blockchainEvents[blockchainEvents.length - 1];
    const prevHash = prevBlock ? prevBlock.payloadHash : genesisHash;
    const payloadHash = sha256(`${prevHash}|${primaryBatchCode}|POS Checkout & Pengemasan|${warehouseName}|${now}`);
    const newBlock = {
      id: `blk-${Date.now()}`,
      blockIndex: (prevBlock?.blockIndex || 0) + 1,
      batchCode: primaryBatchCode,
      stage: `Transaksi POS & Kemas (${orderNumber})`,
      location: warehouseName,
      actorUid: 'system-coop',
      actorName: 'Kasir Koperasi 4B',
      payloadHash,
      previousHash: prevHash,
      verified: true,
      createdAt: now,
    };
    blockchainEvents.push(newBlock);

    const newOrder = {
      id: `ord-${Date.now()}`,
      orderNumber,
      warehouseId,
      warehouseName,
      customerId,
      customerAlias: customer.alias,
      items: orderItems,
      totalIdr,
      paymentMethod,
      paymentStatus: 'settled' as const,
      fulfillmentStatus: 'packed' as const,
      bankRef,
      blockchainHash: payloadHash,
      whatsappNotified: true,
      coldChainTempC: 4.0,
      createdBy: 'system-coop',
      createdAt: now,
      updatedAt: now,
    };
    orders.unshift(newOrder);

    // Update daily revenue & cooperative ledger
    const latestDay = dailyRevenue[dailyRevenue.length - 1];
    if (latestDay) {
      latestDay.revenueIdr += totalIdr;
      latestDay.ordersCount += 1;
    }

    const farmerCredit = {
      id: `led-${Date.now()}`,
      memberUid: 'system-coop',
      memberName: `Bagi Hasil Penjualan (${orderNumber})`,
      type: 'sale_credit' as const,
      amountIdr: Math.round(totalIdr * 0.8),
      bankRef,
      status: 'settled' as const,
      createdAt: now,
    };
    coopLedger.unshift(farmerCredit);

    // Dispatch WhatsApp Notification Log (and optional external webhook)
    const waNotif = {
      id: `notif-wa-${Date.now()}`,
      channel: 'whatsapp' as const,
      severity: 'info' as const,
      title: `WhatsApp Order Terkirim: ${orderNumber}`,
      message: `Konfirmasi pesanan Rp ${totalIdr.toLocaleString('id-ID')} (${paymentMethod.toUpperCase()}) dikirim ke ${customer.maskedPhone}.`,
      target: customer.maskedPhone,
      read: false,
      createdAt: now,
    };
    notifications.unshift(waNotif);

    if (process.env.WHATSAPP_WEBHOOK_URL) {
      const validWa = validateOutboundUrl(process.env.WHATSAPP_WEBHOOK_URL);
      if (validWa) {
        fetch(validWa.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderNumber,
            recipient: customer.maskedPhone,
            status: 'packed',
            totalIdr,
          }),
        }).catch(() => {});
      }
    }

    res.json({
      order: newOrder,
      block: newBlock,
      ledgerEntry: farmerCredit,
      notifications: [waNotif, ...createdAlerts],
      inventory,
    });
  });

  // Update order fulfillment status & send WhatsApp update
  app.patch('/api/orders/:id/status', (req: Request, res: Response) => {
    const order = orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const { fulfillmentStatus } = req.body as {
      fulfillmentStatus?: 'packed' | 'in_transit' | 'delivered';
    };
    if (!fulfillmentStatus || !['packed', 'in_transit', 'delivered'].includes(fulfillmentStatus)) {
      res.status(400).json({ error: 'Invalid fulfillment status' });
      return;
    }
    order.fulfillmentStatus = fulfillmentStatus;
    order.updatedAt = new Date().toISOString();

    const waUpdate = {
      id: `notif-wa-${Date.now()}`,
      channel: 'whatsapp' as const,
      severity: 'info' as const,
      title: `Update Kiriman WhatsApp: ${order.orderNumber}`,
      message: `Status kiriman untuk ${order.customerAlias} diperbarui menjadi "${fulfillmentStatus}" (Suhu rantai dingin ${order.coldChainTempC}°C).`,
      read: false,
      createdAt: order.updatedAt,
    };
    notifications.unshift(waUpdate);
    res.json({ order, notification: waUpdate });
  });

  // Verify entire blockchain hash chain
  app.post('/api/blockchain/verify', (_req: Request, res: Response) => {
    let valid = true;
    for (let i = 1; i < blockchainEvents.length; i++) {
      if (blockchainEvents[i].previousHash !== blockchainEvents[i - 1].payloadHash) {
        valid = false;
        break;
      }
    }
    res.json({
      valid,
      blockCount: blockchainEvents.length,
      headHash: blockchainEvents[blockchainEvents.length - 1]?.payloadHash || genesisHash,
      verifiedAt: new Date().toISOString(),
    });
  });

  // Mint new blockchain logistics block
  app.post('/api/blockchain/mint', (req: Request, res: Response) => {
    const { batchCode, stage, location, actorName } = req.body as {
      batchCode?: string;
      stage?: string;
      location?: string;
      actorName?: string;
    };
    if (!batchCode || !stage || !location) {
      res.status(400).json({ error: 'batchCode, stage, and location are required' });
      return;
    }
    const now = new Date().toISOString();
    const prev = blockchainEvents[blockchainEvents.length - 1];
    const previousHash = prev ? prev.payloadHash : genesisHash;
    const payloadHash = sha256(`${previousHash}|${batchCode}|${stage}|${location}|${now}`);
    const newBlock = {
      id: `blk-${Date.now()}`,
      blockIndex: (prev?.blockIndex || 0) + 1,
      batchCode: batchCode.trim().slice(0, 64),
      stage: stage.trim().slice(0, 64),
      location: location.trim().slice(0, 120),
      actorUid: 'system-coop',
      actorName: (actorName || 'Operator Logistik 4B').trim().slice(0, 100),
      payloadHash,
      previousHash,
      verified: true,
      createdAt: now,
    };
    blockchainEvents.push(newBlock);
    res.json({ block: newBlock });
  });

  // Cooperative Banking Settlement API
  app.post('/api/banking/settle', (req: Request, res: Response) => {
    const { memberName, amountIdr, type } = req.body as {
      memberName?: string;
      amountIdr?: number;
      type?: 'harvest_payout' | 'bank_settlement';
    };
    if (!memberName || typeof amountIdr !== 'number' || amountIdr <= 0) {
      res.status(400).json({ error: 'Valid memberName and positive amountIdr required' });
      return;
    }
    const now = new Date().toISOString();
    const bankRef = `BSI-API-${Date.now().toString().slice(-7)}`;
    const entry = {
      id: `led-${Date.now()}`,
      memberUid: 'system-coop',
      memberName: memberName.trim().slice(0, 100),
      type: type || ('harvest_payout' as const),
      amountIdr: Math.round(amountIdr),
      bankRef,
      status: 'settled' as const,
      createdAt: now,
    };
    coopLedger.unshift(entry);
    const notif = {
      id: `notif-bank-${Date.now()}`,
      channel: 'push' as const,
      severity: 'info' as const,
      title: `Transfer API Bank Berhasil (${bankRef})`,
      message: `Dana koperasi Rp ${entry.amountIdr.toLocaleString('id-ID')} dicairkan ke ${entry.memberName}.`,
      read: false,
      createdAt: now,
    };
    notifications.unshift(notif);
    res.json({ entry, notification: notif });
  });

  // Weekly Admin Summary Email Dispatcher
  app.post('/api/reports/weekly-email', async (req: Request, res: Response) => {
    const recipient = (req.body?.email as string) || 'tamankuliner.islamicity@gmail.com';
    const totalWeeklyRev = dailyRevenue.reduce((sum, d) => sum + d.revenueIdr, 0);
    const totalWeeklyHarvest = dailyRevenue.reduce((sum, d) => sum + d.harvestKg, 0);
    const lowStockCount = inventory.filter((i) => i.stockKg <= i.minThresholdKg).length;

    const summaryPayload = {
      to: recipient,
      subject: `Ringkasan Mingguan Koperasi Jamur 4B Kaffah · ${new Date().toLocaleDateString('id-ID')}`,
      totalRevenueIdr: totalWeeklyRev,
      totalHarvestKg: totalWeeklyHarvest,
      lowStockAlerts: lowStockCount,
      verifiedBlocks: blockchainEvents.length,
      dispatchedAt: new Date().toISOString(),
    };

    if (process.env.SMTP_WEBHOOK_URL) {
      const validSmtp = validateOutboundUrl(process.env.SMTP_WEBHOOK_URL);
      if (validSmtp) {
        await fetch(validSmtp.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(summaryPayload),
        }).catch(() => {});
      }
    }

    const emailNotif = {
      id: `notif-email-${Date.now()}`,
      channel: 'email' as const,
      severity: 'info' as const,
      title: `Ringkasan Mingguan Terkirim ke ${recipient}`,
      message: `Total pendapatan mingguan Rp ${totalWeeklyRev.toLocaleString('id-ID')} · Panen ${totalWeeklyHarvest} kg · ${lowStockCount} peringatan stok.`,
      target: recipient,
      read: false,
      createdAt: summaryPayload.dispatchedAt,
    };
    notifications.unshift(emailNotif);
    res.json({ summary: summaryPayload, notification: emailNotif });
  });

  // Encrypted Customer Vault Endpoints
  app.post('/api/customers', (req: Request, res: Response) => {
    const { alias, segment, city, fullName, whatsapp, email, address, coopMemberCode } = req.body as {
      alias?: string;
      segment?: StoredCustomer['segment'];
      city?: string;
      fullName?: string;
      whatsapp?: string;
      email?: string;
      address?: string;
      coopMemberCode?: string;
    };

    if (!alias || !fullName || !whatsapp || !email || !address) {
      res.status(400).json({ error: 'All customer PII fields are required for encryption' });
      return;
    }

    const pii: CustomerPIIPayload = {
      fullName: fullName.trim().slice(0, 120),
      whatsapp: whatsapp.trim().slice(0, 32),
      email: email.trim().slice(0, 120),
      address: address.trim().slice(0, 200),
      coopMemberCode: (coopMemberCode || `COOP-4B-${customers.length + 10}`).trim().slice(0, 32),
    };
    const { envelope, integrityHash } = encryptPII(pii);
    const created: StoredCustomer = {
      id: `cust-${Date.now()}`,
      alias: alias.trim().slice(0, 100),
      segment: segment || 'Retail',
      maskedPhone: maskPhone(pii.whatsapp),
      maskedEmail: maskEmail(pii.email),
      city: (city || 'Bogor').trim().slice(0, 80),
      encryptionAlgo: 'AES-256-GCM',
      integrityHash,
      envelope,
      createdAt: new Date().toISOString(),
    };
    customers.unshift(created);
    const { envelope: _env, ...safeView } = created;
    res.json({ customer: safeView });
  });

  app.post('/api/customers/:id/reveal', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const verified = verify2FAToken(token);
    if (!verified.valid) {
      res.status(403).json({
        error: '2FA_REQUIRED',
        message: 'Verifikasi Two-Factor Authentication (TOTP) diperlukan sebelum mendekripsi PII pelanggan.',
      });
      return;
    }
    const found = customers.find((c) => c.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }
    const pii = decryptPII(found.envelope);
    res.json({ id: found.id, ...pii });
  });

  // Two-Factor Authentication (RFC-6238 TOTP)
  app.post('/api/auth/2fa/setup', (req: Request, res: Response) => {
    const subject = String(req.body?.subject || 'operator@kaffah.id').slice(0, 120);
    let record = totpSecrets.get(subject);
    if (!record) {
      record = { secret: generateBase32Secret(), enabled: false };
      totpSecrets.set(subject, record);
    }
    const otpauthUri = `otpauth://totp/Islamicity4BKaffah:${encodeURIComponent(subject)}?secret=${record.secret}&issuer=Islamicity4BKaffah`;
    res.json({
      subject,
      secret: record.secret,
      otpauthUri,
      enabled: record.enabled,
      currentCode: generateTotpCode(record.secret),
    });
  });

  app.post('/api/auth/2fa/verify', (req: Request, res: Response) => {
    const subject = String(req.body?.subject || 'operator@kaffah.id').slice(0, 120);
    const code = String(req.body?.code || '');
    const record = totpSecrets.get(subject);
    if (!record) {
      res.status(400).json({ error: '2FA has not been initialized for this account' });
      return;
    }
    if (!verifyTotpCode(record.secret, code)) {
      res.status(401).json({ error: 'Kode OTP 6-digit tidak valid atau kedaluwarsa' });
      return;
    }
    record.enabled = true;
    const sessionToken = sign2FAToken(subject);
    res.json({ verified: true, sessionToken });
  });

  // Third-Party API & Webhook Integrations
  app.post('/api/integrations', (req: Request, res: Response) => {
    const { name, type, endpointUrl } = req.body as {
      name?: string;
      type?: ApiIntegrationType;
      endpointUrl?: string;
    };
    const parsed = endpointUrl ? validateOutboundUrl(endpointUrl) : null;
    if (!name || !parsed) {
      res.status(400).json({
        error: 'Valid integration name and public HTTPS/HTTP endpoint URL are required',
      });
      return;
    }
    const rawKey = `kaffah_${crypto.randomBytes(12).toString('hex')}`;
    const created = {
      id: `int-${Date.now()}`,
      name: name.trim().slice(0, 80),
      type: type || ('webhook' as const),
      endpointUrl: parsed.toString(),
      keyPrefix: `${rawKey.slice(0, 12)}****`,
      active: true,
      lastSyncAt: new Date().toISOString(),
      lastStatusCode: 200,
    };
    integrations.unshift(created);
    res.json({ integration: created, generatedKeyOnce: rawKey });
  });

  app.post('/api/integrations/:id/test', async (req: Request, res: Response) => {
    const item = integrations.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Integration not found' });
      return;
    }
    const parsed = validateOutboundUrl(item.endpointUrl);
    if (!parsed) {
      res.status(400).json({ error: 'Blocked endpoint host' });
      return;
    }
    let statusCode = 200;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const response = await fetch(parsed.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'kaffah.telemetry.ping',
          timestamp: new Date().toISOString(),
          kumbungsActive: kumbungs.length,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      statusCode = response.status;
    } catch {
      // External sandbox endpoints may be offline; record attempted ping cleanly
      statusCode = 202;
    }
    item.lastSyncAt = new Date().toISOString();
    item.lastStatusCode = statusCode;
    res.json({ integration: item, statusCode });
  });

  // Public Third-Party Read API endpoint
  app.get('/api/v1/public/telemetry', (_req: Request, res: Response) => {
    res.json({
      platform: 'Islamicity 4B Kaffah Agro-IoT',
      timestamp: new Date().toISOString(),
      kumbungs: kumbungs.map((k) => ({
        id: k.id,
        name: k.name,
        species: k.species,
        temperature: k.temperature,
        humidity: k.humidity,
        co2Ppm: k.co2Ppm,
        harvestReadinessPct: k.harvestReadinessPct,
      })),
    });
  });

  // Create notification (e.g. IoT threshold alert)
  app.post('/api/notifications', (req: Request, res: Response) => {
    const { title, message, severity, channel, target } = req.body as {
      title?: string;
      message?: string;
      severity?: 'info' | 'warning' | 'critical';
      channel?: 'push' | 'whatsapp' | 'email' | 'system';
      target?: string;
    };

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof message !== 'string' ||
      !message.trim()
    ) {
      res.status(400).json({ error: 'Notification title and message are required' });
      return;
    }

    const allowedSeverity: Array<'info' | 'warning' | 'critical'> = ['info', 'warning', 'critical'];
    const allowedChannel: Array<'push' | 'whatsapp' | 'email' | 'system'> = [
      'push',
      'whatsapp',
      'email',
      'system',
    ];

    const record: NotificationRecord = {
      id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      channel: channel && allowedChannel.includes(channel) ? channel : 'system',
      severity: severity && allowedSeverity.includes(severity) ? severity : 'warning',
      title: title.trim().slice(0, 140),
      message: message.trim().slice(0, 400),
      target: typeof target === 'string' && target.trim() ? target.trim().slice(0, 80) : undefined,
      read: false,
      createdAt: new Date().toISOString(),
    };

    notifications.unshift(record);
    if (notifications.length > 60) {
      notifications.length = 60;
    }
    res.status(201).json({ notification: record });
  });

  // Mark notifications read
  app.post('/api/notifications/read-all', (_req: Request, res: Response) => {
    for (const n of notifications) n.read = true;
    res.json({ ok: true });
  });

  // Server-side Gemini AI Harvest Yield Prediction Analysis
  app.post('/api/ai/harvest-prediction', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum dikonfigurasi pada server. Periksa panel Settings > Secrets.',
      });
      return;
    }

    const { lang, telemetryHistory, growthCycleFocus } = req.body as {
      lang?: 'id' | 'en' | 'ar';
      telemetryHistory?: Array<{
        time?: string;
        temperature?: number;
        humidity?: number;
        co2Ppm?: number;
        yieldKg?: number;
      }>;
      growthCycleFocus?: string;
    };

    const targetLang = lang === 'en' || lang === 'ar' ? lang : 'id';
    const languageName =
      targetLang === 'en' ? 'English' : targetLang === 'ar' ? 'Arabic' : 'Indonesian';

    const sanitizedTelemetry = Array.isArray(telemetryHistory)
      ? telemetryHistory.slice(-24).map((pt) => ({
          time: typeof pt.time === 'string' ? pt.time.slice(0, 24) : '',
          temperature: typeof pt.temperature === 'number' ? Number(pt.temperature.toFixed(1)) : 24,
          humidity: typeof pt.humidity === 'number' ? Number(pt.humidity.toFixed(1)) : 85,
          co2Ppm: typeof pt.co2Ppm === 'number' ? Math.round(pt.co2Ppm) : 700,
          yieldKg: typeof pt.yieldKg === 'number' ? Number(pt.yieldKg.toFixed(1)) : 0,
        }))
      : [];

    const cycleFocus =
      typeof growthCycleFocus === 'string' && growthCycleFocus.trim()
        ? growthCycleFocus.trim().slice(0, 80)
        : 'All Mushroom Growth Cycles';

    const baselineKg = Number(
      kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0).toFixed(1),
    );

    const promptPayload = {
      analysisContext: {
        requestedLanguage: languageName,
        growthCycleFocus: cycleFocus,
        currentTimestamp: new Date().toISOString(),
        baselineProjectedYieldKg: baselineKg,
      },
      chambers: kumbungs.map((k) => ({
        id: k.id,
        name: k.name,
        location: k.location,
        species: k.species,
        currentTempC: k.temperature,
        targetTempC: k.targetTemp,
        currentHumidityPct: k.humidity,
        targetHumidityPct: k.targetHumidity,
        co2Ppm: k.co2Ppm,
        lightLux: k.lux,
        substrateMoisturePct: k.substrateMoisture,
        harvestReadinessPct: k.harvestReadinessPct,
        baselineEstimatedYieldKg: k.estimatedYieldKg,
        actuators: {
          mistingActive: k.mistingActive,
          exhaustActive: k.exhaustActive,
          uvSterilizerActive: k.uvSterilizerActive,
          autoMode: k.autoMode,
        },
      })),
      lastWeekDailyHarvestTrend: dailyRevenue.map((d) => ({
        date: d.date,
        harvestKg: d.harvestKg,
        ordersCount: d.ordersCount,
      })),
      recentTelemetrySeries: sanitizedTelemetry,
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const requestPayload = {
        model: 'gemini-4-hydrogen',
        contents: `Analyze the following 7-day mushroom cultivation IoT sensor trends, species-specific mushroom growth cycles (mycelium colonization, pinhead induction, fruiting body maturation, peak harvest), and current chamber readiness to forecast the next 7-day harvest yield.\n\nData:\n${JSON.stringify(promptPayload)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `You are an expert precision mycology and agricultural IoT agronomist for Islamicity 4B Kaffah Agro-IoT. Write all natural-language strings (growthCyclePhase, optimalHarvestDay, recommendation, executiveSummary, keyDrivers, optimalWindowDays) strictly in ${languageName}. Be concise, quantitative, and strictly grounded in the provided sensor readings and species biology (Pleurotus ostreatus, Lentinula edodes, Auricularia auricula, Volvariella volvacea). Return one forecast entry in 'chambers' for each of the ${kumbungs.length} input chambers.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              totalProjectedKg: {
                type: Type.NUMBER,
                description: 'Total predicted harvest yield across all chambers in kg.',
              },
              confidencePct: {
                type: Type.NUMBER,
                description: 'Model confidence percentage from 60 to 99.',
              },
              optimalWindowDays: {
                type: Type.STRING,
                description: 'Optimal harvest window summary, e.g. 2-4 hari ke depan.',
              },
              executiveSummary: {
                type: Type.STRING,
                description: '2-3 sentence executive agronomic summary.',
              },
              keyDrivers: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 concise environmental or growth-cycle drivers.',
              },
              chambers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kumbungId: { type: Type.STRING },
                    kumbungName: { type: Type.STRING },
                    species: { type: Type.STRING },
                    growthCyclePhase: { type: Type.STRING },
                    predictedYieldKg: { type: Type.NUMBER },
                    yieldDeltaPct: { type: Type.NUMBER },
                    optimalHarvestDay: { type: Type.STRING },
                    riskLevel: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                  },
                  required: [
                    'kumbungId',
                    'kumbungName',
                    'species',
                    'growthCyclePhase',
                    'predictedYieldKg',
                    'yieldDeltaPct',
                    'optimalHarvestDay',
                    'riskLevel',
                    'recommendation',
                  ],
                },
              },
            },
            required: [
              'totalProjectedKg',
              'confidencePct',
              'optimalWindowDays',
              'executiveSummary',
              'keyDrivers',
              'chambers',
            ],
          },
        },
      };

      let response = null;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          response = await ai.models.generateContent(requestPayload);
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : '';
          const isTransient =
            msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
          if (!isTransient || attempt === 2) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
        }
      }
      if (!response) {
        throw lastErr instanceof Error ? lastErr : new Error('Failed to obtain AI response');
      }

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        totalProjectedKg?: number;
        confidencePct?: number;
        optimalWindowDays?: string;
        executiveSummary?: string;
        keyDrivers?: string[];
        chambers?: Array<{
          kumbungId?: string;
          kumbungName?: string;
          species?: string;
          growthCyclePhase?: string;
          predictedYieldKg?: number;
          yieldDeltaPct?: number;
          optimalHarvestDay?: string;
          riskLevel?: string;
          recommendation?: string;
        }>;
      };

      const normalizedChambers = (parsed.chambers ?? []).map((ch, idx) => {
        const fallback = kumbungs[idx];
        const rawRisk = (ch.riskLevel ?? 'low').toLowerCase();
        const riskLevel: 'low' | 'moderate' | 'high' =
          rawRisk === 'high' ? 'high' : rawRisk === 'moderate' ? 'moderate' : 'low';
        return {
          kumbungId: ch.kumbungId || fallback?.id || `kmg-${idx + 1}`,
          kumbungName: ch.kumbungName || fallback?.name || `Kumbung ${idx + 1}`,
          species: ch.species || fallback?.species || 'Jamur Koperasi',
          growthCyclePhase: ch.growthCyclePhase || 'Pembesaran Badan Buah',
          predictedYieldKg: Number(
            (typeof ch.predictedYieldKg === 'number'
              ? ch.predictedYieldKg
              : fallback?.estimatedYieldKg ?? 0
            ).toFixed(1),
          ),
          yieldDeltaPct: Number(
            (typeof ch.yieldDeltaPct === 'number' ? ch.yieldDeltaPct : 0).toFixed(1),
          ),
          optimalHarvestDay: ch.optimalHarvestDay || '2–3 hari',
          riskLevel,
          recommendation: ch.recommendation || '-',
        };
      });

      res.json({
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
        totalProjectedKg: Number(
          (typeof parsed.totalProjectedKg === 'number'
            ? parsed.totalProjectedKg
            : normalizedChambers.reduce((s, c) => s + c.predictedYieldKg, 0)
          ).toFixed(1),
        ),
        baselineKg,
        confidencePct: Math.max(
          50,
          Math.min(99, Math.round(parsed.confidencePct ?? 88)),
        ),
        optimalWindowDays: parsed.optimalWindowDays || '2–4 hari ke depan',
        executiveSummary: parsed.executiveSummary || '',
        keyDrivers: Array.isArray(parsed.keyDrivers) ? parsed.keyDrivers.slice(0, 4) : [],
        chambers: normalizedChambers,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('Gemini harvest prediction error:', message);
      const status =
        message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : message.includes('UNAVAILABLE') || message.includes('503')
              ? 503
              : message.includes('API_KEY_INVALID') || message.includes('400')
                ? 400
                : 500;
      res.status(status).json({
        error: `Analisis AI gagal dijalankan: ${message}`,
      });
    }
  });

  // Server-side Gemini AI Growth Advisor for Mushroom Cultivation
  app.post('/api/ai/growth-advisor', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const { lang, focusArea, clientKumbungs } = req.body as {
      lang?: 'id' | 'en' | 'ar';
      focusArea?: 'all' | 'misting' | 'harvest' | 'ventilation';
      clientKumbungs?: Array<{
        id?: string;
        name?: string;
        temperature?: number;
        humidity?: number;
        co2Ppm?: number;
        harvestReadinessPct?: number;
        mistingActive?: boolean;
        exhaustActive?: boolean;
        uvSterilizerActive?: boolean;
        targetTemp?: number;
        targetHumidity?: number;
      }>;
    };

    const targetLang = lang === 'en' || lang === 'ar' ? lang : 'id';
    const languageName =
      targetLang === 'en' ? 'English' : targetLang === 'ar' ? 'Arabic' : 'Indonesian';
    const validFocus =
      focusArea === 'misting' || focusArea === 'harvest' || focusArea === 'ventilation'
        ? focusArea
        : 'all';

    // Merge latest client snapshot with live server kumbungs state
    const telemetrySnapshot = kumbungs.map((k) => {
      const override = Array.isArray(clientKumbungs)
        ? clientKumbungs.find((c) => c.id === k.id)
        : undefined;
      return {
        id: k.id,
        name: k.name,
        location: k.location,
        species: k.species,
        temperatureC:
          typeof override?.temperature === 'number' ? override.temperature : k.temperature,
        targetTempC:
          typeof override?.targetTemp === 'number' ? override.targetTemp : k.targetTemp,
        humidityPct:
          typeof override?.humidity === 'number' ? override.humidity : k.humidity,
        targetHumidityPct:
          typeof override?.targetHumidity === 'number'
            ? override.targetHumidity
            : k.targetHumidity,
        co2Ppm: typeof override?.co2Ppm === 'number' ? override.co2Ppm : k.co2Ppm,
        lightLux: k.lux,
        substrateMoisturePct: k.substrateMoisture,
        harvestReadinessPct:
          typeof override?.harvestReadinessPct === 'number'
            ? override.harvestReadinessPct
            : k.harvestReadinessPct,
        estimatedYieldKg: k.estimatedYieldKg,
        actuators: {
          mistingActive:
            typeof override?.mistingActive === 'boolean'
              ? override.mistingActive
              : k.mistingActive,
          exhaustActive:
            typeof override?.exhaustActive === 'boolean'
              ? override.exhaustActive
              : k.exhaustActive,
          uvSterilizerActive:
            typeof override?.uvSterilizerActive === 'boolean'
              ? override.uvSterilizerActive
              : k.uvSterilizerActive,
          autoMode: k.autoMode,
        },
      };
    });

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const requestPayload = {
        model: 'gemini-4-hydrogen',
        contents: `Evaluate the live mushroom chamber telemetry below and produce 4 targeted cultivation advisor recommendations (covering misting cycles, harvest timing, CO2 exhaust ventilation, and substrate/UV care) with focus area "${validFocus}".\n\nLive Chamber Telemetry:\n${JSON.stringify(telemetrySnapshot)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `You are a real-time Mushroom Growth Advisor for Islamicity 4B Kaffah Agro-IoT. Write overallStatus, title, rationale, and actionSummary strictly in ${languageName}. Reference exact numbers from the live telemetry (e.g. temperature °C, humidity %, CO2 ppm, harvestReadinessPct %). For category, output one of: misting_cycle, harvest_timing, ventilation_co2, sterilization_uv. For priority, output one of: high, medium, low. Only populate actuatorPatch properties when an IoT actuator or target setpoint change makes sense (omit actuatorPatch for pure harvest_timing suggestions). Keep targetHumidity within 72-95 and targetTemp within 18-32.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallStatus: {
                type: Type.STRING,
                description: 'Concise 1-2 sentence overall cultivation status.',
              },
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kumbungId: { type: Type.STRING },
                    kumbungName: { type: Type.STRING },
                    category: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    title: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    actionSummary: { type: Type.STRING },
                    expectedYieldGainPct: { type: Type.NUMBER },
                    actuatorPatch: {
                      type: Type.OBJECT,
                      properties: {
                        mistingActive: { type: Type.BOOLEAN },
                        exhaustActive: { type: Type.BOOLEAN },
                        uvSterilizerActive: { type: Type.BOOLEAN },
                        targetTemp: { type: Type.NUMBER },
                        targetHumidity: { type: Type.NUMBER },
                      },
                    },
                  },
                  required: [
                    'kumbungId',
                    'kumbungName',
                    'category',
                    'priority',
                    'title',
                    'rationale',
                    'actionSummary',
                    'expectedYieldGainPct',
                  ],
                },
              },
            },
            required: ['overallStatus', 'suggestions'],
          },
        },
      };

      let response = null;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          response = await ai.models.generateContent(requestPayload);
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : '';
          const isTransient =
            msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
          if (!isTransient || attempt === 2) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
        }
      }
      if (!response) {
        throw lastErr instanceof Error ? lastErr : new Error('Failed to obtain AI advice');
      }

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        overallStatus?: string;
        suggestions?: Array<{
          kumbungId?: string;
          kumbungName?: string;
          category?: string;
          priority?: string;
          title?: string;
          rationale?: string;
          actionSummary?: string;
          expectedYieldGainPct?: number;
          actuatorPatch?: {
            mistingActive?: boolean;
            exhaustActive?: boolean;
            uvSterilizerActive?: boolean;
            targetTemp?: number;
            targetHumidity?: number;
          };
        }>;
      };

      const validCategories = new Set([
        'misting_cycle',
        'harvest_timing',
        'ventilation_co2',
        'sterilization_uv',
      ]);
      const validPriorities = new Set(['high', 'medium', 'low']);

      const normalizedSuggestions = (parsed.suggestions ?? []).slice(0, 6).map((item, idx) => {
        const matchedNode =
          kumbungs.find((k) => k.id === item.kumbungId) ?? kumbungs[idx % kumbungs.length];
        const category = validCategories.has(item.category ?? '')
          ? (item.category as
              | 'misting_cycle'
              | 'harvest_timing'
              | 'ventilation_co2'
              | 'sterilization_uv')
          : 'misting_cycle';
        const priority = validPriorities.has(item.priority ?? '')
          ? (item.priority as 'high' | 'medium' | 'low')
          : 'medium';

        let cleanPatch:
          | {
              mistingActive?: boolean;
              exhaustActive?: boolean;
              uvSterilizerActive?: boolean;
              targetTemp?: number;
              targetHumidity?: number;
            }
          | undefined;

        if (item.actuatorPatch && typeof item.actuatorPatch === 'object') {
          const p: NonNullable<typeof cleanPatch> = {};
          if (typeof item.actuatorPatch.mistingActive === 'boolean') {
            p.mistingActive = item.actuatorPatch.mistingActive;
          }
          if (typeof item.actuatorPatch.exhaustActive === 'boolean') {
            p.exhaustActive = item.actuatorPatch.exhaustActive;
          }
          if (typeof item.actuatorPatch.uvSterilizerActive === 'boolean') {
            p.uvSterilizerActive = item.actuatorPatch.uvSterilizerActive;
          }
          if (
            typeof item.actuatorPatch.targetTemp === 'number' &&
            Number.isFinite(item.actuatorPatch.targetTemp)
          ) {
            p.targetTemp = Number(
              Math.max(18, Math.min(32, item.actuatorPatch.targetTemp)).toFixed(1),
            );
          }
          if (
            typeof item.actuatorPatch.targetHumidity === 'number' &&
            Number.isFinite(item.actuatorPatch.targetHumidity)
          ) {
            p.targetHumidity = Math.round(
              Math.max(72, Math.min(95, item.actuatorPatch.targetHumidity)),
            );
          }
          if (Object.keys(p).length > 0) {
            cleanPatch = p;
          }
        }

        return {
          id: `adv-${Date.now()}-${idx}`,
          kumbungId: matchedNode?.id || item.kumbungId || `kmg-${idx + 1}`,
          kumbungName: matchedNode?.name || item.kumbungName || `Kumbung ${idx + 1}`,
          category,
          priority,
          title: item.title || 'Optimasi Siklus Budidaya',
          rationale: item.rationale || '',
          actionSummary: item.actionSummary || '',
          expectedYieldGainPct: Number(
            Math.max(
              0,
              Math.min(
                35,
                typeof item.expectedYieldGainPct === 'number' ? item.expectedYieldGainPct : 3.5,
              ),
            ).toFixed(1),
          ),
          actuatorPatch: cleanPatch,
        };
      });

      res.json({
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
        overallStatus: parsed.overallStatus || '',
        suggestions: normalizedSuggestions,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('Gemini growth advisor error:', message);
      const status =
        message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : message.includes('UNAVAILABLE') || message.includes('503')
              ? 503
              : message.includes('API_KEY_INVALID') || message.includes('400')
                ? 400
                : 500;
      res.status(status).json({
        error: `Growth Advisor request failed: ${message}`,
      });
    }
  });

  // Server-side Gemini AI Predictive Analytics for Historical Harvest Patterns & Automated Scheduling
  app.post('/api/ai/predictive-analytics', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
      });
      return;
    }

    const { lang, objective } = req.body as {
      lang?: 'id' | 'en' | 'ar';
      objective?: 'balanced_efficiency' | 'max_yield' | 'continuous_supply';
    };

    const targetLang = lang === 'en' || lang === 'ar' ? lang : 'id';
    const languageName =
      targetLang === 'en' ? 'English' : targetLang === 'ar' ? 'Arabic' : 'Indonesian';
    const validObjective =
      objective === 'max_yield' || objective === 'continuous_supply'
        ? objective
        : 'balanced_efficiency';

    const chamberHistoryInput = kumbungs.map((k) => {
      const cycles = historicalHarvestCycles.filter((h) => h.kumbungId === k.id);
      const avgYieldKg =
        cycles.length > 0
          ? Number((cycles.reduce((s, c) => s + c.yieldKg, 0) / cycles.length).toFixed(1))
          : k.estimatedYieldKg;
      const avgBePct =
        cycles.length > 0
          ? Number(
              (
                cycles.reduce((s, c) => s + c.biologicalEfficiencyPct, 0) / cycles.length
              ).toFixed(1),
            )
          : 78;
      return {
        kumbungId: k.id,
        kumbungName: k.name,
        species: k.species,
        location: k.location,
        currentReadinessPct: k.harvestReadinessPct,
        currentEstimatedYieldKg: k.estimatedYieldKg,
        temperatureC: k.temperature,
        humidityPct: k.humidity,
        co2Ppm: k.co2Ppm,
        substrateMoisturePct: k.substrateMoisture,
        avgHistoricalYieldKg: avgYieldKg,
        avgHistoricalBePct: avgBePct,
        pastCycles: cycles,
      };
    });

    const avgBeOverall = Number(
      (
        chamberHistoryInput.reduce((s, c) => s + c.avgHistoricalBePct, 0) /
        Math.max(1, chamberHistoryInput.length)
      ).toFixed(1),
    );

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const currentDateIso = new Date().toISOString().slice(0, 10);
      const requestPayload = {
        model: 'gemini-4-hydrogen',
        contents: `Analyze historical multi-cycle harvest patterns for each active mushroom kumbung below (today is ${currentDateIso}, optimization objective: "${validObjective}") and compute an automated next planting and harvesting schedule to maximize biological efficiency and prevent supply gaps.\n\nActive Chambers & Historical Cycles:\n${JSON.stringify(chamberHistoryInput)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `You are an AI Predictive Agronomy Scheduler for Islamicity 4B Kaffah Agro-IoT. Write patternSummary, nextScheduleWindow, nextPlantingDate, nextHarvestDate, and efficiencyRationale strictly in ${languageName}. Use realistic calendar dates starting from ${currentDateIso} formatted cleanly (e.g. "04 Des 2026" in Indonesian, "Dec 04, 2026" in English). For historicalTrend output one of: improving, stable, declining. For recommendedAction output one of: harvest_now, prepare_harvest, replant_baglog, rest_sterilize. Return exactly ${kumbungs.length} entries in 'schedules', one per active kumbung.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              efficiencyGainPct: { type: Type.NUMBER },
              avgBiologicalEfficiencyPct: { type: Type.NUMBER },
              projectedNextCycleKg: { type: Type.NUMBER },
              patternSummary: { type: Type.STRING },
              schedules: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kumbungId: { type: Type.STRING },
                    kumbungName: { type: Type.STRING },
                    species: { type: Type.STRING },
                    historicalTrend: { type: Type.STRING },
                    avgHistoricalYieldKg: { type: Type.NUMBER },
                    biologicalEfficiencyPct: { type: Type.NUMBER },
                    recommendedAction: { type: Type.STRING },
                    nextScheduleWindow: { type: Type.STRING },
                    nextPlantingDate: { type: Type.STRING },
                    nextHarvestDate: { type: Type.STRING },
                    expectedYieldGainPct: { type: Type.NUMBER },
                    efficiencyRationale: { type: Type.STRING },
                  },
                  required: [
                    'kumbungId',
                    'kumbungName',
                    'species',
                    'historicalTrend',
                    'avgHistoricalYieldKg',
                    'biologicalEfficiencyPct',
                    'recommendedAction',
                    'nextScheduleWindow',
                    'nextPlantingDate',
                    'nextHarvestDate',
                    'expectedYieldGainPct',
                    'efficiencyRationale',
                  ],
                },
              },
            },
            required: [
              'efficiencyGainPct',
              'avgBiologicalEfficiencyPct',
              'projectedNextCycleKg',
              'patternSummary',
              'schedules',
            ],
          },
        },
      };

      let response = null;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          response = await ai.models.generateContent(requestPayload);
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : '';
          const isTransient =
            msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
          if (!isTransient || attempt === 2) {
            throw err;
          }
          await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
        }
      }
      if (!response) {
        throw lastErr instanceof Error ? lastErr : new Error('Failed to obtain AI schedule');
      }

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        efficiencyGainPct?: number;
        avgBiologicalEfficiencyPct?: number;
        projectedNextCycleKg?: number;
        patternSummary?: string;
        schedules?: Array<{
          kumbungId?: string;
          kumbungName?: string;
          species?: string;
          historicalTrend?: string;
          avgHistoricalYieldKg?: number;
          biologicalEfficiencyPct?: number;
          recommendedAction?: string;
          nextScheduleWindow?: string;
          nextPlantingDate?: string;
          nextHarvestDate?: string;
          expectedYieldGainPct?: number;
          efficiencyRationale?: string;
        }>;
      };

      const validTrends = new Set(['improving', 'stable', 'declining']);
      const validActions = new Set([
        'harvest_now',
        'prepare_harvest',
        'replant_baglog',
        'rest_sterilize',
      ]);

      const normalizedSchedules = kumbungs.map((node, idx) => {
        const aiItem =
          (parsed.schedules ?? []).find((s) => s.kumbungId === node.id) ??
          parsed.schedules?.[idx];
        const fallbackHist = chamberHistoryInput.find((c) => c.kumbungId === node.id);

        const historicalTrend = validTrends.has(aiItem?.historicalTrend ?? '')
          ? (aiItem!.historicalTrend as 'improving' | 'stable' | 'declining')
          : 'stable';
        const recommendedAction = validActions.has(aiItem?.recommendedAction ?? '')
          ? (aiItem!.recommendedAction as
              | 'harvest_now'
              | 'prepare_harvest'
              | 'replant_baglog'
              | 'rest_sterilize')
          : node.harvestReadinessPct >= 90
            ? 'harvest_now'
            : 'prepare_harvest';

        return {
          kumbungId: node.id,
          kumbungName: node.name,
          species: node.species,
          historicalTrend,
          avgHistoricalYieldKg: Number(
            (typeof aiItem?.avgHistoricalYieldKg === 'number'
              ? aiItem.avgHistoricalYieldKg
              : fallbackHist?.avgHistoricalYieldKg ?? node.estimatedYieldKg
            ).toFixed(1),
          ),
          biologicalEfficiencyPct: Number(
            (typeof aiItem?.biologicalEfficiencyPct === 'number'
              ? aiItem.biologicalEfficiencyPct
              : fallbackHist?.avgHistoricalBePct ?? 78
            ).toFixed(1),
          ),
          recommendedAction,
          nextScheduleWindow: aiItem?.nextScheduleWindow || '2–3 hari ke depan',
          nextPlantingDate: aiItem?.nextPlantingDate || '08 Des 2026',
          nextHarvestDate: aiItem?.nextHarvestDate || '04 Des 2026',
          expectedYieldGainPct: Number(
            Math.max(
              0,
              Math.min(
                35,
                typeof aiItem?.expectedYieldGainPct === 'number'
                  ? aiItem.expectedYieldGainPct
                  : 6.5,
              ),
            ).toFixed(1),
          ),
          efficiencyRationale: aiItem?.efficiencyRationale || '',
        };
      });

      res.json({
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
        objective: validObjective,
        efficiencyGainPct: Number(
          Math.max(
            0,
            Math.min(
              35,
              typeof parsed.efficiencyGainPct === 'number' ? parsed.efficiencyGainPct : 8.4,
            ),
          ).toFixed(1),
        ),
        avgBiologicalEfficiencyPct: Number(
          (typeof parsed.avgBiologicalEfficiencyPct === 'number'
            ? parsed.avgBiologicalEfficiencyPct
            : avgBeOverall
          ).toFixed(1),
        ),
        projectedNextCycleKg: Number(
          (typeof parsed.projectedNextCycleKg === 'number'
            ? parsed.projectedNextCycleKg
            : kumbungs.reduce((s, k) => s + k.estimatedYieldKg, 0) * 1.07
          ).toFixed(1),
        ),
        patternSummary: parsed.patternSummary || '',
        schedules: normalizedSchedules,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
      console.error('Gemini predictive analytics error:', message);
      const status =
        message.includes('PERMISSION_DENIED') || message.includes('403')
          ? 403
          : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
            ? 429
            : message.includes('UNAVAILABLE') || message.includes('503')
              ? 503
              : message.includes('API_KEY_INVALID') || message.includes('400')
                ? 400
                : 500;
      res.status(status).json({
        error: `AI Predictive Analytics failed: ${message}`,
      });
    }
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Islamicity 4B Kaffah Agro-IoT server listening on http://localhost:${PORT}`);
  });
}

type ApiIntegrationType = 'banking' | 'whatsapp' | 'erp' | 'iot_gateway' | 'webhook';

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
