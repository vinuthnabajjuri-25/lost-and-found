import React, { useEffect, useState } from 'react';
import { CalendarClock, Filter, Grid, Lock, Map as MapIcon, MapPin, Search, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { CATEGORIES, LOCATION_PRESETS, LostFoundItem } from '../types';
import { LocationPickerMap } from '../components/LocationPickerMap';

export const BrowseItemsPage: React.FC = () => {
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [radiusKm, setRadiusKm] = useState<number>(0);
  const [centerLoc, setCenterLoc] = useState<{ lat: number; lng: number; name: string }>({
    lat: LOCATION_PRESETS[0].lat,
    lng: LOCATION_PRESETS[0].lng,
    name: LOCATION_PRESETS[0].name,
  });
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [selectedItem, setSelectedItem] = useState<LostFoundItem | null>(null);

  const fetchItems = () => {
    setLoading(true);
    const params = new URLSearchParams({ type: typeFilter, category, status });
    if (search.trim()) params.set('search', search.trim());
    if (radiusKm > 0) {
      params.set('lat', String(centerLoc.lat));
      params.set('lng', String(centerLoc.lng));
      params.set('radiusKm', String(radiusKm));
    }
    apiFetch<{ items: LostFoundItem[] }>(`/items?${params.toString()}`)
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchItems();
  }, [typeFilter, category, status, radiusKm, centerLoc.lat, centerLoc.lng]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">Browse Lost &amp; Found Items</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search reports, filter by proximity distance, and explore locations on the interactive map.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              viewMode === 'grid'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Grid className="h-3.5 w-3.5" /> Cards
          </button>
          <button
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              viewMode === 'map'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" /> Interactive Map
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchItems()}
              placeholder="Search item name, color, landmark..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'lost' | 'found')}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">All Reports</option>
            <option value="lost">Lost Only</option>
            <option value="found">Found Only</option>
          </select>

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

          <button
            onClick={fetchItems}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700 dark:bg-indigo-600"
          >
            <Filter className="h-4 w-4" /> Apply Search
          </button>
        </div>

        {/* Geo Radius Filter */}
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-purple-600" /> Distance Filter:
          </span>
          <select
            value={
              LOCATION_PRESETS.findIndex((p) => p.lat === centerLoc.lat && p.lng === centerLoc.lng)
            }
            onChange={(e) => {
              const idx = Number(e.target.value);
              if (idx >= 0) {
                const p = LOCATION_PRESETS[idx];
                setCenterLoc({ lat: p.lat, lng: p.lng, name: p.name });
              }
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value={-1}>Custom Map Pin ({centerLoc.name.split(',')[0]})</option>
            {LOCATION_PRESETS.map((p, idx) => (
              <option key={p.name} value={idx}>
                Near {p.name.split(',')[0]}
              </option>
            ))}
          </select>
          <select
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value={0}>Any Distance</option>
            <option value={1}>Within 1 km</option>
            <option value={3}>Within 3 km</option>
            <option value={10}>Within 10 km</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="All">All Statuses</option>
            <option value="active">Active</option>
            <option value="matched">AI Matched</option>
            <option value="recovered">Recovered</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <Search className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">No Matching Reports Found</h3>
          <p className="mt-1 text-sm text-slate-500">Try widening your distance filter or clearing search keywords.</p>
        </div>
      ) : viewMode === 'map' ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="h-3 w-3 rounded-full bg-blue-900" /> Lost Item (L)
              </span>
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="h-3 w-3 rounded-full bg-purple-600" /> Found Item (F)
              </span>
            </div>
            <span className="text-slate-500">Showing {items.length} pinned item(s)</span>
          </div>
          <LocationPickerMap
            mode="viewer"
            items={items}
            center={[centerLoc.lat, centerLoc.lng]}
            radiusKm={radiusKm}
            onCenterChange={(loc) => {
              setCenterLoc({
                lat: loc.latitude,
                lng: loc.longitude,
                name: loc.locationName || `${loc.latitude.toFixed(3)}, ${loc.longitude.toFixed(3)}`,
              });
              if (radiusKm === 0) setRadiusKm(3);
            }}
            onSelectItem={(item) => setSelectedItem(item)}
            height="500px"
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={`${item.item_type}-${item.id}`}
              onClick={() => setSelectedItem(item)}
              className="cursor-pointer group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative h-48 overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={item.image_url}
                  alt={item.item_name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase text-white ${
                      item.item_type === 'lost' ? 'bg-slate-900/90' : 'bg-purple-600/90'
                    }`}
                  >
                    {item.item_type}
                  </span>
                  {Boolean(item.is_demo) && (
                    <span className="rounded-full bg-amber-500/95 px-2.5 py-1 text-[10px] font-bold uppercase text-white">
                      Demo
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                      item.status === 'recovered'
                        ? 'bg-emerald-500 text-white'
                        : item.status === 'matched'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white/90 text-slate-800'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              </div>

              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {item.category}
                  </span>
                  {item.distance_km !== undefined && (
                    <span className="text-[11px] font-semibold text-purple-600">{item.distance_km} km away</span>
                  )}
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900 line-clamp-1 dark:text-white">
                  {item.item_name}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                  {item.description}
                </p>
                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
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

      {/* Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-bold uppercase text-white">
                    {selectedItem.item_type}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">{selectedItem.category}</span>
                  {Boolean(selectedItem.is_demo) && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      Demo Record
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {selectedItem.item_name}
                </h2>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <img
              src={selectedItem.image_url}
              alt={selectedItem.item_name}
              className="mt-4 h-64 w-full rounded-2xl object-cover"
            />

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {selectedItem.description}
            </p>

            <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800/60 sm:grid-cols-2">
              <div>
                <span className="font-bold text-slate-500">Location:</span>{' '}
                <span className="text-slate-900 dark:text-white">{selectedItem.location_name}</span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Date:</span>{' '}
                <span className="text-slate-900 dark:text-white">
                  {selectedItem.lost_date || selectedItem.found_date}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Reporter:</span>{' '}
                <span className="text-slate-900 dark:text-white">{selectedItem.reporter_name}</span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Status:</span>{' '}
                <span className="uppercase font-bold text-indigo-600">{selectedItem.status}</span>
              </div>
            </div>

            {selectedItem.item_type === 'found' && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-purple-200 bg-purple-50/70 p-3.5 text-xs text-purple-900 dark:border-purple-900 dark:bg-purple-950/40 dark:text-purple-200">
                <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Private identifying characteristics of found items are intentionally hidden from public listings. Use AI
                  Matches to request ownership verification.
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
