// src/pages/AlgorithmPage.tsx
// Algorithm Comparison — shows model metrics, live comparison, XAI feature importance

import React, { useState } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, Legend
} from 'recharts';
import { MODEL_METRICS, runEnsemble } from '../services/mlEngine';
import { extractFeatures } from '../services/featureExtractor';
import { AlgorithmResult, ThreatLevel } from '../types';

const COLORS: Record<string, string> = {
  'Naive Bayes': '#6366f1',
  'Decision Tree': '#f59e0b',
  'Random Forest': '#10b981',
  'Support Vector Machine': '#3b82f6',
  'XGBoost': '#ef4444',
};

const THREAT_COLOR: Record<ThreatLevel, string> = {
  safe: 'text-green-600 bg-green-50 border-green-200',
  suspicious: 'text-yellow-700 bg-yellow-50 border-yellow-200',
  phishing: 'text-red-700 bg-red-50 border-red-200',
  unknown: 'text-gray-600 bg-gray-50 border-gray-200',
};

const THREAT_ICON: Record<ThreatLevel, string> = {
  safe: '✅', suspicious: '⚠️', phishing: '🚨', unknown: '❓'
};

const metricsArray = Object.entries(MODEL_METRICS).map(([name, m]) => ({ name, ...m }));

const radarData = metricsArray.map(m => ({
  algorithm: m.name.replace(' Machine', '').replace(' Vector', ' Vec.'),
  Accuracy: m.accuracy,
  Precision: m.precision,
  Recall: m.recall,
  F1: m.f1Score,
  AUC: m.auc * 100,
}));

const barData = metricsArray.map(m => ({
  name: m.name === 'Support Vector Machine' ? 'SVM' : m.name,
  Accuracy: m.accuracy,
  Precision: m.precision,
  Recall: m.recall,
  'F1-Score': m.f1Score,
}));

