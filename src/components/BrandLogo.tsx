import React from 'react';

export function BrandLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Chamfered architectural hexagon-frame */}
      <path
        d="M6 4H30L36 10V36H10L4 30V4H6Z"
        fill="var(--bg-surface)"
        stroke="var(--accent)"
        strokeWidth="2.2"
      />
      {/* Ascending development pillars */}
      <rect x="10" y="21" width="4.5" height="9" fill="var(--ink-primary)" />
      <rect x="17.5" y="15" width="4.5" height="15" fill="var(--accent)" />
      <rect x="25" y="10" width="4.5" height="20" fill="var(--signal)" />
      {/* Precision baseline + beacon node */}
      <path d="M8.5 31.5H31.5" stroke="var(--border-strong)" strokeWidth="1.5" />
      <circle cx="27.25" cy="7.5" r="1.8" fill="var(--signal)" />
    </svg>
  );
}
