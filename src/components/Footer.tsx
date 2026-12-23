import Link from 'next/link';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t-2 border-[var(--ink-primary)] bg-[var(--bg-surface)] text-sm">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <BrandLogo className="h-9 w-9" />
              <span className="font-display text-base font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                Jejak Pembangunan
              </span>
            </div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
              Sistem pemantauan, analisis statistik, dan perbandingan tingkat pemerataan pembangunan
              antarprovinsi di Indonesia dengan pembaruan data berkala.
            </p>
            <div className="mt-4 inline-flex items-center gap-3 border border-[var(--border)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
              <span>Cakupan Nasional</span>
              <span className="text-[var(--border-strong)]">|</span>
              <span>9 Indikator Pembangunan</span>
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

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-[var(--border)] pt-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center">
          <p>&copy; {currentYear} Jejak Pembangunan. Seluruh hak cipta dilindungi.</p>
          <p>Portal Pemantauan Pemerataan Pembangunan Indonesia</p>
        </div>
      </div>
    </footer>
  );
}