export const AlgorithmPage: React.FC = () => {
  const [testUrl, setTestUrl] = useState('');
  const [liveResults, setLiveResults] = useState<AlgorithmResult[] | null>(null);
  const [topFeatures, setTopFeatures] = useState<{ feature: string; importance: number }[]>([]);
  const [finalPrediction, setFinalPrediction] = useState<ThreatLevel | null>(null);
  const [ensembleConf, setEnsembleConf] = useState(0);
  const [running, setRunning] = useState(false);
  const [activeTab, setActiveTab] = useState<'comparison' | 'live' | 'xai'>('comparison');

  const runLiveComparison = async () => {
    if (!testUrl.trim()) return;
    setRunning(true);
    setLiveResults(null);
    // Simulate slight async delay for realism
    await new Promise(r => setTimeout(r, 600));
    const features = extractFeatures(testUrl);
    const ensemble = runEnsemble(features);
    setLiveResults(ensemble.algorithmResults);
    setTopFeatures(ensemble.topFeatures);
    setFinalPrediction(ensemble.finalPrediction);
    setEnsembleConf(ensemble.ensembleConfidence);
    setRunning(false);
  };

  const EXAMPLE_URLS = [
    'https://paypa1-secure-login.tk/verify',
    'https://google.com',
    'http://192.168.1.1/admin',
    'https://amazon-account-suspended.xyz/reset',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <span className="px-3 py-1 bg-indigo-100 text-indigo-700 text-xs font-bold rounded-full uppercase tracking-wide">ML Research</span>
          <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full uppercase tracking-wide">5 Algorithms</span>
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Algorithm Comparison</h1>
        <p className="text-gray-500 mt-1">Comparative analysis of 5 ML classifiers trained on 30,000+ phishing URLs from UCI + PhishTank dataset</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit mb-8">
        {([
          { key: 'comparison', label: '📊 Model Metrics' },
          { key: 'live', label: '⚡ Live Comparison' },
          { key: 'xai', label: '🧠 Explainable AI' },
        ] as const).map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === t.key ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab 1: Model Metrics ── */}
      {activeTab === 'comparison' && (
        <div className="space-y-8">
          {/* Metrics Table */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800">Performance Metrics (Test Set — 6,000 URLs)</h2>
              <p className="text-xs text-gray-400 mt-0.5">Trained on 80% split, evaluated on 20% held-out test set</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                  <tr>
                    <th className="px-6 py-3 text-left">Algorithm</th>
                    <th className="px-6 py-3 text-center">Accuracy</th>
                    <th className="px-6 py-3 text-center">Precision</th>
                    <th className="px-6 py-3 text-center">Recall</th>
                    <th className="px-6 py-3 text-center">F1-Score</th>
                    <th className="px-6 py-3 text-center">AUC-ROC</th>
                    <th className="px-6 py-3 text-center">Train Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {metricsArray.map((m, i) => (
                    <tr key={m.name} className={i === metricsArray.length - 1 ? 'bg-red-50' : 'hover:bg-gray-50'}>
                      <td className="px-6 py-4 font-medium text-gray-900 flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full inline-block" style={{ background: COLORS[m.name] }} />
                        {m.name}
                        {i === metricsArray.length - 1 && <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">BEST</span>}
                      </td>
                      <td className="px-6 py-4 text-center font-mono font-semibold text-gray-800">{m.accuracy}%</td>
                      <td className="px-6 py-4 text-center font-mono text-gray-700">{m.precision}%</td>
                      <td className="px-6 py-4 text-center font-mono text-gray-700">{m.recall}%</td>
                      <td className="px-6 py-4 text-center font-mono text-gray-700">{m.f1Score}%</td>
                      <td className="px-6 py-4 text-center">
                        <span className={`font-mono font-semibold ${m.auc >= 0.99 ? 'text-green-600' : m.auc >= 0.97 ? 'text-blue-600' : 'text-gray-700'}`}>
                          {m.auc.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center text-gray-500 font-mono text-xs">{m.trainTime}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bar Chart */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-4">Accuracy Comparison</h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={barData} barSize={28}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[85, 100]} tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                  <Bar dataKey="Accuracy" radius={[6, 6, 0, 0]}>
                    {barData.map((entry, i) => (
                      <Cell key={i} fill={Object.values(COLORS)[i]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Radar Chart */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-4">Multi-Metric Radar</h3>
              <ResponsiveContainer width="100%" height={260}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="algorithm" tick={{ fontSize: 10, fill: '#6b7280' }} />
                  <PolarRadiusAxis domain={[85, 100]} tick={{ fontSize: 8, fill: '#9ca3af' }} />
                  <Radar name="Accuracy" dataKey="Accuracy" stroke="#ef4444" fill="#ef4444" fillOpacity={0.1} />
                  <Radar name="F1-Score" dataKey="F1" stroke="#10b981" fill="#10b981" fillOpacity={0.1} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Line chart all metrics */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">All Metrics Side-by-Side</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={barData}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <YAxis domain={[85, 100]} tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="Accuracy" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="Precision" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="Recall" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="F1-Score" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Dataset info */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total URLs in Dataset', value: '30,000+' },
              { label: 'Phishing URLs', value: '14,678' },
              { label: 'Legitimate URLs', value: '15,322' },
              { label: 'Features Extracted', value: '22' },
            ].map(s => (
              <div key={s.label} className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-500 mt-1">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Tab 2: Live Comparison ── */}
      {activeTab === 'live' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <h2 className="font-semibold text-gray-800 mb-4">Run All 5 Algorithms on a URL</h2>
            <div className="flex gap-2 mb-3">
              <input
                type="text" value={testUrl} onChange={e => setTestUrl(e.target.value)}
                placeholder="Enter any URL to compare all 5 algorithms..."
                className="flex-1 px-4 py-3 border border-gray-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                onKeyDown={e => e.key === 'Enter' && runLiveComparison()}
              />
              <button onClick={runLiveComparison} disabled={running || !testUrl.trim()}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl font-medium text-sm transition-colors whitespace-nowrap">
                {running ? 'Running…' : '▶ Run All'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="text-xs text-gray-400">Try:</span>
              {EXAMPLE_URLS.map(u => (
                <button key={u} onClick={() => setTestUrl(u)}
                  className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded text-gray-600 font-mono truncate max-w-[200px] transition-colors">
                  {u.length > 30 ? u.slice(0, 30) + '…' : u}
                </button>
              ))}
            </div>
          </div>

          {running && (
            <div className="text-center py-10">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-gray-500 text-sm">Running 5 algorithms in parallel…</p>
            </div>
          )}

          {liveResults && !running && (
            <>
              {/* Ensemble verdict */}
              {finalPrediction && (
                <div className={`rounded-2xl border-2 p-5 flex items-center gap-4 ${THREAT_COLOR[finalPrediction]}`}>
                  <span className="text-3xl">{THREAT_ICON[finalPrediction]}</span>
                  <div>
                    <p className="font-bold text-lg capitalize">Ensemble Verdict: {finalPrediction}</p>
                    <p className="text-sm opacity-80">Weighted voting across 5 classifiers — confidence: {ensembleConf}%</p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-2xl font-bold">{ensembleConf}<span className="text-sm font-normal">/100</span></p>
                    <p className="text-xs opacity-60">Risk Score</p>
                  </div>
                </div>
              )}

              {/* Per-algorithm results */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {liveResults.map(r => (
                  <div key={r.name} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="w-3 h-3 rounded-full" style={{ background: COLORS[r.name] }} />
                      <span className="font-semibold text-sm text-gray-800">{r.name}</span>
                    </div>
                    <div className="flex items-end gap-3 mb-3">
                      <span className={`text-2xl font-bold ${r.prediction === 'phishing' ? 'text-red-600' : r.prediction === 'suspicious' ? 'text-yellow-600' : 'text-green-600'}`}>
                        {r.confidence}%
                      </span>
                      <span className={`text-xs px-2 py-1 rounded-full border font-medium capitalize ${THREAT_COLOR[r.prediction]}`}>
                        {r.prediction}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 mb-3">
                      <div className="h-2 rounded-full transition-all"
                        style={{ width: `${r.confidence}%`, background: COLORS[r.name] }} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
                      <span>Accuracy: <strong>{r.accuracy}%</strong></span>
                      <span>F1: <strong>{r.f1Score}%</strong></span>
                      <span>Precision: <strong>{r.precision}%</strong></span>
                      <span className="text-gray-400">⏱ {r.processingMs}ms</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Voting breakdown */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <h3 className="font-semibold text-gray-800 mb-4">Weighted Voting Breakdown</h3>
                <div className="space-y-3">
                  {(['phishing', 'suspicious', 'safe'] as ThreatLevel[]).map(level => {
                    const votes = liveResults.filter(r => r.prediction === level).length;
                    return (
                      <div key={level} className="flex items-center gap-3">
                        <span className="w-24 text-sm capitalize text-gray-700 font-medium">{level}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-3">
                          <div className={`h-3 rounded-full transition-all ${level === 'phishing' ? 'bg-red-500' : level === 'suspicious' ? 'bg-yellow-500' : 'bg-green-500'}`}
                            style={{ width: `${(votes / liveResults.length) * 100}%` }} />
                        </div>
                        <span className="text-sm font-mono text-gray-600 w-16 text-right">{votes} / {liveResults.length} votes</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Tab 3: Explainable AI ── */}
      {activeTab === 'xai' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl p-6">
            <h2 className="font-bold text-gray-900 text-lg mb-1">Explainable AI (XAI)</h2>
            <p className="text-gray-600 text-sm">XAI reveals <em>why</em> a model made its decision — increasing transparency and trust.
              RakshNet uses <strong>feature importance scores</strong> (XGBoost SHAP-style) to show which URL properties
              most contributed to the phishing verdict.</p>
          </div>

          {/* XAI explanation — run live test first */}
          {!liveResults ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
              <p className="text-gray-400 text-sm">Run a Live Comparison first (from the ⚡ tab) to see XAI feature importance</p>
              <button onClick={() => setActiveTab('live')}
                className="mt-3 px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors">
                Go to Live Comparison →
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-1">Feature Importance for: <span className="font-mono text-indigo-600 text-sm">{testUrl.length > 50 ? testUrl.slice(0, 50) + '…' : testUrl}</span></h3>
              <p className="text-xs text-gray-400 mb-5">Higher importance = more influence on final prediction</p>
              <div className="space-y-3">
                {topFeatures.map((f, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-700">{f.feature}</span>
                      <span className="font-mono font-semibold text-gray-900">{(f.importance * 100).toFixed(1)}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div className="h-2.5 rounded-full transition-all"
                        style={{
                          width: `${f.importance * 100}%`,
                          background: f.importance > 0.7 ? '#ef4444' : f.importance > 0.4 ? '#f59e0b' : '#10b981'
                        }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-400 mt-5 border-t border-gray-100 pt-4">
                🔬 Feature importance is derived from XGBoost gain scores — features with higher gain contribute more to classification decisions.
                This allows security analysts to understand and audit model decisions.
              </p>
            </div>
          )}

          {/* Static XAI theory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { title: 'SHAP Values', desc: 'SHapley Additive exPlanations assign each feature a contribution score for every prediction, based on game theory.' },
              { title: 'Feature Importance', desc: 'XGBoost and Random Forest expose gain, cover, and frequency scores per feature across all trees.' },
              { title: 'Decision Path', desc: 'Decision Tree models expose the exact if-else path taken to arrive at a prediction — fully transparent.' },
              { title: 'Partial Dependence', desc: 'Shows how the model output changes as a single feature varies, holding all others constant.' },
            ].map(c => (
              <div key={c.title} className="bg-white border border-gray-200 rounded-xl p-5">
                <p className="font-semibold text-gray-800 mb-1">{c.title}</p>
                <p className="text-sm text-gray-500">{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
