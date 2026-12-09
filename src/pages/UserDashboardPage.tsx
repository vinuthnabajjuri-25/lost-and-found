import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Edit3,
  FileSearch,
  Lock,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCog,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LostFoundItem, VerificationRequest } from '../types';

interface UserDashData {
  stats: {
    totalReports: number;
    lostCount: number;
    foundCount: number;
    potentialMatches: number;
    recoveredCount: number;
  };
  myLost: LostFoundItem[];
  myFound: LostFoundItem[];
  myMatches: Array<{
    id: number;
    total_score: number;
    tier: string;
    lost_item_name: string;
    lost_image_url: string;
    found_item_name: string;
    found_image_url: string;
    status: string;
  }>;
  myVerifications: VerificationRequest[];
}

export const UserDashboardPage: React.FC = () => {
  const { user, notifications, markAllNotificationsRead, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'lost';
  const [tab, setTab] = useState(initialTab);
  const [data, setData] = useState<UserDashData | null>(null);
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit modal state
  const [editing, setEditing] = useState<{ type: 'lost' | 'found'; item: LostFoundItem } | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLoc, setEditLoc] = useState('');

  // Profile form state
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [profileCity, setProfileCity] = useState(user?.city || '');
  const [newPassword, setNewPassword] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [dash, ver] = await Promise.all([
        apiFetch<UserDashData>('/dashboard/user'),
        apiFetch<{ verifications: VerificationRequest[] }>('/verifications'),
      ]);
      setData(dash);
      setVerifications(ver.verifications);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfilePhone(user.phone || '');
      setProfileCity(user.city || '');
      loadDashboard();
    }
  }, [user]);

  const handleDelete = async (type: 'lost' | 'found', id: number) => {
    if (!confirm('Delete this report permanently?')) return;
    try {
      await apiFetch(`/items/${type}/${id}`, { method: 'DELETE' });
      showToast('Report deleted.', 'success');
      loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiFetch(`/items/${editing.type}/${editing.item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ itemName: editName, description: editDesc, locationName: editLoc }),
      });
      showToast('Report updated & AI matches refreshed.', 'success');
      setEditing(null);
      loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const handleReviewClaim = async (id: number, decision: 'approved' | 'rejected' | 'disputed') => {
    const notes =
      decision === 'approved'
        ? 'Ownership details matched private finder record.'
        : prompt(`Optional note for ${decision} decision:`) || '';
    try {
      const res = await apiFetch<{ message: string }>(`/verifications/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes }),
      });
      showToast(res.message, 'success');
      loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review failed', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ message: string }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          city: profileCity,
          newPassword: newPassword || undefined,
        }),
      });
      setNewPassword('');
      await refreshUser();
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Profile update failed', 'error');
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-10 w-10 text-indigo-600" />
          <h1 className="mt-3 text-2xl font-extrabold">Protected Dashboard</h1>
          <p className="mt-2 text-sm text-slate-500">Please sign in to access your reports, AI matches, and claims.</p>
          <Link to="/auth" className="mt-5 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const switchTab = (next: string) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Welcome, {user.name}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your lost &amp; found filings, review ownership claims, and track recoveries.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            to="/report-lost"
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 dark:bg-indigo-600"
          >
            + Report Lost
          </Link>
          <Link
            to="/report-found"
            className="rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-purple-700"
          >
            + Report Found
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {[
          { label: 'Total Reports', val: data?.stats.totalReports ?? 0, icon: FileSearch },
          { label: 'Lost Items', val: data?.stats.lostCount ?? 0, icon: ShieldAlert },
          { label: 'Found Items', val: data?.stats.foundCount ?? 0, icon: PackageCheck },
          { label: 'Potential Matches', val: data?.stats.potentialMatches ?? 0, icon: Sparkles },
          { label: 'Recovered Items', val: data?.stats.recoveredCount ?? 0, icon: CheckCircle2 },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{k.label}</span>
              <k.icon className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">{k.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: 'lost', label: `My Lost Items (${data?.myLost.length ?? 0})` },
          { id: 'found', label: `My Found Items (${data?.myFound.length ?? 0})` },
          { id: 'matches', label: `AI Suggested Matches (${data?.myMatches.length ?? 0})` },
          { id: 'verifications', label: `Verification Requests (${verifications.length})` },
          { id: 'notifications', label: `Notifications (${notifications.length})` },
          { id: 'profile', label: 'Profile Settings' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => switchTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
              tab === t.id
                ? 'bg-indigo-600 text-white shadow'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      ) : (
        <>
          {(tab === 'lost' || tab === 'found') && (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {(tab === 'lost' ? data?.myLost : data?.myFound)?.map((item) => (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <img src={item.image_url} alt={item.item_name} className="h-44 w-full object-cover" />
                  <div className="p-5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-indigo-600">{item.category}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {item.status}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">{item.item_name}</h3>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.description}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      {item.location_name} • {item.lost_date || item.found_date}
                    </p>
                    <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        onClick={() => {
                          setEditing({ type: tab === 'lost' ? 'lost' : 'found', item });
                          setEditName(item.item_name);
                          setEditDesc(item.description);
                          setEditLoc(item.location_name);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(tab === 'lost' ? 'lost' : 'found', item.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-rose-200 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {(tab === 'lost' ? data?.myLost : data?.myFound)?.length === 0 && (
                <div className="col-span-full rounded-3xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500 dark:border-slate-700">
                  No {tab} reports yet. Click the report button above to file one!
                </div>
              )}
            </div>
          )}

          {tab === 'matches' && (
            <div className="space-y-4">
              {data?.myMatches.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500">
                  No suggested matches yet.
                </div>
              ) : (
                data?.myMatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-4">
                      <img src={m.lost_image_url} alt={m.lost_item_name} className="h-14 w-14 rounded-xl object-cover" />
                      <img src={m.found_image_url} alt={m.found_item_name} className="h-14 w-14 rounded-xl object-cover" />
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {m.lost_item_name} ↔ {m.found_item_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {m.total_score}% ({m.tier}) • Status: {m.status}
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/matches"
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      Inspect &amp; Verify
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'verifications' && (
            <div className="space-y-4">
              {verifications.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500">
                  No verification claims submitted or received yet.
                </div>
              ) : (
                verifications.map((v) => {
                  const isFinder = v.finder_user_id === user.id;
                  return (
                    <div
                      key={v.id}
                      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                        <div>
                          <span className="text-xs font-bold uppercase text-purple-600">
                            {isFinder ? 'Incoming Claim to Review' : 'Your Submitted Claim'}
                          </span>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {v.found_item_name} (Claimant: {v.claimant_name})
                          </h3>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                            v.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : v.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {v.status.replace('_', ' ')}
                        </span>
                      </div>

                      <div className="mt-4 space-y-2 text-xs">
                        {v.ai_questions.map((q, i) => (
                          <div key={i} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                            <p className="font-semibold text-slate-700 dark:text-slate-200">Q: {q}</p>
                            <p className="mt-1 text-slate-600 dark:text-slate-300">
                              A: {v.claimant_answers[i] || '—'}
                            </p>
                          </div>
                        ))}
                      </div>

                      {isFinder && v.private_identifying_details && (
                        <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
                          <p className="font-bold text-indigo-900 dark:text-indigo-200">
                            Your Private Notes: {v.private_identifying_details}
                          </p>
                          <p className="mt-1 text-indigo-700 dark:text-indigo-300">
                            Agent 6 Advisory Match ({v.ai_verification_confidence}%): {v.private_comparison_summary}
                          </p>
                        </div>
                      )}

                      {v.status === 'approved' && (
                        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          Approved! Item marked Recovered. Contact email:{' '}
                          {isFinder ? v.claimant_email : v.finder_email}
                        </div>
                      )}

                      {isFinder && v.status === 'pending_review' && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            onClick={() => handleReviewClaim(v.id, 'approved')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <ShieldCheck className="h-4 w-4" /> Approve &amp; Mark Recovered
                          </button>
                          <button
                            onClick={() => handleReviewClaim(v.id, 'rejected')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                          >
                            <XCircle className="h-4 w-4" /> Reject Claim
                          </button>
                          <button
                            onClick={() => handleReviewClaim(v.id, 'disputed')}
                            className="rounded-xl border border-amber-300 px-4 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 dark:text-amber-300"
                          >
                            Escalate Dispute to Admin
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold flex items-center gap-2">
                  <Bell className="h-4 w-4 text-purple-600" /> Notification History
                </h3>
                <button
                  onClick={() => markAllNotificationsRead()}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  Mark all as read
                </button>
              </div>
              <div className="space-y-2.5">
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-500 py-8 text-center">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-3.5 text-xs ${
                        n.is_read
                          ? 'border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                          : 'border-indigo-200 bg-indigo-50/60 dark:border-indigo-900 dark:bg-indigo-950/30'
                      }`}
                    >
                      <p className="font-bold text-slate-900 dark:text-white">{n.title}</p>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-xl space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="flex items-center gap-2 text-lg font-bold">
                <UserCog className="h-5 w-5 text-indigo-600" /> Profile Settings
              </h3>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">Phone</label>
                  <input
                    type="text"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">City</label>
                  <input
                    type="text"
                    value={profileCity}
                    onChange={(e) => setProfileCity(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">New Password (Optional)</label>
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                Save Changes
              </button>
            </form>
          )}
        </>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-lg font-bold">Edit {editing.type === 'lost' ? 'Lost' : 'Found'} Report</h3>
            <input
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <textarea
              rows={3}
              required
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              required
              value={editLoc}
              onChange={(e) => setEditLoc(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">
                Save &amp; Refresh Matches
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
