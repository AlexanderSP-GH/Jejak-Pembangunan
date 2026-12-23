'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { Minus, Plus, RotateCcw, Tag } from 'lucide-react';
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

const BASE_VIEWBOX_WIDTH = 1000;
const BASE_VIEWBOX_HEIGHT = 390;

const LABEL_OFFSETS: Record<number, [number, number]> = {
  11: [-14, -10],
  12: [-12, -2],
  13: [-20, 4],
  14: [14, -6],
  15: [8, 2],
  16: [12, 4],
  17: [-28, 12],
  18: [-22, 14],
  19: [28, -14],
  21: [8, -24],
  31: [-14, -36],
  32: [-10, 28],
  33: [8, -24],
  34: [14, 28],
  35: [28, -20],
  36: [-38, 12],
  51: [-4, 26],
  52: [18, 26],
  53: [0, 20],
  61: [-8, 0],
  62: [0, 4],
  63: [14, 18],
  64: [6, -2],
  65: [14, -12],
  71: [28, -18],
  72: [10, -10],
  73: [-6, 20],
  74: [26, 12],
  75: [0, -24],
  76: [-32, -2],
  81: [18, 18],
  82: [26, -6],
  91: [16, -16],
  92: [4, 20],
  93: [-6, 14],
  94: [-14, -14],
  95: [26, -2],
  96: [-18, -20],
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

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
  const svgRef = useRef<SVGSVGElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [viewportTier, setViewportTier] = useState<'mobile' | 'tablet' | 'desktop'>('desktop');

  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);
  const animRafIdRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const suppressClickUntilRef = useRef(0);
  const interactingRef = useRef(false);

  const mouseDragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originPanX: 0,
    originPanY: 0,
    moved: false,
  });

  const touchGestureRef = useRef({
    mode: 'none' as 'none' | 'pan' | 'pinch',
    lastX: 0,
    lastY: 0,
    startX: 0,
    startY: 0,
    originPanX: 0,
    originPanY: 0,
    startDist: 0,
    startZoom: 1,
    startMidX: 0,
    startMidY: 0,
    moved: false,
  });

  const [hovered, setHovered] = useState<{
    id: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    function syncViewportTier() {
      const w = window.innerWidth;
      if (w < 640) {
        setViewportTier('mobile');
      } else if (w < 1024) {
        setViewportTier('tablet');
      } else {
        setViewportTier('desktop');
      }
    }
    syncViewportTier();
    window.addEventListener('resize', syncViewportTier);
    return () => window.removeEventListener('resize', syncViewportTier);
  }, []);

  const getPanBounds = useCallback((targetZoom: number) => {
    if (targetZoom <= 1.001) return { maxX: 0, maxY: 0 };
    const el = containerRef.current;
    if (!el) return { maxX: 0, maxY: 0 };
    const padX = Math.min(80, el.clientWidth * 0.12);
    const padY = Math.min(56, el.clientHeight * 0.14);
    return {
      maxX: (el.clientWidth * (targetZoom - 1)) / 2 + padX,
      maxY: (el.clientHeight * (targetZoom - 1)) / 2 + padY,
    };
  }, []);

  const clampPan = useCallback(
    (nextX: number, nextY: number, targetZoom: number) => {
      if (targetZoom <= 1.001) return { x: 0, y: 0 };
      const { maxX, maxY } = getPanBounds(targetZoom);
      return {
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(-maxY, Math.min(maxY, nextY)),
      };
    },
    [getPanBounds]
  );

  const computeViewBox = useCallback((targetZoom: number, targetPanX: number, targetPanY: number) => {
    const vbW = BASE_VIEWBOX_WIDTH / targetZoom;
    const vbH = BASE_VIEWBOX_HEIGHT / targetZoom;
    const el = containerRef.current;
    let svgShiftX = 0;
    let svgShiftY = 0;
    if (el && el.clientWidth > 0 && el.clientHeight > 0) {
      const fitScale = Math.min(
        el.clientWidth / BASE_VIEWBOX_WIDTH,
        el.clientHeight / BASE_VIEWBOX_HEIGHT
      );
      if (fitScale > 0) {
        svgShiftX = targetPanX / (fitScale * targetZoom);
        svgShiftY = targetPanY / (fitScale * targetZoom);
      }
    }
    const vbX = (BASE_VIEWBOX_WIDTH - vbW) / 2 - svgShiftX;
    const vbY = (BASE_VIEWBOX_HEIGHT - vbH) / 2 - svgShiftY;
    return `${vbX} ${vbY} ${vbW} ${vbH}`;
  }, []);

  const flushDomTransform = useCallback(
    (animate: boolean, fromZoom?: number, fromPan?: { x: number; y: number }) => {
      const svg = svgRef.current;
      if (!svg) return;
      if (animRafIdRef.current !== null) {
        window.cancelAnimationFrame(animRafIdRef.current);
        animRafIdRef.current = null;
      }

      const endZoom = zoomRef.current;
      const endPanX = panRef.current.x;
      const endPanY = panRef.current.y;

      if (!animate || fromZoom === undefined || !fromPan) {
        svg.setAttribute('viewBox', computeViewBox(endZoom, endPanX, endPanY));
        return;
      }

      const startTime = performance.now();
      const durationMs = 160;
      const startZoom = fromZoom;
      const startPanX = fromPan.x;
      const startPanY = fromPan.y;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const curZoom = startZoom + (endZoom - startZoom) * eased;
        const curPanX = startPanX + (endPanX - startPanX) * eased;
        const curPanY = startPanY + (endPanY - startPanY) * eased;
        svg.setAttribute('viewBox', computeViewBox(curZoom, curPanX, curPanY));
        if (progress < 1) {
          animRafIdRef.current = window.requestAnimationFrame(tick);
        } else {
          animRafIdRef.current = null;
        }
      };

      animRafIdRef.current = window.requestAnimationFrame(tick);
    },
    [computeViewBox]
  );

  const scheduleDomTransform = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = null;
      flushDomTransform(false);
    });
  }, [flushDomTransform]);

  const commitState = useCallback(() => {
    interactingRef.current = false;
    setIsInteracting(false);
    setZoom(zoomRef.current);
    setPan({ ...panRef.current });
  }, []);

  const applyFluidTransform = useCallback(
    (nextZoom: number, nextPanX: number, nextPanY: number, immediateCommit = false) => {
      const prevZoom = zoomRef.current;
      const prevPan = { ...panRef.current };
      const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
      const clampedPan = clampPan(nextPanX, nextPanY, clampedZoom);
      zoomRef.current = clampedZoom;
      panRef.current = clampedPan;

      if (immediateCommit) {
        if (syncTimerRef.current !== null) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        interactingRef.current = false;
        setIsInteracting(false);
        flushDomTransform(true, prevZoom, prevPan);
        setZoom(clampedZoom);
        setPan(clampedPan);
        return;
      }

      if (!interactingRef.current) {
        interactingRef.current = true;
        setIsInteracting(true);
        setHovered(null);
      }
      scheduleDomTransform();
    },
    [clampPan, flushDomTransform, scheduleDomTransform]
  );

  const scheduleCommitAfterGesture = useCallback(
    (delayMs = 120) => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        commitState();
      }, delayMs);
    },
    [commitState]
  );

  const zoomAtPoint = useCallback(
    (targetZoom: number, clientX: number, clientY: number, immediateCommit = false) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const oldZoom = zoomRef.current;
      const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, targetZoom));
      if (Math.abs(clampedZoom - oldZoom) < 0.0005) return;

      const offsetX = clientX - (rect.left + rect.width / 2);
      const offsetY = clientY - (rect.top + rect.height / 2);
      const scaleRatio = clampedZoom / oldZoom;
      const nextPanX = offsetX - (offsetX - panRef.current.x) * scaleRatio;
      const nextPanY = offsetY - (offsetY - panRef.current.y) * scaleRatio;
      applyFluidTransform(clampedZoom, nextPanX, nextPanY, immediateCommit);
    },
    [applyFluidTransform]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function getTouchDistance(t1: Touch, t2: Touch) {
      return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }

    function onWheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const clampedDelta = Math.max(-60, Math.min(60, e.deltaY));
        const factor = Math.exp(-clampedDelta * 0.01);
        zoomAtPoint(zoomRef.current * factor, e.clientX, e.clientY, false);
        scheduleCommitAfterGesture(130);
        return;
      }

      if (zoomRef.current <= 1.001) return;

      const unit = e.deltaMode === 1 ? 24 : 1;
      const dx = e.deltaX * unit;
      const dy = e.deltaY * unit;
      const { maxY } = getPanBounds(zoomRef.current);
      const curY = panRef.current.y;
      const isMostlyVertical = Math.abs(dy) > Math.abs(dx) * 1.15;
      const atTopEdgeScrollingUp = dy < 0 && curY >= maxY - 1;
      const atBottomEdgeScrollingDown = dy > 0 && curY <= -maxY + 1;

      if (isMostlyVertical && (atTopEdgeScrollingUp || atBottomEdgeScrollingDown)) {
        return;
      }

      e.preventDefault();
      applyFluidTransform(zoomRef.current, panRef.current.x - dx, panRef.current.y - dy, false);
      scheduleCommitAfterGesture(130);
    }

    function onTouchStart(e: TouchEvent) {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      if (e.touches.length === 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        touchGestureRef.current = {
          mode: 'pinch',
          lastX: 0,
          lastY: 0,
          startX: 0,
          startY: 0,
          originPanX: panRef.current.x,
          originPanY: panRef.current.y,
          startDist: Math.max(10, getTouchDistance(t1, t2)),
          startZoom: zoomRef.current,
          startMidX: (t1.clientX + t2.clientX) / 2,
          startMidY: (t1.clientY + t2.clientY) / 2,
          moved: true,
        };
      } else if (e.touches.length === 1 && zoomRef.current > 1.001) {
        const t = e.touches[0];
        touchGestureRef.current = {
          mode: 'pan',
          lastX: t.clientX,
          lastY: t.clientY,
          startX: t.clientX,
          startY: t.clientY,
          originPanX: panRef.current.x,
          originPanY: panRef.current.y,
          startDist: 0,
          startZoom: zoomRef.current,
          startMidX: 0,
          startMidY: 0,
          moved: false,
        };
      } else {
        touchGestureRef.current.mode = 'none';
      }
    }

    function onTouchMove(e: TouchEvent) {
      const g = touchGestureRef.current;
      if (e.touches.length === 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const midX = (t1.clientX + t2.clientX) / 2;
        const midY = (t1.clientY + t2.clientY) / 2;

        if (g.mode !== 'pinch') {
          touchGestureRef.current = {
            mode: 'pinch',
            lastX: 0,
            lastY: 0,
            startX: 0,
            startY: 0,
            originPanX: panRef.current.x,
            originPanY: panRef.current.y,
            startDist: Math.max(10, getTouchDistance(t1, t2)),
            startZoom: zoomRef.current,
            startMidX: midX,
            startMidY: midY,
            moved: true,
          };
          return;
        }

        const currentDist = Math.max(10, getTouchDistance(t1, t2));
        const rawZoom = g.startZoom * (currentDist / g.startDist);
        const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, rawZoom));
        const rect = el!.getBoundingClientRect();
        const startOffsetX = g.startMidX - (rect.left + rect.width / 2);
        const startOffsetY = g.startMidY - (rect.top + rect.height / 2);
        const currentOffsetX = midX - (rect.left + rect.width / 2);
        const currentOffsetY = midY - (rect.top + rect.height / 2);
        const ratio = clampedZoom / g.startZoom;

        const nextPanX = currentOffsetX - (startOffsetX - g.originPanX) * ratio;
        const nextPanY = currentOffsetY - (startOffsetY - g.originPanY) * ratio;
        applyFluidTransform(clampedZoom, nextPanX, nextPanY, false);
        g.moved = true;
      } else if (e.touches.length === 1 && g.mode === 'pan' && zoomRef.current > 1.001) {
        const t = e.touches[0];
        const stepX = t.clientX - g.lastX;
        const stepY = t.clientY - g.lastY;
        g.lastX = t.clientX;
        g.lastY = t.clientY;

        if (Math.abs(t.clientX - g.startX) > 6 || Math.abs(t.clientY - g.startY) > 6) {
          g.moved = true;
        }

        const { maxY } = getPanBounds(zoomRef.current);
        const curY = panRef.current.y;
        const isMostlyVertical = Math.abs(stepY) > Math.abs(stepX) * 1.15;
        const atTopEdgeDraggingDown = stepY > 0 && curY >= maxY - 1;
        const atBottomEdgeDraggingUp = stepY < 0 && curY <= -maxY + 1;

        e.preventDefault();
        if (isMostlyVertical && (atTopEdgeDraggingDown || atBottomEdgeDraggingUp)) {
          window.scrollBy(0, -stepY);
          return;
        }

        applyFluidTransform(
          zoomRef.current,
          panRef.current.x + stepX,
          panRef.current.y + stepY,
          false
        );
      }
    }

    function onTouchEnd(e: TouchEvent) {
      const g = touchGestureRef.current;
      if (g.moved) {
        suppressClickUntilRef.current = Date.now() + 260;
      }
      if (e.touches.length === 1 && zoomRef.current > 1.001) {
        const t = e.touches[0];
        touchGestureRef.current = {
          mode: 'pan',
          lastX: t.clientX,
          lastY: t.clientY,
          startX: t.clientX,
          startY: t.clientY,
          originPanX: panRef.current.x,
          originPanY: panRef.current.y,
          startDist: 0,
          startZoom: zoomRef.current,
          startMidX: 0,
          startMidY: 0,
          moved: true,
        };
      } else if (e.touches.length === 0) {
        touchGestureRef.current.mode = 'none';
        touchGestureRef.current.moved = false;
        commitState();
      }
    }

    function onResize() {
      if (animRafIdRef.current === null) {
        flushDomTransform(false);
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('resize', onResize);

    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
      if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
      if (animRafIdRef.current !== null) window.cancelAnimationFrame(animRafIdRef.current);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('resize', onResize);
    };
  }, [applyFluidTransform, commitState, flushDomTransform, getPanBounds, scheduleCommitAfterGesture, zoomAtPoint]);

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

  function handlePointerDown(e: React.PointerEvent) {
    if (e.pointerType === 'touch') return;
    if (e.button !== 0 || zoomRef.current <= 1.001) return;
    if ((e.target as HTMLElement).closest('button')) return;

    mouseDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originPanX: panRef.current.x,
      originPanY: panRef.current.y,
      moved: false,
    };
    try {
      containerRef.current?.setPointerCapture(e.pointerId);
    } catch {
      return;
    }
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (e.pointerType === 'touch') return;

    const drag = mouseDragRef.current;
    if (drag.active && drag.pointerId === e.pointerId) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        drag.moved = true;
      }
      applyFluidTransform(zoomRef.current, drag.originPanX + dx, drag.originPanY + dy, false);
      return;
    }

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
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (e.pointerType === 'touch') return;
    const drag = mouseDragRef.current;
    if (!drag.active) return;
    if (drag.moved) {
      suppressClickUntilRef.current = Date.now() + 200;
    }
    drag.active = false;
    drag.pointerId = -1;
    drag.moved = false;
    commitState();
    try {
      if (containerRef.current?.hasPointerCapture(e.pointerId)) {
        containerRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      return;
    }
  }

  function zoomByStep(multiplier: number) {
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoomRef.current * multiplier));
    const ratio = nextZoom / zoomRef.current;
    applyFluidTransform(nextZoom, panRef.current.x * ratio, panRef.current.y * ratio, true);
  }

  function resetView() {
    applyFluidTransform(1, 0, 0, true);
  }

  function handleDoubleClick(e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    suppressClickUntilRef.current = Date.now() + 250;
    if (zoomRef.current >= 4) {
      resetView();
      return;
    }
    zoomAtPoint(Math.min(MAX_ZOOM, zoomRef.current * 1.75), e.clientX, e.clientY, true);
  }

  const hoveredItem = hovered ? itemsByProvince[hovered.id] : null;
  const isZoomed = zoom > 1.01;

  return (
    <div className="relative overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--map-ocean)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-xs font-semibold text-[var(--ink-primary)]">
            {metricLabel}
          </span>
          {isZoomed && (
            <span className="font-mono-num shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
              {zoom.toFixed(1)}x
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => zoomByStep(1 / 1.35)}
            disabled={!isZoomed}
            aria-label="Perkecil peta"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zoomByStep(1.35)}
            disabled={zoom >= MAX_ZOOM - 0.05}
            aria-label="Perbesar peta"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            disabled={!isZoomed && pan.x === 0 && pan.y === 0}
            aria-label="Atur ulang posisi peta"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((s) => !s)}
            aria-label="Tampilkan atau sembunyikan label skor"
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-[11px] font-semibold transition-colors ${
              showLabels
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)]'
            }`}
          >
            <Tag className="h-3 w-3" />
            Label
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        onDoubleClick={handleDoubleClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          if (!mouseDragRef.current.active) {
            setHovered(null);
            onHoverProvince?.(null);
          }
        }}
        style={{
          touchAction: isZoomed ? 'none' : 'pan-y',
          overscrollBehaviorX: 'contain',
        }}
        className={`relative aspect-[1000/420] w-full min-h-[240px] select-none overflow-hidden sm:aspect-[1000/390] sm:min-h-[320px] ${
          isInteracting ? 'cursor-grabbing' : isZoomed ? 'cursor-grab' : 'cursor-default'
        }`}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 1000 390"
          className="h-full w-full"
          role="img"
          aria-label={`Peta 38 Provinsi Indonesia untuk ${metricLabel}`}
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
                    if (interactingRef.current) return;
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
                    if (Date.now() < suppressClickUntilRef.current) return;
                    onSelectProvince(feat.id_provinsi);
                  }}
                />
              );
            })}
          </g>

          {showLabels && (
            <g className="pointer-events-none select-none">
              {[...paths]
                .sort((a, b) => {
                  const aHigh = hovered?.id === a.id_provinsi || selectedProvinceId === a.id_provinsi ? 1 : 0;
                  const bHigh = hovered?.id === b.id_provinsi || selectedProvinceId === b.id_provinsi ? 1 : 0;
                  return aHigh - bHigh;
                })
                .map((feat) => {
                const c = centroids[feat.id_provinsi];
                if (!c) return null;
                const item = itemsByProvince[feat.id_provinsi];
                const [dx, dy] = LABEL_OFFSETS[feat.id_provinsi] ?? [0, 0];
                const lx = c[0] + dx / Math.sqrt(zoom);
                const ly = c[1] + dy / Math.sqrt(zoom);
                const fullName = item?.nama_provinsi ?? feat.nama_provinsi;
                const scoreText = isContextualMode
                  ? item?.nilai_aktual !== null && item?.nilai_aktual !== undefined
                    ? formatNumber(item.nilai_aktual, 0)
                    : 'N/A'
                  : item?.skor_tampil !== null && item?.skor_tampil !== undefined
                    ? formatNumber(item.skor_tampil, 1)
                    : 'N/A';

                const isHighlighted =
                  hovered?.id === feat.id_provinsi || selectedProvinceId === feat.id_provinsi;
                const baseFontSize =
                  viewportTier === 'mobile' ? 8.8 : viewportTier === 'tablet' ? 7.6 : 6.6;
                const fontSize = baseFontSize / Math.pow(zoom, 0.58);
                const hasLeader = Math.abs(dx) > 14 || Math.abs(dy) > 14;
                const pillWidth = (fullName.length + scoreText.length + 2.2) * fontSize * 0.53;
                const pillHeight = fontSize * 1.6;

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
                      fillOpacity={isHighlighted ? 0.98 : 0.88}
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
                      {fullName}{' '}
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

        {hovered && hoveredItem && !isInteracting && (
          <div
            className="pointer-events-none absolute z-20 hidden w-56 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/96 p-3 shadow-lg backdrop-blur-md sm:block"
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
              <span className="font-semibold text-[var(--accent)]">Klik ke detail</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs sm:px-4">
        {isContextualMode ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">Skala Distribusi</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-2)]" /> Rendah
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-3)]" /> Menengah
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-4)]" /> Tinggi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-5)]" /> Sangat Besar
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[var(--ink-secondary)]">
            <span className="font-semibold text-[var(--ink-primary)]">Skala Skor</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-1)]" /> 0 - 34,9
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-2)]" /> 35 - 49,9
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-3)]" /> 50 - 64,9
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-4)]" /> 65 - 79,9
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-5)]" /> 80 - 100
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[var(--tier-0)]" /> Belum Tersedia
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
