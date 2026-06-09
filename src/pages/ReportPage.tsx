// src/pages/ReportPage.tsx
import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { submitReport } from '../services/scanService';
import { ReportedURL } from '../types';

const CATEGORIES: { value: ReportedURL['category']; label: string; desc: string }[] = [
  { value: 'phishing',  label: 'Phishing',      desc: 'Fake login page / credential theft' },
  { value: 'malware',   label: 'Malware',        desc: 'Downloads malicious software' },
  { value: 'scam',      label: 'Scam',           desc: 'Fake prize / investment fraud' },
  { value: 'spam',      label: 'Spam',           desc: 'Unsolicited / bulk spam link' },
  { value: 'other',     label: 'Other',          desc: 'Other malicious activity' }
];

export const ReportPage: React.FC = () => {
  const { currentUser, appUser } = useAuth();
  const [url, setUrl]           = useState('');
  const [category, setCategory] = useState<ReportedURL['category']>('phishing');
  const [description, setDesc]  = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim() || !description.trim()) return;
    setError(''); setLoading(true);
    try {
      await submitReport(url, currentUser!.uid, appUser!.email, category, description);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message ?? 'Submission failed');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <div className="text-5xl mb-4">✅</div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">Report Submitted</h2>
      <p className="text-gray-500 text-sm mb-6">
        Thank you! Our analyst team will review this URL. Community reports help keep everyone safer.
      </p>
      <button
        onClick={() => { setSubmitted(false); setUrl(''); setDesc(''); }}
        className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
      >
        Report Another URL
      </button>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Report a Malicious URL</h1>
        <p className="text-gray-500 text-sm mt-1">
          Help protect the community by reporting phishing links, scams, and malware URLs.
        </p>
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6 flex gap-3">
        <span className="text-blue-500 text-lg shrink-0">ℹ</span>
        <div className="text-sm text-blue-800">
          <p className="font-medium mb-1">Community Threat Intelligence</p>
          <p>Reports are reviewed by our analyst team. Verified threats are added to our detection database to protect all users.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 bg-white rounded-xl border border-gray-200 p-6">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
        )}

        {/* URL */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Malicious URL *</label>
          <input
            type="text" value={url} onChange={e => setUrl(e.target.value)} required
            placeholder="https://suspicious-site.tk/fake-login"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Category *</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORIES.map(c => (
              <button
                key={c.value} type="button"
                onClick={() => setCategory(c.value)}
                className={`p-3 rounded-lg border text-left transition-all ${
                  category === c.value
                    ? 'border-blue-500 bg-blue-50 shadow-sm'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <p className="text-sm font-medium text-gray-900">{c.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{c.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
          <textarea
            value={description} onChange={e => setDesc(e.target.value)} required
            rows={4}
            placeholder="Describe what this URL does — e.g. 'Fake PayPal login page asking for credit card details. Received via SMS claiming my account was suspended.'"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-400 mt-1">{description.length}/500 characters</p>
        </div>

        <div className="flex items-center gap-4 pt-2">
          <button
            type="submit" disabled={loading || !url.trim() || !description.trim()}
            className="px-6 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg font-medium text-sm transition-colors"
          >
            {loading ? 'Submitting…' : '⚑ Submit Report'}
          </button>
          <p className="text-xs text-gray-400">Reports are anonymous to other users</p>
        </div>
      </form>
    </div>
  );
};
