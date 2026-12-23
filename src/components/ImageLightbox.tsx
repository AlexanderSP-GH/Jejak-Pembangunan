'use client';

import React, { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';

interface ImageLightboxProps {
  src: string | null;
  alt?: string;
  caption?: string;
  onClose: () => void;
}

export function ImageLightbox({ src, alt = 'Foto laporan', caption, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!src) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau foto laporan"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92vh] max-w-4xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between gap-4 border-b border-[var(--border)] pb-2">
          <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
            {caption || alt}
          </p>
          <div className="flex items-center gap-2">
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 border border-[var(--border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent)]"
            >
              Tab Baru
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau foto"
              className="flex h-7 w-7 items-center justify-center border border-[var(--border)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex max-h-[78vh] items-center justify-center overflow-hidden bg-black/20">
          <img
            src={src}
            alt={alt}
            className="max-h-[76vh] w-auto max-w-full object-contain"
          />
        </div>
      </div>
    </div>
  );
}
