import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Lock,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { CATEGORIES, LOCATION_PRESETS } from '../types';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { ConfidenceRing, EngineModeBadge } from '../components/ConfidenceRing';

interface ReportPageProps {
  mode: 'lost' | 'found';
}

interface SubmitResult {
  message: string;
  imageAnalysis: {
    palette: string[];
    tags: string[];
    engineMode: 'ai_model' | 'fallback_engine';
    modelName: string;
  };
  matches: Array<{
    matchId: number;
    totalScore: number;
    tier: string;
    engineMode: 'ai_model' | 'fallback_engine';
    modelName: string;
    explanation: string;
    distanceKm: number;
  }>;
}

export const ReportItemPage: React.FC<ReportPageProps> = ({ mode }) => {
  const { user, refreshNotifications } = useAuth();
  const { showToast } = useToast();

  const isLost = mode === 'lost';
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<string>('Wallets');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [locationName, setLocationName] = useState(LOCATION_PRESETS[0].name);
  const [latitude, setLatitude] = useState(LOCATION_PRESETS[0].lat);
  const [longitude, setLongitude] = useState(LOCATION_PRESETS[0].lng);
  const [identifyingDetails, setIdentifyingDetails] = useState('');
  const [contactInfo, setContactInfo] = useState(user?.email || '');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiFetch<{ imageUrl: string }>('/items/upload', {
        method: 'POST',
        body: fd,
      });
      setImageUrl(res.imageUrl);
      showToast('Photo uploaded and ready for AI analysis!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !description.trim() || !locationName.trim()) {
      showToast('Please complete all required fields.', 'error');
      return;
    }
    if (!isLost && !identifyingDetails.trim()) {
      showToast('Please enter private identifying characteristics to protect true ownership.', 'error');
      return;
    }

    setSubmitting(true);
    setResult(null);
    try {
      const endpoint = isLost ? '/items/lost' : '/items/found';
      const payload = isLost
        ? {
            itemName,
            category,
            description,
            imageUrl,
            lostDate: date,
            locationName,
            latitude,
            longitude,
            identifyingDetails,
            contactInfo,
          }
        : {
            itemName,
            category,
            description,
            imageUrl,
            foundDate: date,
            locationName,
            latitude,
            longitude,
            privateIdentifyingDetails: identifyingDetails,
            contactInfo,
          };

      const res = await apiFetch<SubmitResult>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setResult(res);
      await refreshNotifications();
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit report', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <Lock className="mx-auto h-12 w-12 text-indigo-600" />
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">
            Sign In to {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Authentication keeps reports accountable, powers instant match notifications, and protects private
            ownership verification.
          </p>
          <Link
            to="/auth"
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-3 text-sm font-bold text-white shadow-lg"
          >
            Login / Use 1-Click Demo Account <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase ${
            isLost
              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
              : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isLost ? 'Lost Item Filing' : 'Found Item Filing'}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">
          {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          {isLost
            ? 'Upload a photo and description — our 7-agent AI orchestrator immediately searches all found reports.'
            : 'Help reunite a lost item. Your private identifying details stay hidden from public view.'}
        </p>
      </div>

      {result ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6 rounded-3xl border border-emerald-200 bg-white p-8 shadow-xl dark:border-emerald-900/50 dark:bg-slate-900"
        >
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Report Saved &amp; Analyzed by FindIt AI
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{result.message}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Bot className="h-4 w-4 text-indigo-600" /> Agent 1 Image Recognition Summary
              </span>
              <EngineModeBadge
                engineMode={result.imageAnalysis.engineMode}
                modelName={result.imageAnalysis.modelName}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {result.imageAnalysis.palette.map((c) => (
                <span
                  key={c}
                  className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                >
                  Color: {c}
                </span>
              ))}
              {result.imageAnalysis.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 border border-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
                >
                  #{t}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Discovered Candidate Matches ({result.matches.length})
            </h3>
            {result.matches.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                No close matches found right now. Agent 7 will automatically notify you when a matching report arrives!
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {result.matches.slice(0, 4).map((m) => (
                  <div
                    key={m.matchId}
                    className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <ConfidenceRing score={m.totalScore} size={72} tier={m.tier} />
                    <div className="flex-1 min-w-0">
                      <EngineModeBadge engineMode={m.engineMode} modelName={m.modelName} />
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                        {m.explanation}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/matches"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              View Full AI Matches <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/dashboard"
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Go to My Dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setItemName('');
                setDescription('');
                setIdentifyingDetails('');
                setImageUrl('');
              }}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-indigo-600 hover:underline"
            >
              Submit Another Report
            </button>
          </div>
        </motion.div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={isLost ? 'e.g., Black Leather Bifold Wallet' : 'e.g., Found Black Leather Wallet'}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              Description *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include brand, color, size, material, and visible exterior features..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              Upload Item Photograph
            </label>
            <div className="grid gap-4 sm:grid-cols-2 items-center">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-800/40">
                <UploadCloud className="h-8 w-8 text-indigo-600" />
                <span className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {uploading ? 'Uploading & Analyzing...' : 'Click to upload JPG / PNG photo'}
                </span>
                <span className="mt-1 text-xs text-slate-500">Max 8MB • Used by Agent 1 Vision AI</span>
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>

              <div className="flex h-40 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800">
                {imageUrl ? (
                  <img src={imageUrl} alt="Uploaded preview" className="h-full w-full object-cover" />
                ) : (
                  <div className="text-center text-xs text-slate-400 px-4">
                    <Camera className="mx-auto h-7 w-7 mb-1.5 opacity-60" />
                    Preview appears here (or select a sample image below for quick testing)
                  </div>
                )}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Quick test photo:</span>
              {[
                { label: 'Wallet', url: isLost ? '/demo-images/lost-wallet.jpg' : '/demo-images/found-wallet.jpg' },
                { label: 'Backpack', url: isLost ? '/demo-images/lost-backpack.jpg' : '/demo-images/found-backpack.jpg' },
                { label: 'Phone', url: isLost ? '/demo-images/lost-phone.jpg' : '/demo-images/found-phone.jpg' },
                { label: 'Watch', url: isLost ? '/demo-images/lost-watch.jpg' : '/demo-images/found-watch.jpg' },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setImageUrl(s.url)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                {isLost ? 'Lost Date *' : 'Found Date *'}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                {isLost ? 'Lost Location Name *' : 'Found Location Name *'}
              </label>
              <input
                type="text"
                required
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="Neighborhood, station, or landmark"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Interactive Leaflet Map */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              Pin Approximate Location on Map
            </label>
            <LocationPickerMap
              mode="picker"
              latitude={latitude}
              longitude={longitude}
              locationName={locationName}
              onChange={(loc) => {
                setLatitude(loc.latitude);
                setLongitude(loc.longitude);
                if (loc.locationName) setLocationName(loc.locationName);
              }}
            />
          </div>

          {/* Identifying details */}
          <div
            className={`rounded-2xl border p-4 ${
              isLost
                ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
                : 'border-purple-200 bg-purple-50/60 dark:border-purple-900/60 dark:bg-purple-950/30'
            }`}
          >
            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
              {!isLost && <Lock className="h-3.5 w-3.5 text-purple-600" />}
              {isLost
                ? 'Additional Identifying Details (for matching & verification)'
                : 'Private Identifying Characteristics * (Hidden from Public)'}
            </label>
            <textarea
              rows={2}
              required={!isLost}
              value={identifyingDetails}
              onChange={(e) => setIdentifyingDetails(e.target.value)}
              placeholder={
                isLost
                  ? 'Cards inside, engraving, lockscreen wallpaper, stickers, serial digits...'
                  : 'Enter secret marks, contents, or serial details only the true owner knows. NEVER shown publicly!'
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
              Contact Information (Kept Private Until Verification Approval)
            </label>
            <input
              type="text"
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="Email or preferred phone"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-700 py-3.5 text-sm font-bold text-white shadow-xl transition hover:opacity-95 disabled:opacity-60"
          >
            <Bot className="h-4 w-4" />
            {submitting
              ? 'Running 7-Agent AI Analysis & Matching...'
              : isLost
                ? 'Submit Lost Report & Run AI Match'
                : 'Submit Found Report & Scan Lost Items'}
          </button>
        </form>
      )}
    </div>
  );
};
