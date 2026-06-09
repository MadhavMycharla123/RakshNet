// src/pages/AnalystPage.tsx
import React, { useEffect, useState } from 'react';
import { getReports, updateReportStatus, getAllScans, getStats } from '../services/scanService';
import { getBatchThreatSummary } from '../services/aiService';
import { ReportedURL, URLScan, ScanStats } from '../types';
import { ThreatBadge } from '../components/ThreatBadge';
import { useAuth } from '../contexts/AuthContext';

const STATUS_STYLE: Record<string, string> = {
  pending:   'bg-yellow-100 text-yellow-800',
  verified:  'bg-red-100 text-red-800',
  dismissed: 'bg-gray-100 text-gray-600'
};

export const AnalystPage: React.FC = () => {
  const { appUser } = useAuth();
  const [reports, setReports]     = useState<ReportedURL[]>([]);
  const [scans, setScans]         = useState<URLScan[]>([]);
  const [stats, setStats]         = useState<ScanStats | null>(null);
  const [aiSummary, setAiSummary] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading]     = useState(true);
  const [tab, setTab]             = useState<'reports' | 'scans'>('reports');
  const [updating, setUpdating]   = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getReports(), getAllScans(50), getStats()])
      .then(([r, s, st]) => { setReports(r); setScans(s); setStats(st); setLoading(false); });
  }, []);

  const handleStatus = async (reportId: string, status: ReportedURL['status']) => {
    setUpdating(reportId);
    await updateReportStatus(reportId, status, appUser!.email);
    setReports(prev => prev.map(r => r.id === reportId ? { ...r, status } : r));
    setUpdating(null);
  };

  const fetchAISummary = async () => {
    if (!stats) return;
    setAiLoading(true);
    const summary = await getBatchThreatSummary(
      stats.totalScans,
      stats.phishingDetected + stats.suspicious,
      stats.topThreats.map(t => t.type)
    );
    setAiSummary(summary);
    setAiLoading(false);
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Analyst Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Review community reports and investigate scan patterns</p>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Pending Reports', value: reports.filter(r => r.status === 'pending').length, color: 'text-yellow-600' },
          { label: 'Verified Threats', value: reports.filter(r => r.status === 'verified').length, color: 'text-red-600' },
          { label: 'Total Scans',      value: stats?.totalScans ?? 0, color: 'text-gray-900' },
          { label: 'Threat Rate',      value: `${stats && stats.totalScans > 0 ? Math.round(((stats.phishingDetected + stats.suspicious) / stats.totalScans) * 100) : 0}%`, color: 'text-blue-600' }
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* AI Threat Intelligence Summary */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-xs font-semibold text-blue-700 bg-blue-100 px-2 py-1 rounded-full">✦ AI Threat Intelligence</span>
            <p className="text-sm text-gray-600 mt-1">Generate a comprehensive threat analysis using Vertex AI Gemini</p>
          </div>
          <button
            onClick={fetchAISummary} disabled={aiLoading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors shrink-0"
          >
            {aiLoading ? 'Analyzing…' : '✦ Generate Summary'}
          </button>
        </div>
        {aiSummary && (
          <div className="bg-white rounded-lg p-4 border border-blue-100 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
            {aiSummary}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex rounded-lg bg-gray-100 p-1 mb-4 w-fit">
        {(['reports', 'scans'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all capitalize ${tab === t ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
            {t === 'reports' ? `⚑ Reports (${reports.length})` : `⌕ Recent Scans (${scans.length})`}
          </button>
        ))}
      </div>

      {/* Community Reports */}
      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 && (
            <div className="text-center py-12 text-gray-400">No community reports yet</div>
          )}
          {reports.map(report => (
            <div key={report.id} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[report.status]}`}>
                      {report.status}
                    </span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full capitalize">
                      {report.category}
                    </span>
                    <span className="text-xs text-gray-400">
                      {report.timestamp instanceof Date
                        ? report.timestamp.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                        : ''}
                    </span>
                  </div>
                  <p className="font-mono text-sm text-gray-700 break-all mb-1">{report.url}</p>
                  <p className="text-sm text-gray-500">{report.description}</p>
                  <p className="text-xs text-gray-400 mt-1">Reported by: {report.reporterEmail}</p>
                </div>

                {report.status === 'pending' && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => handleStatus(report.id, 'verified')}
                      disabled={updating === report.id}
                      className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs rounded-lg font-medium disabled:opacity-50"
                    >
                      Verify Threat
                    </button>
                    <button
                      onClick={() => handleStatus(report.id, 'dismissed')}
                      disabled={updating === report.id}
                      className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs rounded-lg font-medium disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent Scans */}
      {tab === 'scans' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">URL</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Threat</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden sm:table-cell">Score</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">User</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {scans.map(s => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-700 max-w-xs truncate">{s.url}</td>
                  <td className="px-4 py-3"><ThreatBadge level={s.threatLevel} size="sm" /></td>
                  <td className="px-4 py-3 text-xs text-gray-500 hidden sm:table-cell">{s.confidenceScore}/100</td>
                  <td className="px-4 py-3 text-xs text-gray-500 hidden md:table-cell truncate max-w-[120px]">{s.userEmail}</td>
                  <td className="px-4 py-3 text-xs text-gray-400 hidden lg:table-cell">
                    {s.timestamp instanceof Date
                      ? s.timestamp.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                      : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {scans.length === 0 && (
            <div className="text-center py-12 text-gray-400 text-sm">No scans yet</div>
          )}
        </div>
      )}
    </div>
  );
};
