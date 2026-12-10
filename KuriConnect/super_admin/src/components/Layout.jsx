import {
  Activity,
  Building2,
  CreditCard,
  Crown,
  FileCheck2,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Scale,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/plans', label: 'Premium Plans', icon: Crown },
  { to: '/payments', label: 'Payments (View)', icon: CreditCard },
  { to: '/hosts', label: 'Chitty Hosts (View)', icon: Building2 },
  { to: '/schemes', label: 'Schemes (View)', icon: FileCheck2 },
  { to: '/draws', label: 'Lucky Draws (View)', icon: Sparkles },
  { to: '/rules', label: 'Rules & Templates', icon: Scale },
  { to: '/audit-logs', label: 'Audit Logs', icon: Activity },
];

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div
      className="flex flex-col h-full text-white"
      style={{ backgroundColor: 'var(--kc-sidebar-bg)' }}
    >
      <div className="px-6 py-5 border-b border-white/15 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center border border-white/20">
            <Landmark className="w-5 h-5 text-[#DCFCE7]" />
          </div>
          <div>
            <div className="font-display font-bold text-lg tracking-tight text-white">
              KuriConnect
            </div>
            <div className="text-[11px] uppercase tracking-wider text-[#DCFCE7]/85">
              Super Admin
            </div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#BEF264] text-[#14452F] shadow-sm font-bold'
                  : 'text-white/85 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-white/15 space-y-3">
        <div className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/15">
          <div className="flex items-center gap-2 text-xs text-[#DCFCE7] font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Read-Only Audit + Plans</span>
          </div>
          <p className="text-xs text-white/75 mt-1 truncate">{user?.email}</p>
        </div>

        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-medium bg-white/10 hover:bg-white/20 text-white transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--kc-background)' }}>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className="sticky top-0 z-30 px-4 sm:px-8 py-3.5 border-b flex items-center justify-between gap-4 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--kc-card)',
            borderColor: 'var(--kc-border)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border"
              style={{ borderColor: 'var(--kc-border)' }}
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display font-bold text-base sm:text-lg">
                KuriConnect Governance Console
              </h1>
              <p className="text-xs" style={{ color: 'var(--kc-secondary-text)' }}>
                Green &amp; White Fintech Compliance &amp; Audit Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors"
              style={{
                borderColor: 'var(--kc-border)',
                backgroundColor: 'var(--kc-card-muted)',
              }}
              aria-label="Toggle light and dark theme"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-4 h-4 text-[#166534]" />
                  <span className="hidden sm:inline">Dark Theme</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-[#22C55E]" />
                  <span className="hidden sm:inline">Light Theme</span>
                </>
              )}
            </button>

            <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l" style={{ borderColor: 'var(--kc-border)' }}>
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ backgroundColor: '#DCFCE7', color: '#166534' }}
              >
                {user?.fullName?.slice(0, 2).toUpperCase() || 'SA'}
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold">{user?.fullName || 'Super Admin'}</div>
                <div className="text-[11px]" style={{ color: 'var(--kc-secondary-text)' }}>
                  SUPER ADMIN
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
