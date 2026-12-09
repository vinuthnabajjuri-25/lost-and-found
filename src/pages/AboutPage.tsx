import React from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  Bot,
  CalendarClock,
  Cpu,
  Eye,
  FileText,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const AboutPage: React.FC = () => {
  const agents = [
    {
      num: 'Agent 1',
      name: 'Image Recognition Agent',
      icon: Eye,
      desc: 'Extracts 64-bit structural perceptual hashes (dHash) and center-weighted 27-bin RGB color histograms via Jimp, or calls Gemini Vision multimodal models when configured.',
    },
    {
      num: 'Agent 2',
      name: 'Description Analysis Agent',
      icon: FileText,
      desc: 'Normalizes descriptions with domain synonym expansion (e.g., iPhone ↔ smartphone, billfold ↔ wallet) and computes TF-IDF cosine & Jaccard semantic similarity.',
    },
    {
      num: 'Agent 3',
      name: 'Location Intelligence Agent',
      icon: MapPin,
      desc: 'Calculates exact Haversine geographical distance in kilometers between lost and found coordinates and applies smooth proximity decay.',
    },
    {
      num: 'Agent 4',
      name: 'Date Analysis Agent',
      icon: CalendarClock,
      desc: 'Evaluates temporal causality (items found on or shortly after loss date score highest) and flags improbable reversed timelines.',
    },
    {
      num: 'Agent 5',
      name: 'Matching Agent',
      icon: Sparkles,
      desc: 'Synthesizes signals using configurable weights (default: 40% Image, 30% Description, 20% Location, 10% Date) into Excellent, Possible, or Low Match tiers.',
    },
    {
      num: 'Agent 6',
      name: 'Ownership Verification Agent',
      icon: ShieldCheck,
      desc: 'Generates 3 non-leaking verification questions from private finder notes and scores claimant answers as an advisory signal—never auto-granting ownership.',
    },
    {
      num: 'Agent 7',
      name: 'Notification Agent',
      icon: BellRing,
      desc: 'Dispatches instant database notifications to owners and finders upon high-confidence matches, verification claims, approvals, and recoveries.',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-900 p-8 sm:p-12 text-white shadow-2xl">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-bold">
          <Bot className="h-4 w-4 text-purple-300" /> System Architecture
        </div>
        <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold">
          Inside FindIt AI’s 7-Agent Collaborative Pipeline
        </h1>
        <p className="mt-3 max-w-2xl text-sm sm:text-base text-indigo-100/90 leading-relaxed">
          FindIt AI combines multimodal computer vision, semantic NLP, geospatial intelligence, and human-in-the-loop
          ownership verification to reunite lost items safely.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {agents.map((a) => (
          <div
            key={a.num}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {a.num}
              </span>
              <a.icon className="h-5 w-5 text-purple-600" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{a.name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{a.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6 dark:border-amber-900/50 dark:bg-amber-950/30">
          <h3 className="flex items-center gap-2 text-lg font-bold text-amber-950 dark:text-amber-200">
            <Cpu className="h-5 w-5" /> Honest AI vs. Fallback Transparency
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-amber-900/90 dark:text-amber-200/80">
            When a <code className="font-mono font-bold">GEMINI_API_KEY</code> is configured in <code className="font-mono">.env</code>,
            FindIt AI runs live Gemini Vision &amp; NLP models and tags results as <strong>Live AI Model</strong>. Without an external
            key, it executes our real local CV/NLP engine (perceptual dHash + RGB color histogram + TF-IDF cosine + Haversine)
            and transparently labels every match as <strong>Fallback CV/NLP Engine</strong>.
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 dark:border-emerald-900/50 dark:bg-emerald-950/30">
          <h3 className="flex items-center gap-2 text-lg font-bold text-emerald-950 dark:text-emerald-200">
            <Lock className="h-5 w-5" /> Anti-Fraud Ownership Safeguards
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-emerald-900/90 dark:text-emerald-200/80">
            Found items store secret identifying details privately in SQLite and strip them from all public API responses.
            Confidence percentages never grant automatic ownership—claims require answering Agent 6’s questions and explicit
            approval from the finder or platform administrator.
          </p>
          <Link
            to="/matches"
            className="mt-4 inline-block text-xs font-bold text-emerald-800 underline dark:text-emerald-300"
          >
            Inspect Live Match Results →
          </Link>
        </div>
      </div>
    </div>
  );
};
