import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Globe, Mail, MapPin, SearchCheck, Shield, Twitter } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-600 text-white">
                <SearchCheck className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                FindIt <span className="text-purple-600">AI</span>
              </span>
            </Link>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Smart Lost &amp; Found Detective powered by a 7-agent collaborative AI pipeline for visual, semantic,
              geospatial, and verified recovery.
            </p>
            <div className="mt-4 flex items-center gap-3 text-slate-400">
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg p-2 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="GitHub"
              >
                <Github className="h-4 w-4" />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg p-2 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Twitter"
              >
                <Twitter className="h-4 w-4" />
              </a>
              <Link
                to="/about"
                className="rounded-lg p-2 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Architecture"
              >
                <Globe className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/report-lost" className="hover:text-indigo-600 dark:hover:text-indigo-400">Report Lost Item</Link></li>
              <li><Link to="/report-found" className="hover:text-indigo-600 dark:hover:text-indigo-400">Report Found Item</Link></li>
              <li><Link to="/browse" className="hover:text-indigo-600 dark:hover:text-indigo-400">Browse &amp; Map Explorer</Link></li>
              <li><Link to="/matches" className="hover:text-indigo-600 dark:hover:text-indigo-400">AI Match Results</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Account &amp; Trust</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/dashboard" className="hover:text-indigo-600 dark:hover:text-indigo-400">User Dashboard</Link></li>
              <li><Link to="/admin" className="hover:text-indigo-600 dark:hover:text-indigo-400">Admin Moderation</Link></li>
              <li><Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400">7-Agent AI Architecture</Link></li>
              <li><Link to="/auth" className="hover:text-indigo-600 dark:hover:text-indigo-400">Login / Register</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">Contact &amp; Safety</h4>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-purple-600" />
                <span>support@findit-ai.org</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-indigo-600" />
                <span>San Francisco Bay Area Hub</span>
              </li>
              <li className="flex items-start gap-2 text-xs leading-relaxed">
                <Shield className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Private identifying notes &amp; exact personal addresses are never exposed publicly.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row dark:border-slate-800">
          <p>© {new Date().getFullYear()} FindIt AI – Smart Lost &amp; Found Detective. Built for Hackathon Demonstration.</p>
          <p>AI confidence scores indicate similarity, not proof of ownership.</p>
        </div>
      </div>
    </footer>
  );
};
