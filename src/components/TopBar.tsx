import { Activity, Bell, History, Settings, ShieldCheck } from 'lucide-react';

export type NavTab = 'dashboard' | 'history' | 'settings' | 'compatibility';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isPlugged: boolean;
  onTogglePlug: () => void;
  unreadCount: number;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Activity }> = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'compatibility', label: 'Compatibility', icon: ShieldCheck },
];

export function TopBar({
  activeTab,
  onSelectTab,
  isPlugged,
  onTogglePlug,
  unreadCount,
}: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#07090E]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
          {/* Zone 1: Single-element wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="shrink-0 whitespace-nowrap text-left text-lg font-semibold tracking-tight text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400"
          >
            VoltGuard
          </button>

          {/* Zone 2: 4 single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 ${
                    isActive
                      ? 'text-cyan-400'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {item.id === 'dashboard' && unreadCount > 0 ? (
                    <span className="ml-1.5 font-mono-tabular text-xs text-amber-400">
                      ({unreadCount})
                    </span>
                  ) : null}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 -bottom-[13px] left-0 h-[2px] bg-cyan-400"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onTogglePlug}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                isPlugged
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
              }`}
            >
              {isPlugged ? 'Unplug Charger' : 'Plug Charger'}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar within 15% sticky height budget */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-slate-800 bg-[#0B0E16]/95 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-1.5 transition-colors ${
                isActive ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.id === 'dashboard' && unreadCount > 0 ? (
                  <Bell
                    className="absolute -top-1 -right-2 h-3 w-3 text-amber-400"
                    aria-hidden="true"
                  />
                ) : null}
              </div>
              <span className="whitespace-nowrap text-[11px] font-medium tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
