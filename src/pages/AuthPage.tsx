import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';

type Mode = 'login' | 'register' | 'forgot';

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [generatedToken, setGeneratedToken] = useState('');
  const [busy, setBusy] = useState(false);

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleDemoLogin = async (demoEmail: string, demoPass: string, dest = '/dashboard') => {
    setBusy(true);
    try {
      const user = await login(demoEmail, demoPass);
      showToast(`Signed in as ${user.name}`, 'success');
      navigate(dest);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo login failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        showToast(`Welcome back, ${user.name}!`, 'success');
        navigate(user.role === 'admin' ? '/admin' : '/dashboard');
      } else if (mode === 'register') {
        const user = await register({ name, email, password, phone, city });
        showToast(`Account created for ${user.name}!`, 'success');
        navigate('/dashboard');
      } else if (mode === 'forgot') {
        if (!generatedToken && !resetToken) {
          const res = await apiFetch<{ message: string; demoResetToken?: string }>('/auth/forgot-password', {
            method: 'POST',
            body: JSON.stringify({ email }),
          });
          showToast(res.message, 'info');
          if (res.demoResetToken) {
            setGeneratedToken(res.demoResetToken);
            setResetToken(res.demoResetToken);
          }
        } else {
          const res = await apiFetch<{ message: string }>('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ token: resetToken, newPassword }),
          });
          showToast(res.message, 'success');
          setMode('login');
          setGeneratedToken('');
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication error', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center px-4 py-12 sm:px-6">
      <div className="grid w-full gap-8 lg:grid-cols-12">
        {/* Left: Demo Credentials Card for Hackathon Judges */}
        <div className="lg:col-span-5 flex flex-col justify-center rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-900 p-8 text-white shadow-2xl">
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" /> Hackathon Quick Access
          </div>
          <h2 className="mt-4 text-2xl font-extrabold">One-Click Demo Accounts</h2>
          <p className="mt-2 text-sm text-indigo-100/80 leading-relaxed">
            Test the complete Lost &amp; Found multi-agent workflow, ownership verification review, and admin analytics
            instantly.
          </p>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('alex@findit.ai', 'DemoUser123!', '/dashboard')}
              className="w-full rounded-2xl border border-white/15 bg-white/10 p-3.5 text-left transition hover:bg-white/20"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Alex Rivera (Lost Reporter)</span>
                <span className="rounded-full bg-indigo-500/40 px-2 py-0.5 text-[10px] font-bold">USER</span>
              </div>
              <p className="mt-1 text-xs text-indigo-200">alex@findit.ai • DemoUser123!</p>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('maya@findit.ai', 'DemoUser123!', '/dashboard')}
              className="w-full rounded-2xl border border-white/15 bg-white/10 p-3.5 text-left transition hover:bg-white/20"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Maya Chen (Finder Reviewer)</span>
                <span className="rounded-full bg-purple-500/40 px-2 py-0.5 text-[10px] font-bold">FINDER</span>
              </div>
              <p className="mt-1 text-xs text-indigo-200">maya@findit.ai • DemoUser123!</p>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('admin@findit.ai', 'AdminFindIt123!', '/admin')}
              className="w-full rounded-2xl border border-amber-300/30 bg-amber-500/15 p-3.5 text-left transition hover:bg-amber-500/25"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-amber-300" /> Jordan Vance (Admin)
                </span>
                <span className="rounded-full bg-amber-400/30 px-2 py-0.5 text-[10px] font-bold text-amber-100">
                  ADMIN
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-100/80">admin@findit.ai • AdminFindIt123!</p>
            </button>
          </div>
        </div>

        {/* Right: Auth Form */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-xl py-2 text-xs sm:text-sm font-bold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-xl py-2 text-xs sm:text-sm font-bold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className={`flex-1 rounded-xl py-2 text-xs sm:text-sm font-bold transition ${
                mode === 'forgot'
                  ? 'bg-white text-slate-900 shadow dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Reset Password
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      Phone (Optional)
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (415) 555-0199"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="San Francisco, CA"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            )}

            {mode === 'forgot' && (generatedToken || resetToken) && (
              <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
                <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  Local Demo Reset Token Generated: <code className="font-mono">{generatedToken}</code>
                </p>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (6+ characters)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-700 py-3 text-sm font-bold text-white shadow-lg transition hover:opacity-95 disabled:opacity-60"
            >
              {mode === 'login' && <LogIn className="h-4 w-4" />}
              {mode === 'register' && <UserPlus className="h-4 w-4" />}
              {mode === 'forgot' && <KeyRound className="h-4 w-4" />}
              {busy
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Free Account'
                    : generatedToken
                      ? 'Update Password'
                      : 'Request Reset Token'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
