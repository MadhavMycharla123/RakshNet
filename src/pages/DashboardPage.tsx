import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ActivityIcon, AlertIcon, BrainIcon, FlagIcon, ListIcon, SearchIcon, ShieldIcon } from '../components/Icons';
import { IconTile, PageShell, Panel } from '../components/Shell';
import { ThreatBadge } from '../components/ThreatBadge';
import { useAuth } from '../contexts/AuthContext';
import { getStats, getUserScans } from '../services/scanService';
import { ScanStats, URLScan } from '../types';

const SAMPLE_THREATS = [
  { domain: 'paypal-secure-verify.tk', type: 'Credential phishing', time: '2 min ago', severity: 'critical' },
  { domain: 'amazon-giftvoucher.xyz', type: 'Gift card scam', time: '7 min ago', severity: 'high' },
  { domain: 'bit.ly/3xBankUpdate', type: 'URL shortener redirect', time: '12 min ago', severity: 'medium' },
  { domain: 'microsoft-login-alert.pw', type: 'Brand impersonation', time: '18 min ago', severity: 'critical' },
  { domain: 'g00gle-account.ml', type: 'Homograph attack', time: '25 min ago', severity: 'critical' },
];

const SEV_STYLE: Record<string, string> = {
  critical: 'bg-red-50 text-red-700 border-red-100',
  high: 'bg-orange-50 text-orange-700 border-orange-100',
  medium: 'bg-amber-50 text-amber-700 border-amber-100',
};

const PIE_COLORS = ['#dc2626', '#d97706', '#059669'];

const StatCard: React.FC<{
  label: string;
  value: number | string;
  sub: string;
  tone: 'blue' | 'red' | 'amber' | 'green';
  icon: React.ReactNode;
}> = ({ label, value, sub, tone, icon }) => {
  const valueTone = {
    blue: 'text-blue-700',
    red: 'text-red-700',
    amber: 'text-amber-700',
    green: 'text-emerald-700',
  }[tone];

  return (
    <Panel className="p-5">
      <div className="flex items-start gap-4">
        <IconTile tone={tone}>{icon}</IconTile>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className={`mt-1 text-3xl font-semibold tracking-tight ${valueTone}`}>{value}</p>
          <p className="mt-1 text-xs text-slate-400">{sub}</p>
        </div>
      </div>
    </Panel>
  );
};

