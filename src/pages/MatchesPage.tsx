import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bot,
  CalendarClock,
  Cpu,
  Eye,
  Info,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AiMatch, CATEGORIES } from '../types';
import { ConfidenceRing, EngineModeBadge } from '../components/ConfidenceRing';
import { VerificationModal } from '../components/VerificationModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const MatchesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [matches, setMatches] = useState<AiMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [tier, setTier] = useState('All');
  const [minScore, setMinScore] = useState(0);
  const [location, setLocation] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [traceMatch, setTraceMatch] = useState<AiMatch | null>(null);
  const [verifyMatch, setVerifyMatch] = useState<AiMatch | null>(null);
  const [recalculating, setRecalculating] = useState(false);

  const loadMatches = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (tier !== 'All') params.set('tier', tier);
    if (minScore > 0) params.set('minScore', String(minScore));
    if (location.trim()) params.set('location', location.trim());
    if (fromDate) params.set('fromDate', fromDate);

    apiFetch<{ matches: AiMatch[] }>(`/matches?${params.toString()}`)
      .then((res) => setMatches(res.matches))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMatches();
  }, [category, tier, minScore, fromDate]);

  const handleRecalculate = async () => {
    if (!user) {
      showToast('Please sign in to trigger live AI recalculation.', 'info');
      return;
    }
    setRecalculating(true);
    try {
      const res = await apiFetch<{ message: string }>('/matches/recalculate', { method: 'POST' });
      showToast(res.message, 'success');
      loadMatches();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Recalculation failed', 'error');
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-100 px-3 py-1 text-xs font-bold uppercase text-purple-800 dark:bg-purple-950 dark:text-purple-300">
            <Sparkles className="h-3.5 w-3.5" /> Multi-Agent Matching Engine
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">AI Match Results</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ranked lost-and-found pairs analyzed across Image, Description, Geospatial, and Temporal agents.
          </p>
        </div>

        <button
          onClick={handleRecalculate}
          disabled={recalculating}
          className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        >
          <RefreshCw className={`h-4 w-4 text-indigo-600 ${recalculating ? 'animate-spin' : ''}`} />
          {recalculating ? 'Running Agents...' : 'Re-Run Multi-Agent Scan'}
        </button>
      </div>

      {/* Disclaimer Banner */}
      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
        <span>
          <strong>Transparency Note:</strong> Confidence scores indicate multi-signal similarity (configurable weights),
          not proof of ownership. True ownership is established exclusively through Agent 6 private verification and
          finder/admin approval.
        </span>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="All">All Match Tiers</option>
          <option value="Excellent Match">Excellent Match (72%+)</option>
          <option value="Possible Match">Possible Match (48–71%)</option>
          <option value="Low Match">Low Match (&lt;48%)</option>
        </select>

        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadMatches()}
          placeholder="Filter by location..."
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />

        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        />

        <div className="flex flex-col justify-center px-1">
          <div className="flex justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
            <span>Min Score</span>
            <span>{minScore}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            className="accent-purple-600"
          />
        </div>
      </div>

      {/* Match Cards */}
      {loading ? (
        <div className="mt-8 space-y-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <Bot className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">No AI Matches Match Your Filters</h3>
          <p className="mt-1 text-sm text-slate-500">Lower the minimum score slider or clear location/date filters.</p>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {matches.map((m) => (
            <div
              key={m.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-md transition hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    {m.lost_category}
                  </span>
                  <EngineModeBadge engineMode={m.engine_mode} modelName={m.model_name} />
                  {m.is_demo && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      DEMO RECORD
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      m.status === 'verified'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : m.status === 'verification_requested'
                          ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {m.status.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  Distance: <strong className="text-slate-800 dark:text-slate-200">{m.distance_km} km</strong>
                </span>
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-12 items-center">
                {/* Side-by-side Items */}
                <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
                  {/* Lost Card */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="relative h-36 overflow-hidden rounded-xl">
                      <img src={m.lost_image_url} alt={m.lost_item_name} className="h-full w-full object-cover" />
                      <span className="absolute top-2 left-2 rounded-full bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        Lost Report
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-slate-900 line-clamp-1 dark:text-white">
                      {m.lost_item_name}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-indigo-600 shrink-0" />
                      <span className="truncate">{m.lost_location_name}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 flex items-center gap-1">
                      <CalendarClock className="h-3 w-3 text-slate-400 shrink-0" /> {m.lost_date}
                    </p>
                  </div>

                  {/* Found Card */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="relative h-36 overflow-hidden rounded-xl">
                      <img src={m.found_image_url} alt={m.found_item_name} className="h-full w-full object-cover" />
                      <span className="absolute top-2 left-2 rounded-full bg-purple-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        Found Report
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-sm font-bold text-slate-900 line-clamp-1 dark:text-white">
                      {m.found_item_name}
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-purple-600 shrink-0" />
                      <span className="truncate">{m.found_location_name}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 flex items-center gap-1">
                      <CalendarClock className="h-3 w-3 text-slate-400 shrink-0" /> {m.found_date}
                    </p>
                  </div>
                </div>

                {/* Confidence & Breakdown */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-5">
                    <ConfidenceRing score={m.total_score} size={88} tier={m.tier} />
                    <div className="flex-1 space-y-2">
                      {[
                        { label: 'Image', score: m.image_score, weight: '40%', color: 'bg-indigo-600' },
                        { label: 'Description', score: m.description_score, weight: '30%', color: 'bg-purple-600' },
                        { label: 'Location', score: m.location_score, weight: '20%', color: 'bg-blue-500' },
                        { label: 'Date', score: m.date_score, weight: '10%', color: 'bg-emerald-500' },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            <span>
                              {bar.label} ({bar.weight})
                            </span>
                            <span>{bar.score}%</span>
                          </div>
                          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${bar.score}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{m.explanation}</p>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setTraceMatch(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5 text-indigo-600" />
                      View Agent Details
                    </button>

                    {m.status === 'verified' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 px-4 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        <ShieldCheck className="h-4 w-4" /> Ownership Verified &amp; Recovered
                      </span>
                    ) : user ? (
                      <button
                        onClick={() => setVerifyMatch(m)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:opacity-95"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Request Verification
                      </button>
                    ) : (
                      <Link
                        to="/auth"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white dark:bg-indigo-600"
                      >
                        Sign In to Verify
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Multi-Agent Trace Modal */}
      {traceMatch && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="h-5 w-5 text-purple-600" />
                  Multi-Agent Orchestrator Trace (Match #{traceMatch.id})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {traceMatch.lost_item_name} ↔ {traceMatch.found_item_name}
                </p>
              </div>
              <button
                onClick={() => setTraceMatch(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {traceMatch.agent_traces.map((trace, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-indigo-600" />
                      {trace.agent}
                    </span>
                    <div className="flex items-center gap-2">
                      {trace.score !== null && (
                        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                          {trace.score}%
                        </span>
                      )}
                      <EngineModeBadge engineMode={trace.engineMode} modelName={trace.modelName} />
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-purple-600 dark:text-purple-400">{trace.role}</p>
                  <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300">{trace.summary}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Engine: {trace.modelName} • Latency: {trace.durationMs}ms
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Verification Modal */}
      {verifyMatch && (
        <VerificationModal
          match={verifyMatch}
          onClose={() => setVerifyMatch(null)}
          onSubmitted={loadMatches}
        />
      )}
    </div>
  );
};
