import { ExternalLink } from 'lucide-react';
import { getMethodologyBundle } from '@/lib/data';
import { formatNumber } from '@/lib/format';

export const revalidate = 300;

const INDICATOR_WORD_FORMULAS: Record<string, string> = {
  panjang_jalan:
    'Kepadatan Jalan = (Panjang Jalan dibagi Luas Wilayah) dikali 100. Skor Jalan = ((Kepadatan Jalan dikurangi 8) dibagi (70 dikurangi 8)) dikali 100, dibatasi rentang 0 sampai 100.',
  akses_listrik:
    'Skor Akses Listrik = ((Persentase Akses Listrik dikurangi 25) dibagi (100 dikurangi 25)) dikali 100, dibatasi rentang 0 sampai 100.',
  akses_air_layak:
    'Skor Akses Air Layak = ((Persentase Akses Air Layak dikurangi 70) dibagi (100 dikurangi 70)) dikali 100, dibatasi rentang 0 sampai 100.',
  jumlah_fasilitas_kesehatan:
    'Rasio Fasilitas Kesehatan = (Jumlah Fasilitas Kesehatan dibagi Jumlah Penduduk) dikali 10.000. Skor Kesehatan = ((Rasio dikurangi 0,15) dibagi (0,70 dikurangi 0,15)) dikali 100, dibatasi 0 sampai 100.',
  jumlah_fasilitas_pendidikan:
    'Rasio Fasilitas Pendidikan = (Jumlah Fasilitas Pendidikan dibagi Jumlah Penduduk) dikali 10.000. Skor Pendidikan = ((Rasio dikurangi 4) dibagi (14 dikurangi 4)) dikali 100, dibatasi 0 sampai 100.',
  penduduk_miskin:
    'Skor Penduduk Miskin = ((25 dikurangi Persentase Penduduk Miskin) dibagi 25) dikali 100, dibatasi rentang 0 sampai 100 (semakin kecil angka kemiskinan, semakin tinggi skor).',
  pdrb_per_kapita:
    'Skor PDRB per Kapita = ((PDRB per Kapita dikurangi 25.000) dibagi (150.000 dikurangi 25.000)) dikali 100, dibatasi rentang 0 sampai 100.',
};

