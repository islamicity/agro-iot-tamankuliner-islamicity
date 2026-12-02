import React, { useState } from 'react';
import { KeyRound, Lock, Plus, RefreshCw, ShieldCheck, Unlock, Webhook } from 'lucide-react';
import {
  ApiIntegration,
  DecryptedCustomerPII,
  EncryptedCustomerRecord,
  Language,
  UserRole,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';

interface VaultApiSecurityViewProps {
  lang: Language;
  customers: EncryptedCustomerRecord[];
  integrations: ApiIntegration[];
  role: UserRole;
  userEmail: string;
  twoFactorToken: string | null;
  onChangeRole: (role: UserRole) => void;
  onAddCustomer: (payload: {
    alias: string;
    segment: EncryptedCustomerRecord['segment'];
    city: string;
    fullName: string;
    whatsapp: string;
    email: string;
    address: string;
  }) => Promise<void>;
  onRevealCustomer: (id: string) => Promise<DecryptedCustomerPII | null>;
  onSetup2FA: () => Promise<{
    secret: string;
    otpauthUri: string;
    enabled: boolean;
    currentCode: string;
  } | null>;
  onVerify2FA: (code: string) => Promise<boolean>;
  onAddIntegration: (payload: {
    name: string;
    type: ApiIntegration['type'];
    endpointUrl: string;
  }) => Promise<string | null>;
  onTestIntegration: (id: string) => Promise<void>;
}

export const VaultApiSecurityView: React.FC<VaultApiSecurityViewProps> = ({
  lang,
  customers,
  integrations,
  role,
  userEmail,
  twoFactorToken,
  onChangeRole,
  onAddCustomer,
  onRevealCustomer,
  onSetup2FA,
  onVerify2FA,
  onAddIntegration,
  onTestIntegration,
}) => {
  const t = TRANSLATIONS[lang];

  // Encrypted customer form
  const [alias, setAlias] = useState('');
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bogor');
  const [decryptedMap, setDecryptedMap] = useState<Record<string, DecryptedCustomerPII>>({});
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);

  // 2FA TOTP state
  const [totpInfo, setTotpInfo] = useState<{
    secret: string;
    otpauthUri: string;
    enabled: boolean;
    currentCode: string;
  } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpFeedback, setOtpFeedback] = useState<string | null>(null);

  // Third-party API integration form
  const [intName, setIntName] = useState('');
  const [intType, setIntType] = useState<ApiIntegration['type']>('webhook');
  const [intUrl, setIntUrl] = useState('https://hooks.example.com/kaffah');
  const [generatedApiKey, setGeneratedApiKey] = useState<string | null>(null);

  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alias || !fullName || !whatsapp || !email || !address) return;
    await onAddCustomer({
      alias,
      segment: 'Resto & Culinary',
      city,
      fullName,
      whatsapp,
      email,
      address,
    });
    setAlias('');
    setFullName('');
    setWhatsapp('');
    setEmail('');
    setAddress('');
  };

  const handleReveal = async (id: string) => {
    const res = await onRevealCustomer(id);
    if (!res) {
      setVaultNotice('Verifikasi 2FA TOTP terlebih dahulu di panel sebelah kanan untuk mendekripsi PII.');
      setTimeout(() => setVaultNotice(null), 5000);
      return;
    }
    setDecryptedMap((prev) => ({ ...prev, [id]: res }));
  };

  const handleStart2FA = async () => {
    const res = await onSetup2FA();
    if (res) {
      setTotpInfo(res);
      setOtpInput(res.currentCode);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onVerify2FA(otpInput);
    setOtpFeedback(
      ok
        ? 'Autentikasi Dua Faktor (2FA) berhasil diverifikasi. Dekripsi brankas dibuka untuk sesi ini.'
        : 'Kode OTP tidak valid. Periksa kembali kode 6 digit Anda.',
    );
  };

  const handleCreateIntegration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intName.trim() || !intUrl.trim()) return;
    const rawKey = await onAddIntegration({ name: intName, type: intType, endpointUrl: intUrl });
    if (rawKey) {
      setGeneratedApiKey(rawKey);
      setIntName('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t.security.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.security.lead}</p>
      </div>

      {/* RBAC Role Switcher + 2FA TOTP */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-500" />
              <span>{t.security.twoFactorTitle}</span>
            </h2>
            <span
              className={`text-xs font-medium ${
                twoFactorToken ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'
              }`}
            >
              {twoFactorToken ? '2FA Terverifikasi' : 'Belum Verifikasi'}
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Akun aktif: <span className="font-mono text-slate-800 dark:text-slate-200">{userEmail}</span>
          </p>

          <div>
            <label className="block text-xs text-slate-500 mb-1.5">
              {t.security.rbacRole} (RBAC Workspace)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['admin', 'farmer', 'cashier', 'buyer'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeRole(r)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border capitalize transition-colors ${
                    role === r
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 dark:bg-[#0B1116] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
            <button
              type="button"
              onClick={() => void handleStart2FA()}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Buat / Muat Kunci TOTP 2FA
            </button>

            {totpInfo && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <p className="text-slate-500">Secret Base32 (Authenticator App):</p>
                <p className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 break-all">
                  {totpInfo.secret}
                </p>
                <p className="text-[11px] text-slate-500">
                  Kode TOTP Aktif Saat Ini: <strong className="font-mono">{totpInfo.currentCode}</strong>
                </p>
              </div>
            )}

            <form onSubmit={(e) => void handleVerifyOtp(e)} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Kode OTP 6-digit"
                className="flex-1 px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 whitespace-nowrap"
              >
                {t.actions.verify2FA}
              </button>
            </form>

            {otpFeedback && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {otpFeedback}
              </p>
            )}
          </div>
        </div>

        {/* Encrypted Customer Database */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-500" />
              <span>{t.security.vaultTitle}</span>
            </h2>
            <span className="text-xs font-mono text-slate-500">{customers.length} rekaman</span>
          </div>

          {vaultNotice && (
            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">{vaultNotice}</p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Entitas</th>
                  <th className="py-2 px-3 font-medium">Data Terenkripsi</th>
                  <th className="py-2 px-3 font-medium">Hash Integritas</th>
                  <th className="py-2 pl-3 text-right font-medium">Dekripsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {customers.map((c) => {
                  const revealed = decryptedMap[c.id];
                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{c.alias}</p>
                        <p className="text-[11px] text-slate-400">
                          {c.segment} · {c.city}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {revealed ? (
                          <div className="space-y-0.5 text-emerald-600 dark:text-emerald-400">
                            <p>{revealed.fullName}</p>
                            <p>{revealed.whatsapp} · {revealed.email}</p>
                            <p>{revealed.address}</p>
                          </div>
                        ) : (
                          <div>
                            <p>{c.maskedPhone}</p>
                            <p className="text-slate-400">{c.maskedEmail}</p>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400 max-w-[140px] truncate">
                        {c.integrityHash}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleReveal(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          {revealed ? (
                            <>
                              <ShieldCheck className="w-3 h-3 text-emerald-500" />
                              <span>Terbuka</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3" />
                              <span>{t.security.revealPii}</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={(e) => void handleCustomerSubmit(e)}
            className="pt-4 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            <input
              type="text"
              placeholder="Alias Pelanggan / Toko"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              placeholder="Nama Lengkap"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              placeholder="WhatsApp (+62...)"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              placeholder="Alamat Lengkap"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.security.addCustomer}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Third-Party API & Webhook Console */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Webhook className="w-4 h-4 text-emerald-500" />
            <span>{t.security.apiTitle}</span>
          </h2>
          <span className="text-xs font-mono text-slate-500">
            Endpoint Publik: GET /api/v1/public/telemetry
          </span>
        </div>

        <form onSubmit={(e) => void handleCreateIntegration(e)} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Nama Integrasi (mis. ERP Gudang)"
            value={intName}
            onChange={(e) => setIntName(e.target.value)}
            className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
          />
          <select
            value={intType}
            onChange={(e) => setIntType(e.target.value as ApiIntegration['type'])}
            className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
          >
            <option value="webhook">Outbound Webhook</option>
            <option value="banking">Banking OpenAPI</option>
            <option value="whatsapp">WhatsApp Gateway</option>
            <option value="erp">ERP / Accounting</option>
            <option value="iot_gateway">IoT MQTT Bridge</option>
          </select>
          <input
            type="url"
            placeholder="https://..."
            value={intUrl}
            onChange={(e) => setIntUrl(e.target.value)}
            className="px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B1116] border border-slate-200 dark:border-slate-800"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
          >
            Daftarkan API & Buat Kunci
          </button>
        </form>

        {generatedApiKey && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              API Key Baru (Simpan sekarang):{' '}
            </span>
            <span className="font-mono">{generatedApiKey}</span>
          </div>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
          {integrations.map((item) => (
            <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {item.name} · <span className="font-mono text-slate-500">{item.keyPrefix}</span>
                </p>
                <p className="text-[11px] font-mono text-slate-400">{item.endpointUrl}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  HTTP {item.lastStatusCode || 200}
                </span>
                <button
                  type="button"
                  onClick={() => void onTestIntegration(item.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Uji Webhook</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
