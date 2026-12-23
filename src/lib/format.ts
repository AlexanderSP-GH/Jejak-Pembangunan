export function formatNumber(
  value: number | null | undefined,
  decimals = 2
): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '-';
  }
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '-';
  }
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatIndicatorValue(
  value: number | null | undefined,
  satuan: string
): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return 'Belum tersedia';
  }
  if (satuan === 'jiwa' || satuan === 'unit') {
    return `${formatInteger(value)} ${satuan}`;
  }
  if (satuan === 'ribu Rp') {
    return `Rp ${formatInteger(value)} rb`;
  }
  if (satuan === 'km' || satuan === 'km2') {
    return `${formatNumber(value, value >= 1000 ? 0 : 2)} ${satuan === 'km2' ? 'km²' : satuan}`;
  }
  return `${formatNumber(value, 2)} ${satuan}`;
}

export interface ScoreTier {
  level: 1 | 2 | 3 | 4 | 5 | 0;
  label: string;
  colorVar: string;
  bgSoftClass: string;
  textClass: string;
  dotColor: string;
}

export function getScoreTier(score: number | null | undefined): ScoreTier {
  if (score === null || score === undefined || Number.isNaN(score) || !Number.isFinite(score)) {
    return {
      level: 0,
      label: 'Belum Cukup',
      colorVar: 'var(--tier-0)',
      bgSoftClass: 'bg-zinc-200/70 dark:bg-zinc-800/80',
      textClass: 'text-zinc-700 dark:text-zinc-300',
      dotColor: '#9ca3af',
    };
  }
  if (score >= 80) {
    return {
      level: 5,
      label: 'Sangat Tinggi',
      colorVar: 'var(--tier-5)',
      bgSoftClass: 'bg-emerald-500/15',
      textClass: 'text-emerald-800 dark:text-emerald-300',
      dotColor: 'var(--tier-5)',
    };
  }
  if (score >= 65) {
    return {
      level: 4,
      label: 'Tinggi',
      colorVar: 'var(--tier-4)',
      bgSoftClass: 'bg-teal-500/15',
      textClass: 'text-teal-800 dark:text-teal-300',
      dotColor: 'var(--tier-4)',
    };
  }
  if (score >= 50) {
    return {
      level: 3,
      label: 'Sedang',
      colorVar: 'var(--tier-3)',
      bgSoftClass: 'bg-amber-500/15',
      textClass: 'text-amber-800 dark:text-amber-300',
      dotColor: 'var(--tier-3)',
    };
  }
  if (score >= 35) {
    return {
      level: 2,
      label: 'Rendah',
      colorVar: 'var(--tier-2)',
      bgSoftClass: 'bg-orange-500/15',
      textClass: 'text-orange-800 dark:text-orange-300',
      dotColor: 'var(--tier-2)',
    };
  }
  return {
    level: 1,
    label: 'Tertinggal',
    colorVar: 'var(--tier-1)',
    bgSoftClass: 'bg-rose-500/15',
    textClass: 'text-rose-800 dark:text-rose-300',
    dotColor: 'var(--tier-1)',
  };
}

export function formatDateTimeID(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
