import { NavLink } from 'react-router-dom';
import { Activity, AlertTriangle, Bell, ClipboardList, LayoutDashboard, Server, User, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/monitoring', label: 'Monitoring', icon: Activity },
  { to: '/activity', label: 'Activity Logs', icon: ClipboardList },
  { to: '/users', label: 'User Management', icon: Users, roles: ['ADMIN'] },
  { to: '/profile', label: 'Profile', icon: User },
];

export function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-5 py-5">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#16253f" /><circle cx="16" cy="16" r="8" fill="none" stroke="#2f6df6" strokeWidth="3" /><circle cx="16" cy="16" r="3" fill="#4ade80" /></svg>
      <span className="text-lg font-semibold tracking-tight text-white">OpsLens</span>
    </div>
  );
}

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const items = NAV.filter((n) => !n.roles || n.roles.includes(user?.role));
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-navy-950/60 lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`} aria-label="Primary">
        <div className="flex items-center justify-between">
          <Brand />
          <button type="button" onClick={onClose} aria-label="Close navigation" className="mr-3 rounded p-1 text-slate-400 hover:text-white lg:hidden"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 pb-4">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onClose}
              className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-navy-700 text-white' : 'text-slate-300 hover:bg-navy-800 hover:text-white'}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-navy-700 px-5 py-4 text-xs text-slate-400">
          Monitoring metrics are simulated.
        </div>
      </aside>
    </>
  );
}