export const DashboardPage: React.FC = () => {
  const { appUser } = useAuth();
  const [stats, setStats] = useState<ScanStats | null>(null);
  const [recentScans, setRecentScans] = useState<URLScan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const uid = appUser?.role === 'user' ? appUser.uid : undefined;
    Promise.all([getStats(uid), appUser ? getUserScans(appUser.uid) : Promise.resolve([])]).then(([s, scans]) => {
      setStats(s);
      setRecentScans(scans.slice(0, 5));
      setLoading(false);
    });
  }, [appUser]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  const threatCount = (stats?.phishingDetected ?? 0) + (stats?.suspicious ?? 0);
  const threatRate = stats && stats.totalScans > 0 ? Math.round((threatCount / stats.totalScans) * 100) : 0;
  const pieData = [
    { name: 'Phishing', value: stats?.phishingDetected ?? 0 },
    { name: 'Suspicious', value: stats?.suspicious ?? 0 },
    { name: 'Safe', value: stats?.safePassed ?? 0 },
  ];

  return (
    <PageShell
      eyebrow={appUser?.role === 'user' ? 'Personal protection' : 'Global threat view'}
      title={`Welcome back, ${appUser?.displayName?.split(' ')[0] ?? 'analyst'}`}
      description={appUser?.role === 'user'
        ? 'Track your URL scans, review recent verdicts, and start a new investigation quickly.'
        : 'Monitor global scan activity, reported threats, and model-backed detection trends.'}
      action={
        <Link
          to="/scan"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          <SearchIcon className="h-4 w-4" />
          Scan URL
        </Link>
      }
    >
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total scans" value={stats?.totalScans ?? 0} sub="All recorded checks" tone="blue" icon={<SearchIcon className="h-5 w-5" />} />
        <StatCard label="Phishing found" value={stats?.phishingDetected ?? 0} sub="Confirmed high-risk URLs" tone="red" icon={<AlertIcon className="h-5 w-5" />} />
        <StatCard label="Suspicious" value={stats?.suspicious ?? 0} sub="Needs review or context" tone="amber" icon={<ActivityIcon className="h-5 w-5" />} />
        <StatCard label="Threat rate" value={`${threatRate}%`} sub="Phishing + suspicious" tone={threatRate > 30 ? 'red' : threatRate > 10 ? 'amber' : 'green'} icon={<ShieldIcon className="h-5 w-5" />} />
      </div>

      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Scan Activity</h2>
              <p className="text-xs text-slate-500">Last 7 days</p>
            </div>
            <div className="flex gap-4">
              <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2 w-3 rounded-sm bg-blue-500" /> Scans</span>
              <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2 w-3 rounded-sm bg-red-500" /> Threats</span>
            </div>
          </div>
          {stats?.dailyScans && stats.dailyScans.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={stats.dailyScans} barGap={4}>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }} cursor={{ fill: '#f8fafc' }} />
                <Bar dataKey="count" name="Total scans" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="threats" name="Threats found" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-400">
              No scan data yet. Start by scanning a URL.
            </div>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-800">Verdict Breakdown</h2>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width={108} height={108}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={28} outerRadius={50} dataKey="value" paddingAngle={3}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 text-xs">
                {pieData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE_COLORS[i] }} />
                    <span className="text-slate-600">{d.name}: <strong>{d.value}</strong></span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-800">Top Indicators</h2>
            {stats?.topThreats && stats.topThreats.length > 0 ? (
              <div className="space-y-3">
                {stats.topThreats.slice(0, 4).map((t) => (
                  <div key={t.type}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="capitalize text-slate-600">{t.type}</span>
                      <span className="font-medium text-slate-800">{t.count}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${Math.min((t.count / (stats.topThreats[0]?.count || 1)) * 100, 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">No indicator data yet</div>
            )}
          </Panel>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Recent Scans</h2>
              <p className="text-xs text-slate-500">Latest personal investigations</p>
            </div>
            <Link to="/history" className="text-xs font-semibold text-blue-700 hover:underline">View all</Link>
          </div>
          {recentScans.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {recentScans.map((scan) => (
                <div key={scan.id} className="flex items-center gap-4 px-5 py-3">
                  <ThreatBadge level={scan.threatLevel} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-700">{scan.url}</span>
                  <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-500">{scan.confidenceScore}/100</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center text-sm text-slate-400">No recent scans yet.</div>
          )}
        </Panel>

        <Panel>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Sample Threat Feed</h2>
              <p className="text-xs text-slate-500">Connect PhishTank or OpenPhish for live data</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500">Demo data</span>
          </div>
          <div className="divide-y divide-slate-100">
            {SAMPLE_THREATS.map((t) => (
              <div key={t.domain} className="flex items-center gap-3 px-5 py-3">
                <span className={`shrink-0 rounded border px-2 py-0.5 text-xs font-medium ${SEV_STYLE[t.severity]}`}>{t.severity}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-800">{t.domain}</span>
                <span className="hidden shrink-0 text-xs text-slate-500 sm:block">{t.type}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {[
          { to: '/scan', icon: <SearchIcon className="h-5 w-5" />, label: 'Scan URL', desc: 'Check one or many URLs', tone: 'blue' as const },
          { to: '/algorithms', icon: <BrainIcon className="h-5 w-5" />, label: 'Algorithms', desc: 'Compare ML models', tone: 'indigo' as const },
          { to: '/history', icon: <ListIcon className="h-5 w-5" />, label: 'History', desc: 'Review past verdicts', tone: 'slate' as const },
          { to: '/report', icon: <FlagIcon className="h-5 w-5" />, label: 'Report URL', desc: 'Send a link for review', tone: 'red' as const },
        ].map((a) => (
          <Link key={a.to} to={a.to} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-200 hover:bg-blue-50/40">
            <IconTile tone={a.tone}>{a.icon}</IconTile>
            <p className="mt-3 text-sm font-semibold text-slate-950">{a.label}</p>
            <p className="mt-1 text-xs text-slate-500">{a.desc}</p>
          </Link>
        ))}
      </div>
    </PageShell>
  );
};
