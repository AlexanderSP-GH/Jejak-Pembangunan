import { formatNumber, getScoreTier } from '@/lib/format';

export function ScoreBadge({
  score,
  compact = false,
}: {
  score: number | null | undefined;
  compact?: boolean;
}) {
  const tier = getScoreTier(score);

  if (score === null || score === undefined) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
        <span className="h-2 w-2 rounded-full bg-zinc-400" />
        Belum Tersedia
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tier.bgSoftClass} ${tier.textClass}`}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: tier.dotColor }}
      />
      <span className="font-mono-num">{formatNumber(score, 2)}</span>
      {!compact && <span className="font-medium opacity-85">· {tier.label}</span>}
    </span>
  );
}

export function EligibilityBadge({
  status,
}: {
  status: 'Layak Penuh' | 'Parsial' | 'Belum Cukup' | string;
}) {
  if (status === 'Layak Penuh') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
        Lengkap
      </span>
    );
  }
  if (status === 'Parsial') {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
        Skor Parsial
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
      Data Belum Cukup
    </span>
  );
}
