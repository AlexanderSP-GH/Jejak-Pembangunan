import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-20 border-t-2 border-[var(--ink-primary)] bg-[var(--bg-surface)] text-sm">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="jp-cut-badge flex h-7 w-7 items-center justify-center bg-[var(--accent)] text-[var(--accent-ink)]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M4 17l5-5 4 4 7-8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M16 8h4v4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="font-display text-base font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                Jejak Pembangunan
              </span>
            </div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
              Sistem pemantauan, analisis statistik, dan perbandingan tingkat pemerataan pembangunan antarprovinsi di Indonesia untuk periode data 2024 dan 2025.
            </p>
            <div className="mt-4 inline-flex items-center gap-3 border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
              <span>Cakupan: 38 Provinsi</span>
              <span className="text-[var(--border-strong)]">|</span>
              <span>9 Indikator Nasional</span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Navigasi Portal
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--ink-secondary)]">
              <li>
                <Link href="/" className="transition-colors hover:text-[var(--accent)]">
                  Peta Interaktif Indonesia
                </Link>
              </li>
              <li>
                <Link href="/peringkat" className="transition-colors hover:text-[var(--accent)]">
                  Peringkat Pemerataan
                </Link>
              </li>
              <li>
                <Link href="/bandingkan" className="transition-colors hover:text-[var(--accent)]">
                  Perbandingan Wilayah
                </Link>
              </li>
              <li>
                <Link href="/lapor" className="transition-colors hover:text-[var(--accent)]">
                  Pelaporan Masyarakat
                </Link>
              </li>
              <li>
                <Link href="/informasi" className="transition-colors hover:text-[var(--accent)]">
                  Metodologi dan Rumus
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
              Rujukan Data Resmi
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-[var(--ink-secondary)]">
              <li>Badan Pusat Statistik (BPS RI)</li>
              <li>Kementerian Dalam Negeri RI</li>
              <li>Kementerian Kesehatan RI</li>
              <li>Kementerian Pendidikan Dasar dan Menengah</li>
              <li>Kementerian Pekerjaan Umum &amp; Kementerian ESDM</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--border)] pt-6 text-[11px] text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Jejak Pembangunan. Data statistik resmi 2024 dan 2025.
          </p>
          <p>
            COMP6852004 Database Technology, Computer Science BINUS @Malang (Group 7).
          </p>
        </div>
      </div>
    </footer>
  );
}
