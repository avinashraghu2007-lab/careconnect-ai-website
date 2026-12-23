import {
  Activity,
  Bell,
  Bot,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  Stethoscope,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { NavSection, UserRole } from '../lib/types';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  role: UserRole;
  userName: string;
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  onLogout: () => void;
  alertCount: number;
  pendingRequestCount: number;
  emergencyAlertCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'patients', label: 'Patients', icon: UserRound },
  { id: 'doctors', label: 'Doctors', icon: Stethoscope },
  { id: 'family', label: 'Family Members', icon: Users },
  { id: 'readings', label: 'Health Readings', icon: Activity },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'emergency', label: 'Emergency Alert', icon: ShieldAlert },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'chat', label: 'Chat with AI', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  role,
  userName,
  activeSection,
  onSelect,
  onLogout,
  alertCount,
  pendingRequestCount,
  emergencyAlertCount = 0,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (section: NavSection) => {
    onSelect(section);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-[#0B172A] text-slate-200 w-[260px] shrink-0">
      <div className="flex items-center justify-between px-5 h-[68px] border-b border-white/10">
        <BrandLogo variant="dark" />
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-white/10">
        <p className="text-sm font-semibold text-white truncate">{userName}</p>
        <p className="text-xs text-cyan-300/90 mt-0.5 tracking-wide">
          {role === 'doctor' ? 'Doctor Workspace' : 'Patient Workspace'}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const badge =
            item.id === 'emergency' && emergencyAlertCount > 0
              ? emergencyAlertCount
              : item.id === 'alerts' && alertCount > 0
                ? alertCount
                : item.id === 'patients' && role === 'doctor' && pendingRequestCount > 0
                  ? pendingRequestCount
                  : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[42px] ${
                isActive
                  ? 'bg-[#0891B2] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-white' : 'text-cyan-400/90'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {badge > 0 && (
                <span
                  className={`font-mono text-[11px] tabular-nums font-semibold px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : item.id === 'alerts' || item.id === 'emergency'
                        ? 'bg-rose-500/20 text-rose-200'
                        : 'bg-cyan-500/20 text-cyan-200'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-rose-200 hover:bg-rose-500/10 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
        >
          <LogOut className="w-[18px] h-[18px] shrink-0 text-slate-400" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed left sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen no-print">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#07101F]/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
