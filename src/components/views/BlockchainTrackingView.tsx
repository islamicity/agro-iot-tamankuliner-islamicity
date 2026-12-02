import React, { useState } from 'react';
import { CheckCircle2, PackageCheck, Plus, ShieldCheck, Truck } from 'lucide-react';
import { BlockchainEvent, Language, PosOrder } from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import { ExportToolbar } from '../ExportToolbar';

interface BlockchainTrackingViewProps {
  lang: Language;
  events: BlockchainEvent[];
  orders: PosOrder[];
  searchQuery: string;
  onVerifyChain: () => Promise<{ valid: boolean; blockCount: number; headHash: string } | null>;
  onMintBlock: (payload: {
    batchCode: string;
    stage: string;
    location: string;
    actorName: string;
  }) => Promise<void>;
  onUpdateOrderStatus: (
    orderId: string,
    fulfillmentStatus: 'packed' | 'in_transit' | 'delivered',
  ) => Promise<void>;
}

export const BlockchainTrackingView: React.FC<BlockchainTrackingViewProps> = ({
  lang,
  events,
  orders,
  searchQuery,
  onVerifyChain,
  onMintBlock,
  onUpdateOrderStatus,
}) => {
  const t = TRANSLATIONS[lang];
  const [trackingInput, setTrackingInput] = useState(orders[0]?.orderNumber || 'ORD-2026-0891');
  const [verifyResult, setVerifyResult] = useState<{
    valid: boolean;
    blockCount: number;
    headHash: string;
  } | null>(null);

  const [batchCode, setBatchCode] = useState('BATCH-2612-T01');
  const [stage, setStage] = useState('Inspeksi Kualitas & Pengemasan');
  const [location, setLocation] = useState('Gudang Pusat Bogor');
  const [actorName, setActorName] = useState('Tim QC Koperasi 4B');

  const trackedOrder =
    orders.find(
      (o) =>
        o.orderNumber.toLowerCase() === trackingInput.trim().toLowerCase() ||
        o.blockchainHash.toLowerCase().includes(trackingInput.trim().toLowerCase()),
    ) || orders[0];

  const filteredEvents = events.filter(
    (e) =>
      e.batchCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.stage.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.location.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleVerify = async () => {
    const res = await onVerifyChain();
    if (res) setVerifyResult(res);
  };

  const handleMint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCode.trim() || !stage.trim() || !location.trim()) return;
    await onMintBlock({ batchCode, stage, location, actorName });
  };

  const exportRows = filteredEvents.map((ev) => ({
    blok: ev.blockIndex,
    batch: ev.batchCode,
    tahap: ev.stage,
    lokasi: ev.location,
    aktor: ev.actorName,
    hash: ev.payloadHash,
    waktu: ev.createdAt,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.blockchain.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.blockchain.lead}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleVerify()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t.blockchain.verifyChain}</span>
          </button>
          <ExportToolbar
            lang={lang}
            filename="kaffah_blockchain_logistik"
            title="Jejak Audit Logistik Blockchain 4B Kaffah"
            subtitle="Transparansi Lahan ke Pembeli"
            columns={[
              { header: 'Blok #', key: 'blok' },
              { header: 'Batch', key: 'batch' },
              { header: 'Tahapan', key: 'tahap' },
              { header: 'Lokasi', key: 'lokasi' },
              { header: 'Aktor', key: 'aktor' },
              { header: 'Hash SHA-256', key: 'hash' },
              { header: 'Timestamp', key: 'waktu' },
            ]}
            rows={exportRows}
          />
        </div>
      </div>

      {verifyResult && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <span className="inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            Integritas Rantai Blok Terverifikasi ({verifyResult.blockCount} Blok Berantai SHA-256)
          </span>
          <span className="font-mono text-slate-600 dark:text-slate-300 truncate max-w-md">
            Head Hash: {verifyResult.headHash}
          </span>
        </div>
      )}

      {/* End-Buyer Shipment Tracking Dashboard */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.blockchain.buyerTrackerTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Transparansi real-time suhu rantai dingin, status WhatsApp, dan bukti blok hash untuk pembeli akhir.
            </p>
          </div>
          <input
            type="text"
            value={trackingInput}
            onChange={(e) => setTrackingInput(e.target.value)}
            placeholder={t.blockchain.trackPlaceholder}
            className="w-full md:w-80 px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
        </div>

        {trackedOrder ? (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                  {trackedOrder.orderNumber} · {trackedOrder.customerAlias}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Asal: {trackedOrder.warehouseName} · Suhu Rantai Dingin:{' '}
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">
                    {trackedOrder.coldChainTempC}°C
                  </span>{' '}
                  · Ref Bank: <span className="font-mono">{trackedOrder.bankRef}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(['packed', 'in_transit', 'delivered'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void onUpdateOrderStatus(trackedOrder.id, st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      trackedOrder.fulfillmentStatus === st
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-[#0B1116] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st === 'packed' ? 'Dikemas' : st === 'in_transit' ? 'Dikirim' : 'Diterima'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800/70">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <PackageCheck className="w-4 h-4" />
                  1. Panen & Pengemasan
                </span>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {trackedOrder.items.map((i) => `${i.name} (${i.qtyKg} kg)`).join(', ')}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800/70">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    trackedOrder.fulfillmentStatus === 'in_transit' ||
                    trackedOrder.fulfillmentStatus === 'delivered'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  2. Logistik Rantai Dingin
                </span>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Notifikasi WhatsApp: {trackedOrder.whatsappNotified ? 'Terkirim Otomatis' : 'Menunggu'}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800/70">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    trackedOrder.fulfillmentStatus === 'delivered'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  3. Bukti Blockchain Pembeli
                </span>
                <p className="mt-1 text-[11px] font-mono text-slate-500 truncate">
                  {trackedOrder.blockchainHash}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Mint New Supply Block + Ledger Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => void handleMint(e)}
          className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-3"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.blockchain.mintEvent}
          </h2>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Kode Batch</label>
            <input
              type="text"
              value={batchCode}
              onChange={(e) => setBatchCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Tahap Rantai Pasok</label>
            <input
              type="text"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Lokasi Fasilitas</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Petugas Pencatat</label>
            <input
              type="text"
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.blockchain.mintEvent}</span>
          </button>
        </form>

        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Blok</th>
                  <th className="py-3 px-3 font-medium">Batch & Tahap</th>
                  <th className="py-3 px-3 font-medium">Lokasi & Aktor</th>
                  <th className="py-3 px-4 font-medium">Hash SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {filteredEvents
                  .slice()
                  .reverse()
                  .map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        #{ev.blockIndex}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {ev.stage}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">{ev.batchCode}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        <p>{ev.location}</p>
                        <p className="text-[11px] text-slate-400">{ev.actorName}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 max-w-[200px] truncate">
                        {ev.payloadHash}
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