export default async function InformasiPage() {
  const { versi, kategori, indikator, bobotKategori, bobotIndikator, benchmark, sumber } =
    await getMethodologyBundle();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[var(--border)] pb-5">
        <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Indikator, Rumus Penilaian, dan Sumber Data
        </h1>
      </div>

      <section className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-12">
        <div className="jp-panel rounded-lg border border-[var(--border)] p-5 sm:p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Rumus Skor Keseluruhan dan Kategori
          </h2>

          <div className="mt-4 space-y-4 text-sm text-[var(--ink-primary)]">
            <div className="border-l-2 border-[var(--accent)] bg-[var(--bg-subtle)] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                1. Rumus Skor Keseluruhan Provinsi
              </p>
              <p className="mt-1.5 leading-relaxed">
                Skor Keseluruhan = (0,30 x Skor Infrastruktur) + (0,20 x Skor Kesehatan) + (0,20 x
                Skor Pendidikan) + (0,30 x Skor Ekonomi dan Kesejahteraan)
              </p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Apabila terdapat kategori yang belum lengkap, total skor dibagi dengan jumlah bobot
                kategori yang tersedia secara proporsional.
              </p>
            </div>

            <div className="border border-[var(--border)] bg-[var(--bg-canvas)] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                2. Rumus Skor Tiap Kategori
              </p>
              <ul className="mt-2.5 space-y-2.5 text-xs leading-relaxed text-[var(--ink-primary)] sm:text-sm">
                <li>
                  <strong>Infrastruktur (Bobot 30%):</strong> (0,25 x Skor Panjang Jalan) + (0,35
                  x Skor Akses Listrik) + (0,40 x Skor Akses Air Layak)
                </li>
                <li>
                  <strong>Kesehatan (Bobot 20%):</strong> 1,00 x Skor Jumlah Fasilitas Kesehatan
                </li>
                <li>
                  <strong>Pendidikan (Bobot 20%):</strong> 1,00 x Skor Jumlah Fasilitas Pendidikan
                </li>
                <li>
                  <strong>Ekonomi dan Kesejahteraan (Bobot 30%):</strong> (0,45 x Skor Persentase
                  Penduduk Miskin) + (0,55 x Skor PDRB per Kapita)
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="jp-panel rounded-lg border border-[var(--border)] p-5 sm:p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Penanganan Data NULL dan Parsial
          </h2>
          <ul className="mt-4 space-y-3 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
            <li className="border-b border-[var(--border)] pb-2.5">
              Data belum tersedia disimpan sebagai <code className="font-mono-num">NULL</code>{' '}
              (status <em>Belum Tersedia</em>), bukan angka nol.
            </li>
            <li className="border-b border-[var(--border)] pb-2.5">
              <strong>Anti-dominasi kategori:</strong> Kategori multi-indikator hanya dinilai bila
              minimal{' '}
              <strong className="font-mono-num text-[var(--ink-primary)]">
                {formatNumber(Number(versi?.batas_bobot_kategori_min ?? 0.6) * 100, 0)}%
              </strong>{' '}
              bobot indikatornya tersedia (kategori satu indikator wajib lengkap).
            </li>
            <li className="border-b border-[var(--border)] pb-2.5">
              <strong>Kelayakan provinsi:</strong> Skor keseluruhan hanya dihitung bila minimal{' '}
              <strong className="font-mono-num text-[var(--ink-primary)]">
                {formatNumber(Number(versi?.batas_kelayakan_skor ?? 70), 0)}%
              </strong>{' '}
              bobot kategori valid dan minimal 60% indikator ternilai tersedia.
            </li>
            <li>
              Provinsi di bawah batas berstatus <strong>Data belum cukup untuk penilaian</strong>{' '}
              dan dikecualikan dari peringkat normal.
            </li>
          </ul>
        </div>
      </section>

      <section className="jp-panel mt-6 rounded-lg border border-[var(--border)] p-5 sm:p-6 lg:mt-8">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          Rumus Perhitungan Tiap Indikator
        </h2>
        <div className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {indikator
            .filter((ind) => ind.ikut_skor)
            .map((ind) => (
              <div
                key={ind.id_indikator}
                className="grid gap-2 py-3.5 sm:grid-cols-12 sm:items-baseline"
              >
                <div className="font-semibold text-[var(--ink-primary)] sm:col-span-4">
                  {ind.nama_indikator}
                </div>
                <div className="text-xs leading-relaxed text-[var(--ink-secondary)] sm:col-span-8 sm:text-sm">
                  {INDICATOR_WORD_FORMULAS[ind.kode_indikator]}
                </div>
              </div>
            ))}
        </div>
      </section>

      <section className="mt-6 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] lg:mt-8">
        <div className="border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Interpretasi Tingkat Skor
          </h2>
        </div>
        <div className="grid grid-cols-1 divide-y divide-[var(--border)] sm:grid-cols-2 lg:grid-cols-5 lg:divide-y-0 lg:divide-x">
          {[
            {
              range: '80 - 100',
              label: 'Sangat Tinggi',
              color: 'var(--tier-5)',
              desc: 'Melampaui atau mendekati standar target nasional.',
            },
            {
              range: '65 - 79,9',
              label: 'Tinggi',
              color: 'var(--tier-4)',
              desc: 'Layanan dasar dan ekonomi relatif mapan.',
            },
            {
              range: '50 - 64,9',
              label: 'Sedang',
              color: 'var(--tier-3)',
              desc: 'Masih ada ketimpangan pada sebagian sektor.',
            },
            {
              range: '35 - 49,9',
              label: 'Rendah',
              color: 'var(--tier-2)',
              desc: 'Memerlukan penguatan infrastruktur dan sosial.',
            },
            {
              range: '0 - 34,9',
              label: 'Tertinggal',
              color: 'var(--tier-1)',
              desc: 'Prioritas tinggi intervensi pembangunan.',
            },
          ].map((t) => (
            <div key={t.label} className="p-4">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3" style={{ backgroundColor: t.color }} />
                <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                  {t.label}
                </span>
              </div>
              <div className="font-mono-num mt-1 text-xs font-semibold text-[var(--ink-secondary)]">
                {t.range}
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="jp-panel mt-6 overflow-hidden rounded-lg border border-[var(--border)] lg:mt-8">
        <div className="border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Definisi 9 Indikator, Bobot, dan Benchmark
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="px-4 py-3">Indikator</th>
                <th className="px-4 py-3">Kategori (Bobot)</th>
                <th className="px-4 py-3">Satuan dan Arah</th>
                <th className="px-4 py-3">Bobot Ind.</th>
                <th className="px-4 py-3">Benchmark (0 ke 100)</th>
                <th className="px-4 py-3">Rujukan Benchmark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {indikator.map((ind) => {
                const kat = kategori.find((k) => k.id_kategori === ind.id_kategori);
                const bk = bobotKategori.find((x) => x.id_kategori === ind.id_kategori);
                const bi = bobotIndikator.find((x) => x.id_indikator === ind.id_indikator);
                const bm = benchmark.find((x) => x.id_indikator === ind.id_indikator);

                return (
                  <tr key={ind.id_indikator} className="align-top">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {ind.nama_indikator}
                      </div>
                      <p className="mt-0.5 max-w-xs text-xs text-[var(--ink-muted)]">
                        {ind.definisi}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <div className="font-semibold text-[var(--ink-primary)]">
                        {kat?.nama_kategori}
                      </div>
                      <div className="font-mono-num text-[var(--ink-muted)]">
                        {kat?.ikut_skor
                          ? `${formatNumber(Number(bk?.bobot ?? 0) * 100, 0)}%`
                          : 'Rasio Penyebut'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                      <div>{ind.satuan}</div>
                      <div className="text-[var(--ink-muted)]">{ind.arah_penilaian}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                      {ind.ikut_skor ? `${formatNumber(Number(bi?.bobot ?? 0) * 100, 0)}%` : '-'}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-xs">
                      {bm ? (
                        <div>
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {formatNumber(Number(bm.nilai_minimum), 2)} ke{' '}
                            {formatNumber(Number(bm.nilai_target), 2)}
                          </div>
                          <div className="text-[var(--ink-muted)]">{bm.satuan_benchmark}</div>
                        </div>
                      ) : (
                        'Penyebut rasio'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                      {bm ? (
                        <>
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {bm.sumber_benchmark}
                          </div>
                          <p className="mt-0.5 max-w-xs text-[var(--ink-muted)]">
                            {bm.dasar_penetapan}
                          </p>
                        </>
                      ) : (
                        'Digunakan sebagai penyebut metrik rasio agar provinsi berpenduduk atau luas besar tidak otomatis unggul.'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="jp-panel mt-6 overflow-hidden rounded-lg border border-[var(--border)] lg:mt-8">
        <div className="border-b border-[var(--border)] px-5 py-4 sm:px-6">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Katalog Sumber Data Resmi ({sumber.length} Sumber)
          </h2>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {sumber.map((s) => (
            <div
              key={s.id_sumber}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                  {s.nama_instansi} | Terbit {s.tahun_publikasi}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                  {s.judul_publikasi}
                </div>
                {s.keterangan && (
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{s.keterangan}</p>
                )}
              </div>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] sm:w-auto"
              >
                Buka Tautan
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
