import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { CloseIcon, MenuIcon, ShieldIcon } from './Icons';

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-purple-100 text-purple-800',
  analyst: 'bg-blue-100 text-blue-800',
  user: 'bg-slate-100 text-slate-700',
};

export const Navbar: React.FC = () => {
  const { appUser, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/scan', label: 'Scan URL' },
    { to: '/algorithms', label: 'Algorithms' },
    { to: '/history', label: 'History' },
    { to: '/report', label: 'Report' },
    ...(appUser?.role === 'analyst' || appUser?.role === 'admin' ? [{ to: '/analyst', label: 'Analyst' }] : []),
    ...(appUser?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2 font-bold text-xl text-slate-950">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-950 text-white">
              <ShieldIcon className="h-5 w-5" />
            </div>
            <span>RakshNet</span>
            <span className="hidden border-l border-slate-200 pl-2 text-xs font-medium text-slate-500 sm:block">
              Threat intelligence
            </span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  location.pathname === l.to
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className={`hidden rounded-full px-2 py-1 text-xs font-medium sm:inline-flex ${ROLE_COLORS[appUser?.role ?? 'user']}`}>
              {appUser?.role ?? 'user'}
            </span>
            <div className="flex items-center gap-2">
              {appUser?.photoURL ? (
                <img src={appUser.photoURL} alt="" className="h-8 w-8 rounded-full border border-slate-200" />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  {(appUser?.displayName ?? 'U')[0].toUpperCase()}
                </div>
              )}
              <span className="hidden max-w-[120px] truncate text-sm font-medium text-slate-700 sm:block">
                {appUser?.displayName}
              </span>
            </div>
            <button
              onClick={logout}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-950"
            >
              Sign out
            </button>
            <button
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle menu"
            >
              {menuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="flex flex-col gap-1 pb-3 md:hidden">
            {navLinks.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMenuOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  location.pathname === l.to ? 'bg-slate-950 text-white' : 'text-slate-600'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
};
