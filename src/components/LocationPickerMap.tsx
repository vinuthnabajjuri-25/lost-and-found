import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Navigation, Search } from 'lucide-react';
import { LOCATION_PRESETS, LostFoundItem } from '../types';

interface PickerProps {
  mode: 'picker';
  latitude: number;
  longitude: number;
  locationName: string;
  onChange: (loc: { latitude: number; longitude: number; locationName?: string }) => void;
  height?: string;
}

interface ViewerProps {
  mode: 'viewer';
  items: LostFoundItem[];
  center?: [number, number];
  radiusKm?: number;
  onCenterChange?: (loc: { latitude: number; longitude: number; locationName?: string }) => void;
  onSelectItem?: (item: LostFoundItem) => void;
  height?: string;
}

type Props = PickerProps | ViewerProps;

function createPinIcon(color: string, label: string, draggableHint = false) {
  return L.divIcon({
    className: 'custom-findit-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:${color};color:#fff;font-weight:700;font-size:11px;border:2.5px solid #fff;box-shadow:0 6px 16px rgba(15,23,42,0.38);cursor:${draggableHint ? 'grab' : 'pointer'};">${label}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

async function reverseGeocode(lat: number, lng: number): Promise<string | undefined> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      name?: string;
      address?: {
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        city?: string;
        town?: string;
        state?: string;
      };
      display_name?: string;
    };
    const a = data.address;
    if (data.name) return `${data.name}${a?.city || a?.town ? `, ${a.city || a.town}` : ''}`;
    const parts = [a?.road || a?.neighbourhood || a?.suburb, a?.city || a?.town || a?.state].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
    if (data.display_name) return data.display_name.split(',').slice(0, 2).join(',').trim();
  } catch {
    // offline fallback: keep existing name or coordinates
  }
  return undefined;
}

