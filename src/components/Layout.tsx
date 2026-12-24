import React from 'react';
import {
  Activity,
  BookOpen,
  Inbox,
  LayoutGrid,
  ListChecks,
  Menu,
  Phone,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { NavPage } from '../types';

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  children: React.ReactNode;
}

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Dashboard',
  'get-number': 'Get Number',
  console: 'Console',
  'success-otp': 'Success OTP',
  'access-list': 'Access List',
  'api-docs': 'API Docs',
  tweaks: 'Tweaks',
};

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'get-number', label: 'Get Number', icon: Phone },
  { id: 'console', label: 'Console', icon: Activity },
  { id: 'success-otp', label: 'Success OTP', icon: Inbox },
  { id: 'access-list', label: 'Access List', icon: ListChecks },
  { id: 'api-docs', label: 'API Docs', icon: BookOpen },
];

export function Layout({
  activePage,
  onNavigate,
  mobileOpen,
  setMobileOpen,
  children,
}: LayoutProps) {
  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0c0c0f] border-r border-white/[0.08]">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/[0.07]">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white shrink-0">
            Z
          </span>
          <span className="text-[15px] font-bold tracking-tight text-zinc-100 whitespace-nowrap">
            ZENEX SMS.
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary nav links */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600/15 text-blue-400'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
              }`}
            >
              <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-blue-400' : 'text-zinc-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Tweaks button */}
      <div className="p-3 border-t border-white/[0.07]">
        <button
          type="button"
          onClick={() => handleSelect('tweaks')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            activePage === 'tweaks'
              ? 'bg-blue-600/15 text-blue-400'
              : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
          }`}
        >
          <SlidersHorizontal
            className={`h-[18px] w-[18px] shrink-0 ${
              activePage === 'tweaks' ? 'text-blue-400' : 'text-zinc-500'
            }`}
          />
          <span>Tweaks</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#09090b]/95 backdrop-blur-md border-b border-white/[0.07] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] bg-[#111115] text-zinc-300 hover:bg-white/[0.06] hover:text-white transition-colors shrink-0"
            >
              <Menu className="h-[18px] w-[18px]" />
            </button>
            <h1 className="text-[17px] sm:text-lg font-semibold tracking-tight text-zinc-100 truncate">
              {PAGE_TITLES[activePage]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('api-docs')}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activePage === 'api-docs'
                  ? 'border-blue-500/60 bg-blue-600/15 text-blue-400'
                  : 'border-white/[0.1] bg-[#111115] text-zinc-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>API Docs</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tweaks')}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activePage === 'tweaks'
                  ? 'border-blue-500/60 bg-blue-600/15 text-blue-400'
                  : 'border-white/[0.1] bg-[#111115] text-zinc-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>Tweaks</span>
            </button>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
