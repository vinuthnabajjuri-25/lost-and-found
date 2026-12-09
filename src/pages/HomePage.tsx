import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Bot,
  CalendarClock,
  Camera,
  CheckCircle2,
  Cpu,
  Eye,
  FileSearch,
  Lock,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { LostFoundItem } from '../types';

interface StatsResponse {
  totalLost: number;
  totalFound: number;
  successfulRecoveries: number;
  activeUsers: number;
  potentialMatches: number;
  aiEngineStatus: 'ai_model' | 'fallback_engine';
  aiModelName: string;
}

export const HomePage: React.FC = () => {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [recentItems, setRecentItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<StatsResponse>('/stats'),
      apiFetch<{ items: LostFoundItem[] }>('/items'),
    ])
      .then(([s, i]) => {
        setStats(s);
        setRecentItems(i.items.slice(0, 6));
      })
      .finally(() => setLoading(false));
  }, []);

  const howItWorks = [
    {
      step: '01',
      title: 'Report Your Lost or Found Item',
      desc: 'Submit details, upload a photograph, and drop an approximate pin on the interactive map.',
      icon: Camera,
    },
    {
      step: '02',
      title: 'AI Analyzes Images & Descriptions',
      desc: 'Specialized Vision and NLP agents extract colors, structural signatures, and semantic traits.',
      icon: Cpu,
    },
    {
      step: '03',
      title: 'AI Discovers Potential Matches',
      desc: 'Geospatial and temporal agents combine with visual & text scores to rank likely matches.',
      icon: Radar,
    },
    {
      step: '04',
      title: 'Verify Ownership & Recover',
      desc: 'Agent 6 asks private verification questions so finders confirm true ownership before handover.',
      icon: ShieldCheck,
    },
  ];

  const features = [
    {
      title: 'AI Image Recognition',
      desc: 'Compares item photographs across different backgrounds and angles using multimodal Vision AI or dHash + RGB histograms.',
      icon: Eye,
      accent: 'from-indigo-500 to-blue-600',
    },
    {
      title: 'Smart Matching',
      desc: 'Weighted confidence scoring (40% image, 30% description, 20% location, 10% date) with transparent explanations.',
      icon: Sparkles,
      accent: 'from-purple-500 to-indigo-600',
    },
    {
      title: 'Location-Based Search',
      desc: 'Interactive OpenStreetMap integration computes Haversine distances and lets users filter by proximity radius.',
      icon: MapPin,
      accent: 'from-blue-600 to-cyan-500',
    },
    {
      title: 'Intelligent Verification',
      desc: 'Private finder notes stay hidden while Agent 6 challenges claimants with tailored ownership questions.',
      icon: Lock,
      accent: 'from-slate-800 to-indigo-800',
    },
    {
      title: 'Instant Notifications',
      desc: 'Agent 7 alerts owners and finders immediately when high-confidence matches or claim updates occur.',
      icon: BellRing,
      accent: 'from-violet-600 to-fuchsia-600',
    },
    {
      title: 'Secure Item Recovery',
      desc: 'Every approved claim creates an auditable recovery record and transitions both reports to Recovered.',
      icon: CheckCircle2,
      accent: 'from-emerald-500 to-teal-600',
    },
  ];

  return (
    <div className="overflow-hidden">
      {/* HERO SECTION */}
      <section className="relative bg-gradient-to-b from-slate-50 via-indigo-50/40 to-white pt-14 pb-20 dark:from-slate-950 dark:via-indigo-950/25 dark:to-slate-950">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-purple-400/20 blur-3xl dark:bg-purple-700/20" />
        <div className="pointer-events-none absolute top-32 -left-24 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl dark:bg-indigo-700/20" />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm backdrop-blur dark:border-indigo-800 dark:bg-slate-900/80 dark:text-indigo-300">
              <Bot className="h-3.5 w-3.5 text-purple-600" />
              7-Agent Collaborative Lost &amp; Found AI
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.1] dark:text-white">
              Lost Something?{' '}
              <span className="bg-gradient-to-r from-slate-900 via-indigo-700 to-purple-600 bg-clip-text text-transparent dark:from-white dark:via-indigo-300 dark:to-purple-400">
                Let AI Help You Find It.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              An intelligent Lost &amp; Found platform that connects lost belongings with their rightful owners using
              artificial intelligence.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/report-lost"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-700 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-indigo-600/20 transition hover:scale-[1.02] hover:shadow-2xl"
              >
                <FileSearch className="h-4 w-4" />
                Report Lost Item
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/report-found"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-900 shadow-sm transition hover:border-purple-300 hover:bg-purple-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-purple-600"
              >
                <CheckCircle2 className="h-4 w-4 text-purple-600" />
                Report Found Item
              </Link>
            </div>

            {stats && (
              <div className="mt-6 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Active Engine:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">{stats.aiModelName}</span>
              </div>
            )}
          </motion.div>

          {/* AI Visual Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-3xl border border-white/70 bg-white/60 p-3 shadow-2xl shadow-indigo-900/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/60">
              <img
                src="/demo-images/hero-visual.jpg"
                alt="FindIt AI neural matching visual"
                className="h-[340px] sm:h-[400px] w-full rounded-2xl object-cover"
              />
              {/* Floating Glassmorphic Live Match Pill */}
              <div className="glass-panel absolute bottom-7 left-7 right-7 flex items-center justify-between gap-4 rounded-2xl border border-white/60 p-4 shadow-xl dark:border-slate-700/70">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white">
                    <Radar className="h-5 w-5 animate-spin" style={{ animationDuration: '8s' }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      Multi-Agent Match Pipeline
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Vision (40%) • NLP (30%) • Geo (20%) • Date (10%)
                    </p>
                  </div>
                </div>
                <Link
                  to="/matches"
                  className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 dark:bg-indigo-600"
                >
                  Inspect Matches
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* DYNAMIC STATISTICS */}
      <section className="mx-auto max-w-7xl px-4 -mt-6 sm:px-6 lg:px-8 relative z-20">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Total Lost Items', value: stats?.totalLost ?? '—', icon: FileSearch, color: 'text-indigo-600' },
            { label: 'Total Found Items', value: stats?.totalFound ?? '—', icon: Camera, color: 'text-purple-600' },
            {
              label: 'Successful Recoveries',
              value: stats?.successfulRecoveries ?? '—',
              icon: CheckCircle2,
              color: 'text-emerald-600',
            },
            { label: 'Active Users', value: stats?.activeUsers ?? '—', icon: Users, color: 'text-blue-600' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-lg shadow-slate-900/5 transition hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {stat.label}
                </span>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">{stat.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400">
            Workflow
          </span>
          <h2 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
            How FindIt AI Works
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Four coordinated steps from reporting a missing item to verified, fraud-safe recovery.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {howItWorks.map((item) => (
            <div
              key={item.step}
              className="group relative rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-purple-300 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700 transition group-hover:bg-gradient-to-br group-hover:from-indigo-600 group-hover:to-purple-600 group-hover:text-white dark:bg-indigo-950 dark:text-indigo-300">
                  <item.icon className="h-6 w-6" />
                </div>
                <span className="text-2xl font-black text-slate-200 dark:text-slate-800">{item.step}</span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900 dark:text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section className="bg-slate-100/70 py-20 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                Capabilities
              </span>
              <h2 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
                Built for Real-World Recovery
              </h2>
            </div>
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Explore the 7 AI Agents <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${f.accent} text-white shadow-md`}
                >
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RECENT ITEMS */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400">
              Live Feed
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
              Recently Reported Items
            </h2>
          </div>
          <Link
            to="/browse"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          >
            Browse All &amp; Map <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recentItems.map((item) => (
              <div
                key={`${item.item_type}-${item.id}`}
                className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative h-48 overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={item.image_url}
                    alt={item.item_name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase text-white shadow ${
                        item.item_type === 'lost' ? 'bg-slate-900/90' : 'bg-purple-600/90'
                      }`}
                    >
                      {item.item_type}
                    </span>
                    {Boolean(item.is_demo) && (
                      <span className="rounded-full bg-amber-500/95 px-2.5 py-1 text-[10px] font-bold uppercase text-white shadow">
                        Demo Record
                      </span>
                    )}
                  </div>
                  <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-800 backdrop-blur dark:bg-slate-900/90 dark:text-slate-200">
                    {item.category}
                  </span>
                </div>

                <div className="p-5">
                  <h3 className="text-base font-bold text-slate-900 line-clamp-1 dark:text-white">
                    {item.item_name}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                    {item.description}
                  </p>
                  <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">{item.location_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                      <span>{item.lost_date || item.found_date}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
