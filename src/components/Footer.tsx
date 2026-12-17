import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border)] bg-[var(--bg-surface)] py-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-sm font-bold text-[var(--ink-primary)]">
            Jejak Pembangunan
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            Pemantauan pemerataan pembangunan 38 provinsi Indonesia (2024–2025) · Sumber resmi BPS, Kemendagri, Kemenkes, Kemendikdasmen.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-secondary)]">
          <Link href="/peringkat" className="hover:text-[var(--accent)]">
            Peringkat
          </Link>
          <Link href="/bandingkan" className="hover:text-[var(--accent)]">
            Bandingkan
          </Link>
          <Link href="/informasi" className="hover:text-[var(--accent)]">
            Metodologi &amp; Sumber
          </Link>
          <Link href="/lapor" className="hover:text-[var(--accent)]">
            Pelaporan Masyarakat
          </Link>
        </div>
      </div>
    </footer>
  );
}
