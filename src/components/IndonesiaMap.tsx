'use client';

import React, { useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { formatIndicatorValue, formatNumber, getScoreTier } from '@/lib/format';

export interface ProvinceGeoProps {
  id_provinsi: number;
  kode_peta: string;
  nama_provinsi: string;
}

export interface GeoFeature {
  type: 'Feature';
  properties: ProvinceGeoProps;
  geometry: GeoPermissibleObjects;
}

export interface GeoFeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

export interface MapMetricItem {
  id_provinsi: number;
  nama_provinsi: string;
  skor_tampil: number | null;
  nilai_aktual?: number | null;
  satuan?: string;
  kelengkapan_persen: number;
  status_kelayakan: string;
  peringkat?: number | null;
  wilayah_dob?: boolean;
  is_kontekstual?: boolean;
}

interface IndonesiaMapProps {
  geojson: GeoFeatureCollection;
  itemsByProvince: Record<number, MapMetricItem>;
  selectedProvinceId: number | null;
  onSelectProvince: (idProvinsi: number) => void;
  metricLabel: string;
  isContextualMode?: boolean;
}

export function IndonesiaMap({
  geojson,
  itemsByProvince,
  selectedProvinceId,
  onSelectProvince,
  metricLabel,
  isContextualMode = false,
}: IndonesiaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [hovered, setHovered] = useState<{
    id: number;
    x: number;
    y: number;
  } | null>(null);

  const { paths, centroids } = useMemo(() => {
    const projection = geoMercator().fitExtent(
      [
        [18, 16],
        [982, 368],
      ],
      geojson as unknown as GeoPermissibleObjects
    );
    const pathGen = geoPath(projection);
    const computedPaths: {
      id_provinsi: number;
      kode_peta: string;
      nama_provinsi: string;
      d: string;
    }[] = [];
    const computedCentroids: Record<number, [number, number]> = {};

    for (const feature of geojson.features) {
      const d = pathGen(feature as unknown as GeoPermissibleObjects) || '';
      const c = pathGen.centroid(feature as unknown as GeoPermissibleObjects);
      const id = feature.properties.id_provinsi;
      computedPaths.push({
        id_provinsi: id,
        kode_peta: feature.properties.kode_peta,
        nama_provinsi: feature.properties.nama_provinsi,
        d,
      });
      if (Number.isFinite(c[0]) && Number.isFinite(c[1])) {
        computedCentroids[id] = [c[0], c[1]];
      }
    }
    return { paths: computedPaths, centroids: computedCentroids };
  }, [geojson]);

  // Untuk mode kontekstual (luas / penduduk), hitung skala relatif visual saja
  const contextualRange = useMemo(() => {
    if (!isContextualMode) return { min: 0, max: 1 };
    const vals = Object.values(itemsByProvince)
      .map((i) => i.nilai_aktual)
      .filter((v): v is number => v !== null && v !== undefined && Number.isFinite(v));
    if (vals.length === 0) return { min: 0, max: 1 };
    return { min: Math.min(...vals), max: Math.max(...vals) };
  }, [isContextualMode, itemsByProvince]);

  function getFillColor(idProvinsi: number): string {
    const item = itemsByProvince[idProvinsi];
    if (!item) return 'var(--tier-0)';

    if (isContextualMode) {
      if (item.nilai_aktual === null || item.nilai_aktual === undefined) return 'var(--tier-0)';
      const ratio =
        contextualRange.max > contextualRange.min
          ? (item.nilai_aktual - contextualRange.min) / (contextualRange.max - contextualRange.min)
          : 0.5;
      if (ratio >= 0.6) return 'var(--tier-5)';
      if (ratio >= 0.35) return 'var(--tier-4)';
      if (ratio >= 0.15) return 'var(--tier-3)';
      return 'var(--tier-2)';
    }

    if (item.skor_tampil === null || item.skor_tampil === undefined) {
      return 'var(--tier-0)';
    }
    return getScoreTier(item.skor_tampil).colorVar;
  }

  function handleWheel(e: React.WheelEvent) {
    if (!e.ctrlKey && Math.abs(e.deltaY) < 40) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    setZoom((z) => Math.min(4.5, Math.max(1, Number((z * factor).toFixed(2)))));
  }

  function handlePointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  }

  function handlePointerMove(e: React.PointerEvent) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect && hovered) {
      setHovered((prev) =>
        prev
          ? {
              ...prev,
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            }
          : null
      );
    }
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPan({ x: dragStart.current.panX + dx, y: dragStart.current.panY + dy });
  }

  function handlePointerUp() {
    setDragging(false);
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  const hoveredItem = hovered ? itemsByProvince[hovered.id] : null;

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--map-ocean)]">
      {/* Grid koordinat tipis */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setDragging(false);
          setHovered(null);
        }}
        className={`relative aspect-[1000/390] w-full min-h-[260px] select-none overflow-hidden ${
          dragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-default'
        }`}
      >
        <svg
          viewBox="0 0 1000 390"
          className="h-full w-full"
          role="img"
          aria-label={`Peta Choropleth 38 Provinsi Indonesia untuk ${metricLabel}`}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: dragging ? 'none' : 'transform 160ms ease-out',
          }}
        >
          {/* Garis koordinat dekoratif fungsional */}
          <g stroke="var(--border)" strokeOpacity="0.45" strokeWidth="0.6" strokeDasharray="3 4">
            <line x1="0" y1="98" x2="1000" y2="98" />
            <line x1="0" y1="195" x2="1000" y2="195" />
            <line x1="0" y1="292" x2="1000" y2="292" />
            <line x1="250" y1="0" x2="250" y2="390" />
            <line x1="500" y1="0" x2="500" y2="390" />
            <line x1="750" y1="0" x2="750" y2="390" />
          </g>

          <g>
            {paths.map((feat) => {
              const isSelected = selectedProvinceId === feat.id_provinsi;
              const isHovered = hovered?.id === feat.id_provinsi;
              return (
                <path
                  key={feat.id_provinsi}
                  d={feat.d}
                  tabIndex={0}
                  role="button"
                  aria-label={`${feat.nama_provinsi}${
                    itemsByProvince[feat.id_provinsi]?.skor_tampil !== null &&
                    itemsByProvince[feat.id_provinsi]?.skor_tampil !== undefined
                      ? `, skor ${formatNumber(itemsByProvince[feat.id_provinsi]?.skor_tampil, 1)}`
                      : ', data belum tersedia'
                  }`}
                  fill={getFillColor(feat.id_provinsi)}
                  fillOpacity={isHovered || isSelected ? 1 : 0.92}
                  stroke={isSelected ? 'var(--ink-primary)' : 'var(--map-stroke)'}
                  strokeWidth={isSelected ? 1.6 / zoom : isHovered ? 1.2 / zoom : 0.55 / zoom}
                  className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                  onMouseEnter={(e) => {
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (rect) {
                      setHovered({
                        id: feat.id_provinsi,
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                      });
                    }
                  }}
                  onFocus={() => {
                    const c = centroids[feat.id_provinsi];
                    if (c && containerRef.current) {
                      const rect = containerRef.current.getBoundingClientRect();
                      setHovered({
                        id: feat.id_provinsi,
                        x: (c[0] / 1000) * rect.width,
                        y: (c[1] / 390) * rect.height,
                      });
                    }
                  }}
                  onBlur={() => setHovered(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProvince(feat.id_provinsi);
                    }
                  }}
                  onClick={() => onSelectProvince(feat.id_provinsi)}
                />
              );
            })}
          </g>
        </svg>

        {/* Kontrol Zoom */}
        <div className="absolute right-3 top-3 flex flex-col gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)]/95 p-1 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.5, Number((z * 1.35).toFixed(2))))}
            aria-label="Perbesar peta"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z / 1.35).toFixed(2))))}
            aria-label="Perkecil peta"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Atur ulang posisi peta"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Tooltip Mengambang */}
        {hovered && hoveredItem && (
          <div
            className="pointer-events-none absolute z-20 w-56 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/96 p-3 shadow-lg backdrop-blur-md"
            style={{
              left: Math.min(
                Math.max(12, hovered.x + 14),
                (containerRef.current?.clientWidth || 600) - 236
              ),
              top: Math.max(12, hovered.y - 76),
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-sm font-bold text-[var(--ink-primary)]">
                {hoveredItem.nama_provinsi}
              </p>
              {hoveredItem.peringkat && !isContextualMode && (
                <span className="font-mono-num rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                  #{hoveredItem.peringkat}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="text-[11px] text-[var(--ink-muted)]">{metricLabel}</span>
              {isContextualMode ? (
                <span className="font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                  {formatIndicatorValue(hoveredItem.nilai_aktual, hoveredItem.satuan || '')}
                </span>
              ) : hoveredItem.skor_tampil !== null ? (
                <span className="font-mono-num text-sm font-bold text-[var(--accent)]">
                  {formatNumber(hoveredItem.skor_tampil, 2)}
                </span>
              ) : (
                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  Belum Tersedia
                </span>
              )}
            </div>

            {!isContextualMode &&
              hoveredItem.nilai_aktual !== undefined &&
              hoveredItem.nilai_aktual !== null &&
              hoveredItem.satuan && (
                <div className="mt-0.5 flex items-baseline justify-between text-[11px] text-[var(--ink-secondary)]">
                  <span>Nilai aktual</span>
                  <span className="font-mono-num">
                    {formatIndicatorValue(hoveredItem.nilai_aktual, hoveredItem.satuan)}
                  </span>
                </div>
              )}

            <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-1.5 text-[10px] text-[var(--ink-muted)]">
              <span>Kelengkapan {formatNumber(hoveredItem.kelengkapan_persen, 0)}%</span>
              <span>Klik untuk detail</span>
            </div>
          </div>
        )}
      </div>

      {/* Legenda Peta */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
        {isContextualMode ? (
          <div className="flex flex-wrap items-center gap-4 text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">
              Legenda Kontekstual (tidak diberi skor):
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-2)]" /> Rendah
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-3)]" /> Menengah
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-4)]" /> Tinggi
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-5)]" /> Sangat Besar
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">Skala Skor (0–100):</span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-1)]" /> 0–34,9 (Tertinggal)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-2)]" /> 35–49,9 (Rendah)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-3)]" /> 50–64,9 (Sedang)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-4)]" /> 65–79,9 (Tinggi)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-5)]" /> 80–100 (Sangat Tinggi)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-[var(--tier-0)]" /> Belum Tersedia
            </span>
          </div>
        )}
        <span className="text-[11px] text-[var(--ink-muted)]">
          38 Provinsi · Geser &amp; perbesar untuk melihat provinsi kecil
        </span>
      </div>
    </div>
  );
}
