import React, { useState } from 'react';
import {
  Activity,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Download,
  Landmark,
  LayoutDashboard,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language, NavSection, UserRole } from '../types/platform';
import { TRANSLATIONS } from '../lib/i18n';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  lang: Language;
  role: UserRole;
  userName: string;
  userEmail: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  lang,
  role,
  userName,
  userEmail,
  mobileOpen,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
}) => {
  const t = TRANSLATIONS[lang];
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const navItems: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: t.nav.overview, icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'iot', label: t.nav.iot, icon: <Activity className="w-4 h-4 shrink-0" /> },
    { id: 'pos_inventory', label: t.nav.pos_inventory, icon: <Store className="w-4 h-4 shrink-0" /> },
    { id: 'blockchain', label: t.nav.blockchain, icon: <Blocks className="w-4 h-4 shrink-0" /> },
    { id: 'finance', label: t.nav.finance, icon: <Landmark className="w-4 h-4 shrink-0" /> },
    { id: 'security_api', label: t.nav.security_api, icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
  ];

  const renderNavContent = (isCompact: boolean) => (
    <div
      className={`flex flex-col h-full bg-white dark:bg-[#0F171E] border-r border-slate-200 dark:border-slate-800/80 transition-[width] duration-200 ${
        isCompact ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div className="px-4 h-16 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2">
        {!isCompact && (
          <div className="min-w-0">
            <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap block truncate">
              {t.brand}
            </span>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {t.subtitle}
            </p>
          </div>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 mx-auto"
            aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCompact ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto" aria-label="Main workspace">
        {navItems.map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={isCompact ? item.label : undefined}
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center ${
                isCompact ? 'justify-center px-2' : 'gap-3 px-3'
              } py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.icon}
              {!isCompact && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
        {!isInstalled && (isInstallable || isIOS) && !isCompact && (
          <button
            type="button"
            onClick={() => (isInstallable ? void install() : setShowIOSGuide(true))}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.actions.installApp}</span>
          </button>
        )}

        <div className={`flex items-center ${isCompact ? 'justify-center' : 'gap-3'}`}>
          <img
            src="/src/assets/images/avatar_cooperative_lead_1796115333712.jpg"
            alt={userName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover shrink-0 bg-slate-800"
          />
          {!isCompact && (
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {userName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {role.toUpperCase()} · {userEmail}
              </p>
            </div>
          )}
        </div>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#111921] border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Pasang di iPhone / iPad
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              1. Ketuk tombol <strong>Bagikan (Share)</strong> di Safari.<br />
              2. Pilih <strong>Tambahkan ke Layar Utama</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {renderNavContent(collapsed)}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{renderNavContent(false)}</div>
        </div>
      )}
    </>
  );
};
