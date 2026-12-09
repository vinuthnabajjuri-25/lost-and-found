import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flag,
  Lock,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EngineModeBadge } from '../components/ConfidenceRing';

interface AdminData {
  stats: {
    totalUsers: number;
    totalLost: number;
    totalFound: number;
    recoveries: number;
    pendingVerifications: number;
  };
  users: Array<{
    id: number;
    name: string;
    email: string;
    role: 'user' | 'admin';
    city: string;
    is_suspended: number;
    created_at: string;
  }>;
  reports: Array<{
    id: number;
    item_type: 'lost' | 'found';
    item_name: string;
    category: string;
    location_name: string;
    status: string;
    is_flagged: number;
    is_demo: number;
    reporter_name: string;
  }>;
  recentMatches: Array<{
    id: number;
    total_score: number;
    image_score: number;
    description_score: number;
    location_score: number;
    date_score: number;
    tier: string;
    engine_mode: 'ai_model' | 'fallback_engine';
    model_name: string;
    status: string;
    lost_item_name: string;
    found_item_name: string;
  }>;
  verifications: Array<{
    id: number;
    status: string;
    ai_verification_confidence: number;
    lost_item_name: string;
    found_item_name: string;
    claimant_name: string;
    finder_name: string;
    private_identifying_details: string;
    claimant_answers: string[];
  }>;
  analytics: {
    categoryStats: Array<{ category: string; lost: number; found: number }>;
    matchTierStats: Array<{ tier: string; count: number }>;
  };
  weights: { image: number; description: number; location: number; date: number };
  aiEngineStatus: 'ai_model' | 'fallback_engine';
}

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<'analytics' | 'verifications' | 'reports' | 'users' | 'ai'>('analytics');
  const [weights, setWeights] = useState({ image: 40, description: 30, location: 20, date: 10 });
  const [savingWeights, setSavingWeights] = useState(false);

  const loadAdmin = () => {
    apiFetch<AdminData>('/dashboard/admin')
      .then((res) => {
        setData(res);
        setWeights({
          image: Math.round(res.weights.image * 100),
          description: Math.round(res.weights.description * 100),
          location: Math.round(res.weights.location * 100),
          date: Math.round(res.weights.date * 100),
        });
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Admin load failed', 'error'));
  };

  useEffect(() => {
    if (user?.role === 'admin') loadAdmin();
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-3 text-2xl font-extrabold">Admin Console Restricted</h1>
          <p className="mt-2 text-sm text-slate-500">
            This dashboard requires Administrator privileges. Sign in with the Demo Admin account on the Login page.
          </p>
          <Link to="/auth" className="mt-5 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveWeights = async () => {
    setSavingWeights(true);
    try {
      const res = await apiFetch<{ message: string }>('/matches/weights', {
        method: 'PUT',
        body: JSON.stringify(weights),
      });
      showToast(res.message, 'success');
      loadAdmin();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update weights', 'error');
    } finally {
      setSavingWeights(false);
    }
  };

  const handleFlagReport = async (type: 'lost' | 'found', id: number, currentlyFlagged: boolean) => {
    await apiFetch(`/admin/items/${type}/${id}/flag`, {
      method: 'PATCH',
      body: JSON.stringify({ isFlagged: !currentlyFlagged }),
    });
    showToast(currentlyFlagged ? 'Report unflagged.' : 'Report flagged as suspicious.', 'info');
    loadAdmin();
  };

  const handleDeleteReport = async (type: 'lost' | 'found', id: number) => {
    await apiFetch(`/items/${type}/${id}`, { method: 'DELETE' });
    showToast('Report removed.', 'success');
    loadAdmin();
  };

  const handleToggleSuspend = async (uid: number, isSuspended: boolean) => {
    try {
      await apiFetch(`/admin/users/${uid}`, {
        method: 'PATCH',
        body: JSON.stringify({ isSuspended: !isSuspended }),
      });
      showToast(isSuspended ? 'User reactivated.' : 'User suspended.', 'info');
      loadAdmin();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  const handleAdminResolve = async (vid: number, decision: 'approved' | 'rejected') => {
    await apiFetch(`/verifications/${vid}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, notes: 'Resolved by platform administrator.' }),
    });
    showToast(`Claim ${decision} by Admin.`, 'success');
    loadAdmin();
  };

  const maxCatVal = Math.max(
    1,
    ...(data?.analytics.categoryStats.map((c) => Math.max(c.lost, c.found)) || [1])
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-bold uppercase text-purple-800 dark:bg-purple-950 dark:text-purple-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Protected Admin Console
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            Platform Operations &amp; AI Analytics
          </h1>
        </div>
        {data && <EngineModeBadge engineMode={data.aiEngineStatus} />}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: 'Registered Users', val: data?.stats.totalUsers ?? 0, icon: Users },
          { label: 'Lost Reports', val: data?.stats.totalLost ?? 0, icon: AlertTriangle },
          { label: 'Found Reports', val: data?.stats.totalFound ?? 0, icon: Activity },
          { label: 'Recoveries', val: data?.stats.recoveries ?? 0, icon: CheckCircle2 },
          { label: 'Pending Verifications', val: data?.stats.pendingVerifications ?? 0, icon: Flag },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{k.label}</span>
              <k.icon className="h-4 w-4 text-purple-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">{k.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'analytics', label: 'Analytics & AI Weights' },
          { id: 'verifications', label: `Verifications & Disputes (${data?.verifications.length ?? 0})` },
          { id: 'reports', label: `Manage Reports (${data?.reports.length ?? 0})` },
          { id: 'users', label: `Manage Users (${data?.users.length ?? 0})` },
          { id: 'ai', label: 'AI Matching Monitor' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
              tab === t.id
                ? 'bg-slate-900 text-white dark:bg-purple-600'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && data && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Category Chart */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-base font-bold mb-5">
              <BarChart3 className="h-5 w-5 text-indigo-600" /> Reports by Category (Lost vs Found)
            </h3>
            <div className="space-y-4">
              {data.analytics.categoryStats.map((c) => (
                <div key={c.category}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span>{c.category}</span>
                    <span className="text-slate-500">
                      Lost: {c.lost} • Found: {c.found}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${(c.lost / maxCatVal) * 100}%` }}
                      />
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-purple-500"
                        style={{ width: `${(c.found / maxCatVal) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-3">AI Match Tier Distribution</h4>
              <div className="grid grid-cols-3 gap-3">
                {data.analytics.matchTierStats.map((t) => (
                  <div key={t.tier} className="rounded-2xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
                    <p className="text-xl font-extrabold text-slate-900 dark:text-white">{t.count}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{t.tier}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Configurable AI Weights */}
          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <Sliders className="h-5 w-5 text-purple-600" /> Configurable Matching Weights
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Adjust Agent 5 scoring weights (auto-normalized to 100%) and recalculate all active matches.
            </p>
            <div className="mt-5 space-y-4">
              {(
                [
                  { key: 'image', label: 'Agent 1: Image Similarity' },
                  { key: 'description', label: 'Agent 2: Description NLP' },
                  { key: 'location', label: 'Agent 3: Location Distance' },
                  { key: 'date', label: 'Agent 4: Date Proximity' },
                ] as const
              ).map((item) => (
                <div key={item.key}>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span>{item.label}</span>
                    <span className="text-indigo-600">{weights[item.key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={weights[item.key]}
                    onChange={(e) => setWeights({ ...weights, [item.key]: Number(e.target.value) })}
                    className="w-full accent-purple-600"
                  />
                </div>
              ))}
            </div>
            <button
              onClick={handleSaveWeights}
              disabled={savingWeights}
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 py-2.5 text-sm font-bold text-white shadow hover:opacity-95 disabled:opacity-60"
            >
              {savingWeights ? 'Recalculating Matches...' : 'Save Weights & Recalculate'}
            </button>
          </div>
        </div>
      )}

      {tab === 'verifications' && data && (
        <div className="space-y-4">
          {data.verifications.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              No verification requests in database yet.
            </div>
          ) : (
            data.verifications.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">
                      Claim #{v.id}: {v.found_item_name} — Claimant: {v.claimant_name} (Finder: {v.finder_name})
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Private Finder Notes: <strong>{v.private_identifying_details}</strong>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      Claimant Answers: {v.claimant_answers.join(' | ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase dark:bg-slate-800">
                      {v.status}
                    </span>
                    {v.status !== 'approved' && (
                      <>
                        <button
                          onClick={() => handleAdminResolve(v.id, 'approved')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleAdminResolve(v.id, 'rejected')}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reports' && data && (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.reports.map((r) => (
                <tr key={`${r.item_type}-${r.id}`}>
                  <td className="px-4 py-3 font-bold uppercase">{r.item_type}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{r.item_name}</div>
                    <div className="text-slate-500">
                      {r.category} • {r.location_name} {r.is_demo ? '• DEMO' : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">{r.reporter_name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold uppercase dark:bg-slate-800">
                      {r.status}
                    </span>
                    {Boolean(r.is_flagged) && (
                      <span className="ml-1.5 rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                        FLAGGED
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 flex gap-2">
                    <button
                      onClick={() => handleFlagReport(r.item_type, r.id, Boolean(r.is_flagged))}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-2.5 py-1 font-semibold text-amber-700"
                    >
                      <Flag className="h-3 w-3" /> {r.is_flagged ? 'Unflag' : 'Flag'}
                    </button>
                    <button
                      onClick={() => handleDeleteReport(r.item_type, r.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-600"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && data && (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-bold">{u.name}</td>
                  <td className="px-4 py-3 text-slate-500">{u.email}</td>
                  <td className="px-4 py-3 uppercase font-bold">{u.role}</td>
                  <td className="px-4 py-3">
                    {u.is_suspended ? (
                      <span className="text-rose-600 font-bold">Suspended</span>
                    ) : (
                      <span className="text-emerald-600 font-bold">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.id !== user.id && (
                      <button
                        onClick={() => handleToggleSuspend(u.id, Boolean(u.is_suspended))}
                        className="rounded-lg border border-slate-200 px-3 py-1 font-semibold hover:bg-slate-100 dark:border-slate-700"
                      >
                        {u.is_suspended ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'ai' && data && (
        <div className="space-y-3">
          {data.recentMatches.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="font-bold text-sm text-slate-900 dark:text-white">
                  {m.lost_item_name} ↔ {m.found_item_name}
                </p>
                <p className="mt-1 text-slate-500">
                  Img {m.image_score}% • Desc {m.description_score}% • Loc {m.location_score}% • Date {m.date_score}%
                </p>
              </div>
              <div className="flex items-center gap-3">
                <EngineModeBadge engineMode={m.engine_mode} modelName={m.model_name} />
                <span className="rounded-full bg-indigo-100 px-3 py-1 font-extrabold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                  {m.total_score}% ({m.tier})
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
