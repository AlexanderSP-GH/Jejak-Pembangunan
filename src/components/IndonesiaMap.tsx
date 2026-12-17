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

const SHORT_NAMES: Record<number, string> = {
  11: 'Aceh',
  12: 'Sumut',
  13: 'Sumbar',
  14: 'Riau',
  15: 'Jambi',
  16: 'Sumsel',
  17: 'Bengkulu',
  18: 'Lampung',
  19: 'Babel',
  21: 'Kepri',
  31: 'DKI Jakarta',
  32: 'Jabar',
  33: 'Jateng',
  34: 'DIY',
  35: 'Jatim',
  36: 'Banten',
  51: 'Bali',
  52: 'NTB',
  53: 'NTT',
  61: 'Kalbar',
  62: 'Kalteng',
  63: 'Kalsel',
  64: 'Kaltim',
  65: 'Kaltara',
  71: 'Sulut',
  72: 'Sulteng',
  73: 'Sulsel',
  74: 'Sultra',
  75: 'Gorontalo',
  76: 'Sulbar',
  81: 'Maluku',
  82: 'Malut',
  91: 'Papua',
  92: 'Pabar',
  93: 'Pasel',
  94: 'Pateng',
  95: 'Papeg',
  96: 'PBD',
};

const LABEL_OFFSETS: Record<number, [number, number]> = {
  11: [-12, -8],
  12: [-10, -2],
  13: [-16, 4],
  14: [12, -4],
  15: [6, 2],
  16: [10, 4],
  17: [-24, 10],
  18: [-18, 12],
  19: [22, -12],
  21: [4, -22],
  31: [-12, -32],
  32: [-6, 26],
  33: [8, -22],
  34: [12, 26],
  35: [24, -18],
  36: [-34, 12],
  51: [-2, 24],
  52: [16, 24],
  53: [0, 18],
  61: [-6, 0],
  62: [0, 4],
  63: [12, 16],
  64: [4, -2],
  65: [12, -10],
  71: [24, -16],
  72: [8, -10],
  73: [-4, 18],
  74: [22, 10],
  75: [0, -22],
  76: [-28, -2],
  81: [16, 16],
  82: [22, -6],
  91: [14, -14],
  92: [4, 18],
  93: [-6, 12],
  94: [-12, -12],
  95: [24, -2],
  96: [-16, -18],
};

interface IndonesiaMapProps {
  geojson: GeoFeatureCollection;
  itemsByProvince: Record<number, MapMetricItem>;
  selectedProvinceId: number | null;
  onSelectProvince: (idProvinsi: number) => void;
  onHoverProvince?: (idProvinsi: number | null) => void;
  metricLabel: string;
  isContextualMode?: boolean;
}