export const LocationPickerMap: React.FC<Props> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const searchCircleRef = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(props.mode === 'picker' ? props.onChange : props.onCenterChange);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string>('');

  useEffect(() => {
    onChangeRef.current = props.mode === 'picker' ? props.onChange : props.onCenterChange;
  }, [props]);

  const moveLocationAndReverse = async (lat: number, lng: number, explicitName?: string) => {
    const roundedLat = Number(lat.toFixed(5));
    const roundedLng = Number(lng.toFixed(5));
    onChangeRef.current?.({
      latitude: roundedLat,
      longitude: roundedLng,
      locationName: explicitName,
    });
    if (!explicitName) {
      const resolvedName = await reverseGeocode(roundedLat, roundedLng);
      if (resolvedName) {
        onChangeRef.current?.({
          latitude: roundedLat,
          longitude: roundedLng,
          locationName: resolvedName,
        });
      }
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      props.mode === 'picker'
        ? [props.latitude || 37.785, props.longitude || -122.405]
        : props.center || [37.785, -122.405];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 13,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    if (props.mode === 'picker') {
      map.on('click', (e: L.LeafletMouseEvent) => {
        moveLocationAndReverse(e.latlng.lat, e.latlng.lng);
      });
    } else {
      map.on('click', (e: L.LeafletMouseEvent) => {
        if (onChangeRef.current) {
          moveLocationAndReverse(e.latlng.lat, e.latlng.lng);
        }
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      pickerMarkerRef.current = null;
      searchCircleRef.current = null;
    };
  }, []);

  // Update markers & smooth map movement when props change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    if (props.mode === 'picker') {
      const lat = props.latitude || 37.785;
      const lng = props.longitude || -122.405;

      if (!pickerMarkerRef.current) {
        group.clearLayers();
        const marker = L.marker([lat, lng], {
          icon: createPinIcon('#4f46e5', 'PIN', true),
          draggable: true,
          autoPan: true,
        }).addTo(group);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          moveLocationAndReverse(pos.lat, pos.lng);
        });

        pickerMarkerRef.current = marker;
      } else {
        pickerMarkerRef.current.setLatLng([lat, lng]);
      }

      pickerMarkerRef.current.bindPopup(
        `<b>${props.locationName || 'Selected Location'}</b><br/>Drag pin or click map to move<br/>(${lat.toFixed(4)}, ${lng.toFixed(4)})`
      );
      map.panTo([lat, lng], { animate: true, duration: 0.4 });
    } else {
      group.clearLayers();
      pickerMarkerRef.current = null;
      searchCircleRef.current = null;

      const bounds: L.LatLngExpression[] = [];
      for (const item of props.items) {
        if (!item.latitude || !item.longitude) continue;
        const color = item.item_type === 'lost' ? '#1e3a8a' : '#7c3aed';
        const label = item.item_type === 'lost' ? 'L' : 'F';
        const marker = L.marker([item.latitude, item.longitude], {
          icon: createPinIcon(color, label),
        }).addTo(group);

        marker.bindPopup(`
          <div style="min-width:170px;font-family:Inter,sans-serif;">
            <span style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;color:#fff;background:${color};text-transform:uppercase;">${item.item_type}</span>
            <div style="font-weight:700;font-size:13px;margin-top:4px;color:#0f172a;">${item.item_name}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${item.location_name}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">${item.category} • ${item.lost_date || item.found_date || ''}</div>
          </div>
        `);

        if (props.onSelectItem) {
          marker.on('click', () => props.onSelectItem?.(item));
        }
        bounds.push([item.latitude, item.longitude]);
      }

      if (props.center) {
        const [cLat, cLng] = props.center;
        if (props.radiusKm && props.radiusKm > 0) {
          const circle = L.circle([cLat, cLng], {
            radius: props.radiusKm * 1000,
            color: '#7c3aed',
            fillColor: '#8b5cf6',
            fillOpacity: 0.12,
            weight: 2,
          }).addTo(group);
          searchCircleRef.current = circle;

          if (props.onCenterChange) {
            const centerPin = L.marker([cLat, cLng], {
              icon: createPinIcon('#059669', 'YOU', true),
              draggable: true,
            }).addTo(group);
            centerPin.bindPopup('<b>Search Center</b><br/>Drag to move search area');
            centerPin.on('dragend', () => {
              const p = centerPin.getLatLng();
              moveLocationAndReverse(p.lat, p.lng);
            });
          }
          map.panTo([cLat, cLng], { animate: true, duration: 0.4 });
        } else if (bounds.length > 1) {
          map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 14 });
        } else if (bounds.length === 1) {
          map.setView(bounds[0], 14);
        }
      }
    }
  }, [props]);

  const handleGeocodeSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setGeoStatus('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(searchQuery)}`
      );
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (data.length > 0) {
        const lat = Number(Number(data[0].lat).toFixed(5));
        const lng = Number(Number(data[0].lon).toFixed(5));
        const shortName = data[0].display_name.split(',').slice(0, 2).join(',').trim();
        onChangeRef.current?.({
          latitude: lat,
          longitude: lng,
          locationName: shortName,
        });
        mapRef.current?.flyTo([lat, lng], 14, { duration: 0.6 });
        setGeoStatus(`Moved pin to ${shortName}`);
      } else {
        setGeoStatus('Location not found. Try a broader city or landmark name.');
      }
    } catch {
      setGeoStatus('Geocoding unavailable offline — click map or drag the pin to move.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in this browser.');
      return;
    }
    setLocatingGps(true);
    setGeoStatus('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        mapRef.current?.flyTo([lat, lng], 15, { duration: 0.6 });
        await moveLocationAndReverse(lat, lng);
        setGeoStatus('Moved pin to your current GPS location.');
        setLocatingGps(false);
      },
      () => {
        setGeoStatus('GPS permission denied or unavailable.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-3">
      {(props.mode === 'picker' || props.onCenterChange) && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleGeocodeSearch();
                  }
                }}
                placeholder="Search any city, street, or landmark to move pin..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleGeocodeSearch}
              disabled={searching}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Navigation className="h-3.5 w-3.5" />
              {searching ? 'Moving...' : 'Move Pin'}
            </button>
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locatingGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Crosshair className="h-3.5 w-3.5 text-purple-600" />
              {locatingGps ? 'Locating...' : 'Use My GPS'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LOCATION_PRESETS.slice(0, 5).map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  mapRef.current?.flyTo([preset.lat, preset.lng], 14, { duration: 0.5 });
                  onChangeRef.current?.({
                    latitude: preset.lat,
                    longitude: preset.lng,
                    locationName: preset.name,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-600"
              >
                <MapPin className="h-3 w-3 text-indigo-500" />
                {preset.name.split(',')[0]}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        style={{ height: props.height || '300px' }}
        className="w-full overflow-hidden rounded-2xl border border-slate-200 shadow-inner dark:border-slate-800"
      />

      {geoStatus && (
        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{geoStatus}</p>
      )}

      {props.mode === 'picker' && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <strong>Tip:</strong> Drag the blue <strong>PIN</strong>, click anywhere on the map, search any place, or use
          GPS to move the location. Coordinates:{' '}
          <span className="font-mono">
            {props.latitude.toFixed(4)}, {props.longitude.toFixed(4)}
          </span>
        </p>
      )}
    </div>
  );
};
