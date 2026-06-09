import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ThreatIndicator, ThreatLevel, UserRole } from '../types';
import { AlertIcon, ShieldIcon } from './Icons';

interface Props {
  level: ThreatLevel;
  size?: 'sm' | 'md' | 'lg';
}

const CONFIG: Record<ThreatLevel, { label: string; bg: string; text: string; dot: string }> = {
  safe: { label: 'Safe', bg: 'bg-emerald-100', text: 'text-emerald-800', dot: 'bg-emerald-500' },
  suspicious: { label: 'Suspicious', bg: 'bg-amber-100', text: 'text-amber-800', dot: 'bg-amber-500' },
  phishing: { label: 'Phishing', bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500' },
  unknown: { label: 'Unknown', bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-400' },
};

export const ThreatBadge: React.FC<Props> = ({ level, size = 'md' }) => {
  const c = CONFIG[level];
  const px = size === 'sm' ? 'px-2 py-0.5 text-xs' : size === 'lg' ? 'px-4 py-2 text-base' : 'px-3 py-1 text-sm';

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium ${c.bg} ${c.text} ${px}`}>
      <span className={`h-2 w-2 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredRole }) => {
  const { currentUser, appUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-500">Loading RakshNet...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) return <Navigate to="/login" replace />;

  if (requiredRole) {
    const roleLevel: Record<UserRole, number> = { user: 0, analyst: 1, admin: 2 };
    if ((roleLevel[appUser?.role ?? 'user']) < roleLevel[requiredRole]) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <>{children}</>;
};

interface ScoreRingProps {
  score: number;
  size?: number;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({ score, size = 80 }) => {
  const r = size / 2 - 8;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;
  const color = score < 25 ? '#059669' : score < 55 ? '#d97706' : '#dc2626';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e7eb" strokeWidth="6" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.6s ease' }}
      />
      <text
        x={size / 2}
        y={size / 2}
        textAnchor="middle"
        dominantBaseline="central"
        className="rotate-90"
        style={{ transform: 'rotate(90deg)', transformOrigin: `${size / 2}px ${size / 2}px`, fontSize: size * 0.22, fontWeight: 700, fill: color }}
      >
        {score}
      </text>
    </svg>
  );
};

const SEV_STYLE: Record<string, string> = {
  critical: 'bg-red-50 border border-red-200 text-red-800',
  high: 'bg-orange-50 border border-orange-200 text-orange-800',
  medium: 'bg-amber-50 border border-amber-200 text-amber-800',
  low: 'bg-blue-50 border border-blue-200 text-blue-700',
};

export const IndicatorCard: React.FC<{ indicator: ThreatIndicator }> = ({ indicator }) => (
  <div className={`rounded-lg p-3 ${SEV_STYLE[indicator.severity]}`}>
    <div className="mb-1 flex items-center gap-2">
      {indicator.severity === 'low' ? <ShieldIcon className="h-3.5 w-3.5" /> : <AlertIcon className="h-3.5 w-3.5" />}
      <span className="text-xs font-semibold uppercase tracking-wide">{indicator.severity}</span>
      <span className="font-mono text-xs opacity-70">{indicator.type.replace(/_/g, ' ')}</span>
    </div>
    <p className="text-sm leading-relaxed">{indicator.description}</p>
  </div>
);