export function IndonesiaMap({
  geojson,
  itemsByProvince,
  selectedProvinceId,
  onSelectProvince,
  onHoverProvince,
  metricLabel,
  isContextualMode = false,
}: IndonesiaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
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
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y, moved: false };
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
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStart.current.moved = true;
    }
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
    <div className="relative overflow-hidden border-y border-[var(--border)] bg-[var(--map-ocean)] sm:border-x">
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setDragging(false);
          setHovered(null);
          onHoverProvince?.(null);
        }}
        className={`relative aspect-[1000/390] w-full min-h-[290px] select-none overflow-hidden ${
          dragging ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-default'
        }`}
      >
        <svg
          viewBox="0 0 1000 390"
          className="h-full w-full"
          role="img"
          aria-label={`Peta 38 Provinsi Indonesia untuk ${metricLabel}`}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: dragging ? 'none' : 'transform 160ms ease-out',
          }}
        >
          <g stroke="var(--border)" strokeOpacity="0.4" strokeWidth="0.5" strokeDasharray="2 4">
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
                      : ', belum tersedia'
                  }`}
                  fill={getFillColor(feat.id_provinsi)}
                  fillOpacity={isHovered || isSelected ? 1 : 0.9}
                  stroke={isHovered || isSelected ? 'var(--ink-primary)' : 'var(--map-stroke)'}
                  strokeWidth={isHovered || isSelected ? 1.5 / zoom : 0.55 / zoom}
                  className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                  onMouseEnter={(e) => {
                    onHoverProvince?.(feat.id_provinsi);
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
                    onHoverProvince?.(feat.id_provinsi);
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
                  onBlur={() => {
                    setHovered(null);
                    onHoverProvince?.(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProvince(feat.id_provinsi);
                    }
                  }}
                  onClick={() => {
                    if (!dragStart.current.moved) {
                      onSelectProvince(feat.id_provinsi);
                    }
                  }}
                />
              );
            })}
          </g>

          {showLabels && (
            <g className="pointer-events-none select-none">
              {paths.map((feat) => {
                const c = centroids[feat.id_provinsi];
                if (!c) return null;
                const item = itemsByProvince[feat.id_provinsi];
                const [dx, dy] = LABEL_OFFSETS[feat.id_provinsi] ?? [0, 0];
                const lx = c[0] + dx / Math.sqrt(zoom);
                const ly = c[1] + dy / Math.sqrt(zoom);
                const shortName = SHORT_NAMES[feat.id_provinsi] ?? feat.nama_provinsi;
                const scoreText = isContextualMode
                  ? item?.nilai_aktual !== null && item?.nilai_aktual !== undefined
                    ? formatNumber(item.nilai_aktual, 0)
                    : 'N/A'
                  : item?.skor_tampil !== null && item?.skor_tampil !== undefined
                    ? formatNumber(item.skor_tampil, 1)
                    : 'N/A';

                const isHighlighted = hovered?.id === feat.id_provinsi || selectedProvinceId === feat.id_provinsi;
                const fontSize = 6.2 / Math.pow(zoom, 0.45);
                const hasLeader = Math.abs(dx) > 14 || Math.abs(dy) > 14;
                const pillWidth = (shortName.length + scoreText.length + 3) * fontSize * 0.56;
                const pillHeight = fontSize * 1.65;

                return (
                  <g key={`lbl-${feat.id_provinsi}`}>
                    {hasLeader && (
                      <line
                        x1={c[0]}
                        y1={c[1]}
                        x2={lx}
                        y2={ly}
                        stroke="var(--ink-primary)"
                        strokeOpacity={isHighlighted ? 0.9 : 0.45}
                        strokeWidth={0.55 / Math.sqrt(zoom)}
                      />
                    )}
                    <rect
                      x={lx - pillWidth / 2}
                      y={ly - pillHeight / 2}
                      width={pillWidth}
                      height={pillHeight}
                      rx={2 / Math.sqrt(zoom)}
                      fill="var(--bg-surface)"
                      fillOpacity={isHighlighted ? 0.98 : 0.84}
                      stroke={isHighlighted ? 'var(--accent)' : 'var(--border)'}
                      strokeWidth={isHighlighted ? 0.9 / Math.sqrt(zoom) : 0.45 / Math.sqrt(zoom)}
                    />
                    <text
                      x={lx}
                      y={ly + fontSize * 0.34}
                      textAnchor="middle"
                      fontSize={fontSize}
                      fontWeight={isHighlighted ? 700 : 600}
                      fill="var(--ink-primary)"
                      style={{ fontFamily: 'var(--font-sans), sans-serif' }}
                    >
                      {shortName}{' '}
                      <tspan
                        fill={isHighlighted ? 'var(--accent)' : 'var(--ink-secondary)'}
                        style={{ fontFamily: 'var(--font-mono), monospace', fontWeight: 700 }}
                      >
                        {scoreText}
                      </tspan>
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>

        {/* Kontrol Peta */}
        <div className="absolute right-3 top-3 flex flex-col gap-1 border border-[var(--border)] bg-[var(--bg-surface)]/95 p-1 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.5, Number((z * 1.35).toFixed(2))))}
            aria-label="Perbesar peta"
            className="flex h-8 w-8 items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z / 1.35).toFixed(2))))}
            aria-label="Perkecil peta"
            className="flex h-8 w-8 items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Atur ulang posisi peta"
            className="flex h-8 w-8 items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((s) => !s)}
            aria-label="Tampilkan atau sembunyikan label skor"
            className={`border-t border-[var(--border)] px-1.5 py-1 text-[10px] font-bold uppercase ${
              showLabels ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            {showLabels ? 'Label' : 'Polos'}
          </button>
        </div>

        {/* Tooltip Hover Detail */}
        {hovered && hoveredItem && (
          <div
            className="pointer-events-none absolute z-20 w-56 border border-[var(--border-strong)] bg-[var(--bg-surface)]/96 p-3 shadow-lg backdrop-blur-md"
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
                <span className="font-mono-num bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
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
              <span className="font-semibold text-[var(--accent)]">Klik ke detail</span>
            </div>
          </div>
        )}
      </div>

      {/* Legenda Skala */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
        {isContextualMode ? (
          <div className="flex flex-wrap items-center gap-4 text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">Skala Distribusi</span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-2)]" /> Rendah
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-3)]" /> Menengah
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-4)]" /> Tinggi
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-5)]" /> Sangat Besar
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3.5 text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">Skala Skor</span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-1)]" /> 0 - 34,9
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-2)]" /> 35 - 49,9
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-3)]" /> 50 - 64,9
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-4)]" /> 65 - 79,9
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-5)]" /> 80 - 100
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 bg-[var(--tier-0)]" /> Belum Tersedia
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
