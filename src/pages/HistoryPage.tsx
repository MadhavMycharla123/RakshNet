// src/pages/HistoryPage.tsx — RakshNet Upgraded
import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getUserScans } from '../services/scanService';
import { URLScan, ThreatLevel } from '../types';
import { ThreatBadge } from '../components/ThreatBadge';

const FILTERS: { label: string; value: ThreatLevel | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Phishing', value: 'phishing' },
  { label: 'Suspicious', value: 'suspicious' },
  { label: 'Safe', value: 'safe' },
];

const PAGE_SIZE = 10;

export const HistoryPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [scans, setScans]       = useState<URLScan[]>([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState<ThreatLevel | 'all'>('all');
  const [search, setSearch]     = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo]     = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage]         = useState(1);

  useEffect(() => {
    if (!currentUser) return;
    getUserScans(currentUser.uid).then(s => { setScans(s); setLoading(false); });
  }, [currentUser]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [filter, search, dateFrom, dateTo]);

  const filtered = scans
    .filter(s => filter === 'all' || s.threatLevel === filter)
    .filter(s => s.url.toLowerCase().includes(search.toLowerCase()))
    .filter(s => {
      if (!dateFrom && !dateTo) return true;
      const ts = s.timestamp instanceof Date ? s.timestamp : new Date(s.timestamp as any);
      if (dateFrom && ts < new Date(dateFrom)) return false;
      if (dateTo   && ts > new Date(dateTo + 'T23:59:59')) return false;
      return true;
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportCSV = () => {
    const header = 'URL,Threat Level,Confidence Score,Indicators,HTTPS,Date\n';
    const rows = filtered.map(s => {
      const ts = s.timestamp instanceof Date ? s.timestamp : new Date(s.timestamp as any);
      return `"${s.url}",${s.threatLevel},${s.confidenceScore},${s.indicators.length},${s.tlsValid ? 'Yes' : 'No'},"${ts.toLocaleDateString('en-IN')}"`;
    }).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `RakshNet_History_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const deleteLocalScan = (id: string) => {
    setScans(prev => prev.filter(s => s.id !== id));
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Scan History</h1>
          <p className="text-gray-500 text-sm mt-1">{scans.length} URL{scans.length !== 1 ? 's' : ''} scanned total</p>
        </div>
        <button onClick={exportCSV} disabled={filtered.length === 0}
          className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-40 text-gray-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-2">
          ⬇ Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <input type="text" placeholder="Search URLs…" value={search} onChange={e => setSearch(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
            {FILTERS.map(f => (
              <button key={f.value} onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${filter === f.value ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        {/* Date range */}
        <div className="flex gap-3 items-center">
          <span className="text-xs text-gray-500 shrink-0">Date range:</span>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
            className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <span className="text-xs text-gray-400">to</span>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
            className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          {(dateFrom || dateTo) && (
            <button onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="text-xs text-red-500 hover:underline">Clear</button>
          )}
        </div>
        <p className="text-xs text-gray-400">Showing {filtered.length} result{filtered.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Results */}
      {paginated.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-4xl mb-3">🔍</p>
          <p className="font-medium">No scan results found</p>
          <p className="text-sm mt-1">Try adjusting your filters or scan a URL first</p>
        </div>
      ) : (
        <div className="space-y-2">
          {paginated.map(scan => (
            <div key={scan.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:border-gray-300 transition-colors">
              <div className="flex items-center gap-4 p-4">
                <button onClick={() => setExpanded(expanded === scan.id ? null : scan.id)}
                  className="flex items-center gap-4 flex-1 text-left min-w-0">
                  <ThreatBadge level={scan.threatLevel} size="sm" />
                  <span className="flex-1 font-mono text-sm text-gray-700 truncate min-w-0">{scan.url}</span>
                  <span className="text-xs text-gray-400 shrink-0 hidden sm:block">
                    {(scan.timestamp instanceof Date ? scan.timestamp : new Date(scan.timestamp as any))
                      .toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                  <span className="text-xs font-medium text-gray-500 shrink-0 bg-gray-100 px-2 py-0.5 rounded">
                    {scan.confidenceScore}/100
                  </span>
                  <svg className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${expanded === scan.id ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                <button onClick={() => deleteLocalScan(scan.id)}
                  className="shrink-0 p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Remove from view">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Expanded */}
              {expanded === scan.id && (
                <div className="border-t border-gray-100 p-4 bg-gray-50">
                  {scan.indicators && scan.indicators.length > 0 ? (
                    <div className="mb-4">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Threat Indicators</p>
                      <div className="flex flex-wrap gap-2">
                        {scan.indicators.map((ind, i) => (
                          <span key={i} className={`text-xs px-2 py-1 rounded-full font-medium ${
                            ind.severity === 'critical' ? 'bg-red-100 text-red-800' :
                            ind.severity === 'high'     ? 'bg-orange-100 text-orange-800' :
                            ind.severity === 'medium'   ? 'bg-yellow-100 text-yellow-800' :
                                                          'bg-blue-100 text-blue-800'
                          }`}>
                            {ind.type.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-green-700 mb-4">✅ No threats detected</p>
                  )}

                  {/* Show ML results if available */}
                  {(scan as any).ensembleResult && (
                    <div className="mb-4">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">ML Ensemble</p>
                      <div className="flex flex-wrap gap-2">
                        {(scan as any).ensembleResult.algorithmResults.map((r: any) => (
                          <span key={r.name} className="text-xs px-2 py-1 rounded-full bg-white border border-gray-200 text-gray-700">
                            {r.name === 'Support Vector Machine' ? 'SVM' : r.name.split(' ')[0]}: {r.confidence}%
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {scan.aiAnalysis && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">AI Analysis</p>
                      <div className="text-xs text-gray-700 leading-relaxed bg-white rounded-lg p-3 border border-gray-200 max-h-40 overflow-y-auto">
                        {scan.aiAnalysis}
                      </div>
                    </div>
                  )}

                  <div className="mt-3 flex gap-4 text-xs text-gray-400">
                    <span>{scan.tlsValid ? '🔒 HTTPS' : '⚠️ HTTP'}</span>
                    <span>{scan.isBulk ? '📋 Bulk scan' : '🔍 Single scan'}</span>
                    <span>ID: {scan.id?.slice(0, 8)}</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages} · {filtered.length} results
          </p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50 transition-colors">
              ← Prev
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              const pg = page <= 3 ? i + 1 : page + i - 2;
              if (pg < 1 || pg > totalPages) return null;
              return (
                <button key={pg} onClick={() => setPage(pg)}
                  className={`px-3 py-1.5 border rounded-lg text-sm transition-colors ${pg === page ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'}`}>
                  {pg}
                </button>
              );
            })}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50 transition-colors">
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
