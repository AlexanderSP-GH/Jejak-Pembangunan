'use client';

import React, { useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { LocateFixed, MapPin, RotateCcw } from 'lucide-react';
import type { GeoFeatureCollection } from './IndonesiaMap';

interface LocationPinPickerProps {
  geojson: GeoFeatureCollection;
  selectedProvinsiId: number;
  latitude: number | null;
  longitude: number | null;
  onChangeCoords: (lat: number | null, lng: number | null) => void;
}

export function LocationPinPicker({
  geojson,
  selectedProvinsiId,
  latitude,
  longitude,
  onChangeCoords,
}: LocationPinPickerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const selectedFeature = useMemo(
    () => geojson.features.find((f) => f.properties.id_provinsi === selectedProvinsiId) ?? null,
    [geojson, selectedProvinsiId]
  );

  // Fit peta fokus ke provinsi terpilih (atau Indonesia bila tidak ditemukan)
  const { projection, paths } = useMemo(() => {
    const target = (selectedFeature ?? geojson) as unknown as GeoPermissibleObjects;
    const proj = geoMercator().fitExtent(
      [
        [36, 26],
        [564, 234],
      ],
      target
    );
    const pathGen = geoPath(proj);
    const computed = geojson.features.map((f) => ({
      id: f.properties.id_provinsi,
      nama: f.properties.nama_provinsi,
      d: pathGen(f as unknown as GeoPermissibleObjects) || '',
    }));
    return { projection: proj, paths: computed };
  }, [geojson, selectedFeature]);

  const pinPos = useMemo(() => {
    if (latitude === null || longitude === null) return null;
    const pt = projection([longitude, latitude]);
    if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
    return { x: pt[0], y: pt[1] };
  }, [projection, latitude, longitude]);

  function handleMapClick(e: React.MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg || !projection.invert) return;
    const rect = svg.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 600;
    const svgY = ((e.clientY - rect.top) / rect.height) * 260;
    const coords = projection.invert([svgX, svgY]);
    if (coords && Number.isFinite(coords[0]) && Number.isFinite(coords[1])) {
      setGpsError(null);
      onChangeCoords(Number(coords[1].toFixed(6)), Number(coords[0].toFixed(6)));
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung geolokasi GPS.');
      return;
    }
    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeCoords(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
        setLocating(false);
      },
      () => {
        setGpsError('Izin lokasi ditolak atau GPS tidak aktif. Klik langsung pada peta di bawah.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[var(--ink-secondary)]">
          Klik pada area peta untuk menandai titik lokasi (Share Lock)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/50 disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {locating ? 'Mencari GPS...' : 'Lokasi Saat Ini'}
          </button>
          {(latitude !== null || longitude !== null) && (
            <button
              type="button"
              onClick={() => onChangeCoords(null, null)}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border)] px-2.5 text-xs text-[var(--ink-muted)] hover:text-rose-600"
              title="Hapus pin koordinat"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {gpsError && (
        <p className="text-xs text-amber-700 dark:text-amber-300">{gpsError}</p>
      )}

      <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--map-ocean)] shadow-inner">
        <svg
          ref={svgRef}
          viewBox="0 0 600 260"
          onClick={handleMapClick}
          className="aspect-[600/260] w-full cursor-crosshair select-none"
          role="application"
          aria-label="Pemilih titik koordinat laporan"
        >
          <g stroke="var(--border)" strokeOpacity="0.45" strokeWidth="0.6" strokeDasharray="3 3">
            <line x1="0" y1="65" x2="600" y2="65" />
            <line x1="0" y1="130" x2="600" y2="130" />
            <line x1="0" y1="195" x2="600" y2="195" />
            <line x1="150" y1="0" x2="150" y2="260" />
            <line x1="300" y1="0" x2="300" y2="260" />
            <line x1="450" y1="0" x2="450" y2="260" />
          </g>

          <g>
            {paths.map((p) => {
              const isSelected = p.id === selectedProvinsiId;
              return (
                <path
                  key={p.id}
                  d={p.d}
                  fill={isSelected ? 'var(--accent)' : 'var(--tier-0)'}
                  fillOpacity={isSelected ? 0.42 : 0.35}
                  stroke={isSelected ? 'var(--accent)' : 'var(--map-stroke)'}
                  strokeWidth={isSelected ? 1.5 : 0.6}
                />
              );
            })}
          </g>

          {pinPos && (
            <g transform={`translate(${pinPos.x}, ${pinPos.y})`} className="pointer-events-none">
              <circle r="14" fill="var(--signal)" fillOpacity="0.22" />
              <path
                d="M0 0 C-7 -10 -10 -14 -10 -19 A10 10 0 1 1 10 -19 C10 -14 7 -10 0 0 Z"
                fill="var(--signal)"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <circle cy="-19" r="3.5" fill="#ffffff" />
            </g>
          )}
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--ink-muted)]">
            Latitude (Opsional)
          </label>
          <input
            type="number"
            step="0.000001"
            min="-90"
            max="90"
            placeholder="-6.200000"
            value={latitude ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              onChangeCoords(v === '' ? null : Number(v), longitude ?? 106.8);
            }}
            className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 font-mono-num text-xs text-[var(--ink-primary)]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--ink-muted)]">
            Longitude (Opsional)
          </label>
          <input
            type="number"
            step="0.000001"
            min="-180"
            max="180"
            placeholder="106.816666"
            value={longitude ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              onChangeCoords(latitude ?? -6.2, v === '' ? null : Number(v));
            }}
            className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 font-mono-num text-xs text-[var(--ink-primary)]"
          />
        </div>
      </div>

      {latitude !== null && longitude !== null && (
        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)]">
          <MapPin className="h-3.5 w-3.5" />
          <span className="font-mono-num">
            Pin dipilih: {latitude.toFixed(6)}, {longitude.toFixed(6)}
          </span>
        </div>
      )}
    </div>
  );
}
