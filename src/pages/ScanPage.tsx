import React, { useRef, useState } from 'react';
import { ActivityIcon, AlertIcon, BrainIcon, DownloadIcon, FlagIcon, ListIcon, LockIcon, SearchIcon, ShieldIcon } from '../components/Icons';
import { IconTile, PageShell, Panel } from '../components/Shell';
import { IndicatorCard, ScoreRing, ThreatBadge } from '../components/ThreatBadge';
import { useAuth } from '../contexts/AuthContext';
import { getAIAnalysis } from '../services/aiService';
import { extractFeatures } from '../services/featureExtractor';
import { runEnsemble } from '../services/mlEngine';
import { saveScan } from '../services/scanService';
import { analyzeURL } from '../services/urlAnalyzer';
import { EnsembleResult, ThreatLevel, URLScan } from '../types';

const EXAMPLE_URLS = [
  'https://paypa1-secure-login.tk/verify',
  'https://google.com',
  'http://192.168.1.1/admin',
  'https://bit.ly/3xFakeLink',
  'https://amazon-account-suspended.xyz/reset',
  'https://github.com',
];

const ALGO_COLORS: Record<string, string> = {
  'Naive Bayes': '#6366f1',
  'Decision Tree': '#d97706',
  'Random Forest': '#059669',
  'Support Vector Machine': '#2563eb',
  XGBoost: '#dc2626',
};

const THREAT_BG: Record<ThreatLevel, string> = {
  safe: 'border-emerald-200 bg-emerald-50',
  suspicious: 'border-amber-200 bg-amber-50',
  phishing: 'border-red-200 bg-red-50',
  unknown: 'border-slate-200 bg-slate-50',
};

function normalizeUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function isLikelyUrl(value: string) {
  try {
    const parsed = new URL(normalizeUrl(value));
    return parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

function downloadReport(result: URLScan, ensemble: EnsembleResult, aiText: string) {
  const now = new Date().toLocaleString();
  const rows = ensemble.algorithmResults.map((r) => `
    <tr>
      <td>${r.name}</td>
      <td>${r.prediction}</td>
      <td>${r.confidence}%</td>
      <td>${r.accuracy}%</td>
      <td>${r.f1Score}%</td>
    </tr>`).join('');

  const indicators = result.indicators.length > 0
    ? result.indicators.map((ind) => `<li><strong>${ind.severity.toUpperCase()}</strong> - ${ind.type.replace(/_/g, ' ')}: ${ind.description}</li>`).join('')
    : '<li>No threat indicators detected.</li>';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RakshNet Threat Report</title>
  <style>
    body { font-family: Segoe UI, Arial, sans-serif; margin: 0; color: #0f172a; background: #f8fafc; }
    header { background: #0f172a; color: white; padding: 32px 40px; }
    main { padding: 32px 40px; }
    section { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 18px; }
    h1 { margin: 0 0 6px; font-size: 24px; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .08em; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    code { word-break: break-all; }
    .score { font-size: 40px; font-weight: 800; }
  </style>
</head>
<body>
  <header>
    <h1>RakshNet Threat Intelligence Report</h1>
    <p>Generated ${now} | Analyst ${result.userEmail} | Report ${result.id?.slice(0, 8).toUpperCase() ?? 'N/A'}</p>
  </header>
  <main>
    <section>
      <h2>Scan Summary</h2>
      <div class="score">${result.confidenceScore}/100</div>
      <p><strong>Verdict:</strong> ${result.threatLevel}</p>
      <p><code>${result.url}</code></p>
      <p>${result.tlsValid ? 'HTTPS detected' : 'HTTP only'} | ${result.indicators.length} indicator(s)</p>
    </section>
    <section>
      <h2>ML Ensemble</h2>
      <table><thead><tr><th>Algorithm</th><th>Prediction</th><th>Confidence</th><th>Accuracy</th><th>F1</th></tr></thead><tbody>${rows}</tbody></table>
    </section>
    <section>
      <h2>Threat Indicators</h2>
      <ul>${indicators}</ul>
    </section>
    <section>
      <h2>AI Analysis</h2>
      <p>${(aiText || result.aiAnalysis || 'No AI analysis available.').replace(/\n/g, '<br/>')}</p>
    </section>
  </main>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `RakshNet_Report_${new Date().toISOString().slice(0, 10)}.html`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const ScanPage: React.FC = () => {
  const { currentUser, appUser } = useAuth();
  const [url, setUrl] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [result, setResult] = useState<URLScan | null>(null);
  const [ensemble, setEnsemble] = useState<EnsembleResult | null>(null);
  const [bulkResults, setBulkResults] = useState<URLScan[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiText, setAiText] = useState('');
  const [showAlgoDetail, setShowAlgoDetail] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const handleSingleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    if (!isLikelyUrl(url)) {
      setError('Enter a valid URL, for example https://example.com.');
      return;
    }

    setError('');
    setLoading(true);
    setResult(null);
    setAiText('');
    setEnsemble(null);

    try {
      const normalized = normalizeUrl(url);
      const heuristic = analyzeURL(normalized);
      const features = extractFeatures(normalized);
      const ensembleResult = runEnsemble(features);
      setEnsemble(ensembleResult);

      setAiLoading(true);
      const ai = await getAIAnalysis({
        url: normalized,
        indicators: heuristic.indicators,
        confidenceScore: ensembleResult.ensembleConfidence,
      });

      const final = await saveScan(currentUser!.uid, appUser!.email, normalized, ai, false);
      setResult({ ...final, ensembleResult, features });
      setAiText(ai);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (err: any) {
      setError(err.message ?? 'Scan failed. Please try again.');
    } finally {
      setLoading(false);
      setAiLoading(false);
    }
  };

  const handleBulkScan = async () => {
    const urls = bulkText.split('\n').map((u) => u.trim()).filter(Boolean);
    if (urls.length === 0) return;
    if (urls.length > 20) {
      setError('Bulk scan is limited to 20 URLs at a time.');
      return;
    }

    const invalid = urls.find((u) => !isLikelyUrl(u));
    if (invalid) {
      setError(`This URL needs attention before scanning: ${invalid}`);
      return;
    }

    setError('');
    setLoading(true);
    setBulkResults([]);

    try {
      const results: URLScan[] = [];
      for (const u of urls) {
        const scan = await saveScan(currentUser!.uid, appUser!.email, normalizeUrl(u), 'Bulk scan', true);
        results.push(scan);
        setBulkResults([...results]);
      }
    } catch (err: any) {
      setError(err.message ?? 'Bulk scan failed.');
    } finally {
      setLoading(false);
    }
  };

  const exportBulkCSV = () => {
    const header = 'URL,Threat Level,Confidence Score,Indicators Count,HTTPS\n';
    const rows = bulkResults.map((r) =>
      `"${r.url}",${r.threatLevel},${r.confidenceScore},${r.indicators.length},${r.tlsValid ? 'Yes' : 'No'}`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `RakshNet_BulkScan_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <PageShell
      title="URL Scanner"
      eyebrow="Investigation console"
      description="Run a fast heuristic and ML-backed check, then review the result with plain-language evidence and analyst details."
      maxWidth="max-w-5xl"
    >
      <Panel className="mb-6 p-5">
        <div className="mb-5 flex w-fit rounded-lg bg-slate-100 p-1">
          {(['single', 'bulk'] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setError('');
                setResult(null);
                setBulkResults([]);
                setEnsemble(null);
              }}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all ${
                mode === m ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {m === 'single' ? <SearchIcon className="h-4 w-4" /> : <ListIcon className="h-4 w-4" />}
              {m === 'single' ? 'Single URL' : 'Bulk scan'}
            </button>
          ))}
        </div>

        {mode === 'single' && (
          <form onSubmit={handleSingleScan}>
            <label className="mb-2 block text-sm font-medium text-slate-700">URL to investigate</label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://suspicious-site.example/login"
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <button
                type="submit"
                disabled={loading || !url.trim()}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                <SearchIcon className="h-4 w-4" />
                {loading ? 'Scanning...' : 'Scan'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="py-1 text-xs text-slate-400">Try:</span>
              {EXAMPLE_URLS.slice(0, 4).map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setUrl(example)}
                  className="max-w-[220px] truncate rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600 transition-colors hover:bg-slate-200"
                >
                  {example}
                </button>
              ))}
            </div>
          </form>
        )}

        {mode === 'bulk' && (
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">Bulk URLs</label>
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'One URL per line:\nhttps://example1.com\nhttps://example2.tk\nhttps://bit.ly/abc123'}
              rows={8}
              className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-slate-400">{bulkText.split('\n').filter(Boolean).length} URLs, max 20</span>
              <button
                onClick={handleBulkScan}
                disabled={loading || !bulkText.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                <ListIcon className="h-4 w-4" />
                {loading ? `Scanning ${bulkResults.length}...` : 'Scan all'}
              </button>
            </div>
          </div>
        )}
      </Panel>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {loading && (
        <Panel className="mb-6 p-8 text-center">
          <div className="mx-auto mb-4 h-10 w-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-700">Running heuristic and ML checks...</p>
          <p className="mt-1 text-xs text-slate-400">Naive Bayes, Decision Tree, Random Forest, SVM, and XGBoost</p>
        </Panel>
      )}

      {result && !loading && (
        <div ref={resultRef} className={`rounded-2xl border-2 p-5 sm:p-6 ${THREAT_BG[result.threatLevel]}`}>
          <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-center">
            <ScoreRing score={result.confidenceScore} size={96} />
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <ThreatBadge level={result.threatLevel} size="lg" />
                <span className="text-sm text-slate-500">Risk score {result.confidenceScore}/100</span>
              </div>
              <p className="break-all font-mono text-sm text-slate-800">{result.url}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1"><LockIcon className="h-3.5 w-3.5" /> {result.tlsValid ? 'HTTPS detected' : 'HTTP only'}</span>
                <span>{result.indicators.length} indicator{result.indicators.length !== 1 ? 's' : ''}</span>
                <span>5 algorithms run</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <button
                onClick={() => result && ensemble && downloadReport(result, ensemble, aiText)}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <DownloadIcon className="h-4 w-4" />
                Download report
              </button>
              <a
                href={`/report?url=${encodeURIComponent(result.url)}`}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
              >
                <FlagIcon className="h-4 w-4" />
                Report URL
              </a>
            </div>
          </div>

          <Panel className="mb-6 p-4">
            <div className="mb-3 flex items-center gap-2">
              <IconTile tone={result.threatLevel === 'safe' ? 'green' : result.threatLevel === 'suspicious' ? 'amber' : 'red'}>
                {result.threatLevel === 'safe' ? <ShieldIcon className="h-5 w-5" /> : <AlertIcon className="h-5 w-5" />}
              </IconTile>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Primary finding</h3>
                <p className="text-xs text-slate-500">Plain-language summary before model details</p>
              </div>
            </div>
            {result.indicators.length > 0 ? (
              <p className="text-sm leading-6 text-slate-700">
                RakshNet found {result.indicators.length} risk signal{result.indicators.length !== 1 ? 's' : ''}. Review the evidence below before trusting this destination.
              </p>
            ) : (
              <p className="text-sm leading-6 text-slate-700">
                No obvious phishing indicators were detected. This does not guarantee safety, but the URL passed the current checks.
              </p>
            )}
          </Panel>

          {ensemble && (
            <Panel className="mb-6 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BrainIcon className="h-4 w-4 text-blue-700" />
                  <h3 className="text-sm font-semibold text-slate-800">ML Ensemble</h3>
                  <span className="text-xs text-slate-400">Weighted voting</span>
                </div>
                <button onClick={() => setShowAlgoDetail(!showAlgoDetail)} className="text-xs font-semibold text-blue-700 hover:underline">
                  {showAlgoDetail ? 'Hide details' : 'Show details'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {ensemble.algorithmResults.map((r) => (
                  <div key={r.name} className="rounded-lg border border-slate-100 bg-slate-50 p-2 text-center">
                    <div className="mx-auto mb-1 h-2 w-2 rounded-full" style={{ background: ALGO_COLORS[r.name] }} />
                    <p className="truncate text-xs text-slate-500">{r.name === 'Support Vector Machine' ? 'SVM' : r.name.split(' ')[0]}</p>
                    <p className={`text-sm font-bold ${r.prediction === 'phishing' ? 'text-red-700' : r.prediction === 'suspicious' ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {r.confidence}%
                    </p>
                    <p className="text-xs capitalize text-slate-400">{r.prediction}</p>
                  </div>
                ))}
              </div>

              {showAlgoDetail && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Top features</p>
                  {ensemble.topFeatures.slice(0, 6).map((f) => (
                    <div key={f.feature}>
                      <div className="mb-0.5 flex justify-between text-xs text-slate-600">
                        <span>{f.feature}</span>
                        <span className="font-mono">{(f.importance * 100).toFixed(0)}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100">
                        <div
                          className="h-1.5 rounded-full"
                          style={{
                            width: `${f.importance * 100}%`,
                            background: f.importance > 0.7 ? '#dc2626' : f.importance > 0.4 ? '#d97706' : '#059669',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          )}

          {result.indicators.length > 0 && (
            <div className="mb-6">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">Threat indicators</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {result.indicators.map((ind, i) => <IndicatorCard key={i} indicator={ind} />)}
              </div>
            </div>
          )}

          <Panel className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">AI analysis</span>
              {aiLoading && <span className="text-xs text-slate-400 animate-pulse">Generating...</span>}
            </div>
            <div className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{aiText || result.aiAnalysis}</div>
          </Panel>
        </div>
      )}

      {bulkResults.length > 0 && (
        <Panel className="p-4">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="font-semibold text-slate-800">Bulk results ({bulkResults.length}{loading ? '...' : ''})</h3>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-red-700">{bulkResults.filter((r) => r.threatLevel === 'phishing').length} phishing</span>
              <span className="text-xs font-medium text-amber-700">{bulkResults.filter((r) => r.threatLevel === 'suspicious').length} suspicious</span>
              <span className="text-xs font-medium text-emerald-700">{bulkResults.filter((r) => r.threatLevel === 'safe').length} safe</span>
              {!loading && (
                <button onClick={exportBulkCSV} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50">
                  <DownloadIcon className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            {bulkResults.map((r) => (
              <div key={r.id} className={`flex items-center gap-4 rounded-lg border p-3 ${THREAT_BG[r.threatLevel]}`}>
                <ThreatBadge level={r.threatLevel} size="sm" />
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-700">{r.url}</span>
                <span className="shrink-0 text-xs text-slate-500">{r.confidenceScore}/100</span>
                <span className="shrink-0 text-xs text-slate-400">{r.indicators.length} flags</span>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </PageShell>
  );
};
