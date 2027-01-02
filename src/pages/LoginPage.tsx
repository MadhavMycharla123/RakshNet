// src/pages/LoginPage.tsx — RakshNet
import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

type Mode = 'signin' | 'register';

function messageFor(error: unknown): string {
  const messages: Record<string, string> = {
    'auth/unauthorized-domain': 'Google sign-in is unavailable on this domain. Open the official RakshNet site or use email.',
    'auth/popup-blocked': 'Allow pop-ups for RakshNet, then try Google again.',
    'auth/popup-closed-by-user': 'Sign-in was cancelled. You can try again.',
    'auth/network-request-failed': 'Check your connection and try again.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes before trying again.',
    'auth/weak-password': 'Choose a stronger password before continuing.',
    'auth/invalid-email': 'Enter a valid email address.'
  };
  const err = error as { code?: string; message?: string } | null;
  const key = err?.code || err?.message?.match(/auth\/[a-z-]+/)?.[0] || '';
  return messages[key] || 'Could not sign in. Check your details or try a different sign-in method.';
}

export const LoginPage: React.FC = () => {
  const { currentUser, signInWithGoogle, signInWithEmail, registerWithEmail } = useAuth();
  const [mode, setMode]         = useState<Mode>('signin');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [name, setName]         = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const [visible, setVisible] = useState(false);
  if (currentUser) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (mode === 'signin') await signInWithEmail(email.trim(), password);
      else await registerWithEmail(email.trim(), password, name.trim());
    } catch (err: unknown) { setError(messageFor(err));
    } finally { setLoading(false); }
  };

  const handleGoogle = async () => {
    setError(''); setLoading(true);
    try { await signInWithGoogle(); }
    catch (err: unknown) { setError(messageFor(err)); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8" style={{background:'radial-gradient(ellipse at 20% 20%,#12465b,transparent 58%),#071323'}}>
      <div className="w-full max-w-5xl grid lg:grid-cols-2 items-center gap-6 lg:gap-16">
        <header className="text-white">
          <div className="flex items-center gap-3 text-2xl font-bold">
            <svg width="42" height="46" viewBox="0 0 42 46" fill="none" aria-hidden="true"><path d="M21 2 39 9v12q0 14-18 23Q3 35 3 21V9Z" stroke="#60e6ce" strokeWidth="3"/><path d="m12 22 6 6 12-13" stroke="#60e6ce" strokeWidth="3"/></svg>RakshNet
          </div>
          <h1 className="text-3xl lg:text-5xl font-bold tracking-tight mt-5">Check a link before you trust it.</h1>
          <p className="mt-4 text-slate-300 hidden sm:block">Inspect suspicious URLs, review the signals behind each verdict and revisit previous reports.</p>
          <div className="hidden lg:block mt-10 border border-teal-300/30 rounded-2xl p-5 bg-slate-950/30">
            <p className="font-mono text-xs tracking-widest text-teal-300">URL READING PRACTICE</p>
            <p className="my-4 font-mono break-all text-slate-300">https://bank.login.<strong className="text-amber-300 underline">example.org</strong>/verify</p>
            <p className="text-sm text-slate-300">The registered domain is example.org. The words before it can be misleading.</p>
          </div>
        </header>
        <div>
        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-5 sm:p-8 text-slate-900">
          {/* Mode toggle */}
          <div className="flex rounded-lg bg-gray-100 p-1 mb-6">
            {(['signin', 'register'] as Mode[]).map(m => (
              <button key={m} disabled={loading} aria-pressed={mode===m} onClick={() => { setVisible(false); setPassword(''); setMode(m); setError(''); }}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                  mode === m ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-700'
                }`}>
                {m === 'signin' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error} {error.includes('this domain') && <a className="underline" href="https://raksh-net.vercel.app/login">Open RakshNet</a>}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="rn-name" className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input id="rn-name" autoComplete="name" type="text" value={name} onChange={e => setName(e.target.value)}
                  required placeholder="Jane Smith"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            )}
            <div>
              <label htmlFor="rn-email" className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input id="rn-email" autoComplete="email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                required placeholder="you@example.com"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label htmlFor="rn-password" className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <button type="button" aria-pressed={visible} onClick={()=>setVisible(!visible)} className="float-right text-sm font-semibold text-teal-800 px-2 py-1">{visible?'Hide':'Show'} password</button>
              <input id="rn-password" type={visible?'text':'password'} autoComplete={mode==='signin'?'current-password':'new-password'} value={password} onChange={e => setPassword(e.target.value)}
                required placeholder="••••••••" minLength={mode==='register'?6:undefined}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-3 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-medium rounded-lg transition-colors text-sm">
              {loading ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200" /></div>
            <div className="relative flex justify-center"><span className="px-3 bg-white text-xs text-gray-400">or continue with</span></div>
          </div>

          <button onClick={handleGoogle} disabled={loading}
            className="w-full py-2.5 border border-gray-300 hover:border-gray-400 rounded-lg flex items-center justify-center gap-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-60">
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>
        </div>

        <p className="text-center text-slate-300 text-xs mt-6">
          Protecting users from phishing attacks, one URL at a time.
        </p>
        </div>
      </div>
    </div>
  );
};
