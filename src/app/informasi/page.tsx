import { ExternalLink } from 'lucide-react';
import { getMethodologyBundle } from '@/lib/data';
import { formatNumber } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function InformasiPage() {
  const { versi, kategori, indikator, bobotKategori, bobotIndikator, benchmark, sumber } =
    await getMethodologyBundle();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
          Dokumentasi Metodologi · {versi?.kode_versi ?? 'v1.0'}
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
          Indikator, Rumus Penilaian, dan Sumber Data
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-[var(--ink-secondary)]">
          {versi?.deskripsi}
        </p>
      </div>

      {/* Rumus & Penanganan Data Tidak Lengkap */}
      <section className="mt-8 grid gap-5 md:grid-cols-2">
        <div className="jp-card p-6">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Rumus Penilaian Berjenjang (0–100)
          </h2>
          <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
            Skor dihitung berbasis benchmark mutlak agar provinsi tidak otomatis mendapat skor 100
            hanya karena menjadi yang tertinggi di antara daerah yang sama-sama tertinggal.
          </p>
          <div className="jp-subtle-box mt-4 space-y-2 p-4 font-mono-num text-xs text-[var(--ink-primary)]">
            <div>1. Skor Indikator = clamp((X - titik_nol) / (titik_penuh - titik_nol) × 100, 0, 100)</div>
            <div>2. Skor Kategori = SUM(skor_indikator × bobot) / SUM(bobot_tersedia)</div>
            <div>3. Skor Total = SUM(skor_kategori × bobot_kat) / SUM(bobot_kat_valid)</div>
          </div>
          <p className="mt-3 text-xs text-[var(--ink-muted)]">
            Untuk indikator berarah <strong>Turun</strong> (Persentase Penduduk Miskin), titik nol
            (25%) dan titik penuh (0%) bertukar posisi pada rumus di atas sehingga nilai di atas 25%
            bernilai 0 dan 0% bernilai 100.
          </p>
        </div>

        <div className="jp-card p-6">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Penanganan Data NULL &amp; Parsial
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-[var(--ink-secondary)]">
            <li>
              • Data belum tersedia disimpan sebagai <code className="font-mono-num">NULL</code>{' '}
              (status <em>Belum Tersedia</em>), bukan angka 0.
            </li>
            <li>
              • <strong>Anti-dominasi kategori:</strong> Kategori multi-indikator hanya dinilai bila
              minimal{' '}
              <strong className="font-mono-num text-[var(--ink-primary)]">
                {formatNumber(Number(versi?.batas_bobot_kategori_min ?? 0.6) * 100, 0)}%
              </strong>{' '}
              bobot indikatornya tersedia (kategori 1 indikator wajib 100%).
            </li>
            <li>
              • <strong>Kelayakan provinsi:</strong> Skor keseluruhan hanya dihitung bila minimal{' '}
              <strong className="font-mono-num text-[var(--ink-primary)]">
                {formatNumber(Number(versi?.batas_kelayakan_skor ?? 70), 0)}%
              </strong>{' '}
              bobot kategori valid dan minimal 60% indikator ternilai tersedia.
            </li>
            <li>
              • Provinsi di bawah batas berstatus <strong>Data belum cukup untuk penilaian</strong>{' '}
              dan dikecualikan dari peringkat normal.
            </li>
          </ul>
        </div>
      </section>

      {/* Interpretasi Skor */}
      <section className="jp-card mt-6 p-6">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          Interpretasi Tingkat Skor
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          {[
            { range: '80 – 100', label: 'Sangat Tinggi', color: 'var(--tier-5)', desc: 'Melampaui atau mendekati standar target nasional.' },
            { range: '65 – 79,9', label: 'Tinggi', color: 'var(--tier-4)', desc: 'Layanan dasar dan ekonomi relatif mapan.' },
            { range: '50 – 64,9', label: 'Sedang', color: 'var(--tier-3)', desc: 'Masih ada ketimpangan pada sebagian sektor.' },
            { range: '35 – 49,9', label: 'Rendah', color: 'var(--tier-2)', desc: 'Memerlukan penguatan infrastruktur dan sosial.' },
            { range: '0 – 34,9', label: 'Tertinggal', color: 'var(--tier-1)', desc: 'Prioritas tinggi intervensi pembangunan.' },
          ].map((t) => (
            <div key={t.label} className="jp-subtle-box p-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: t.color }} />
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

      {/* Daftar 9 Indikator, Bobot & Benchmark */}
      <section className="jp-card mt-6 overflow-hidden">
        <div className="border-b border-[var(--border)] px-6 py-4">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Definisi 9 Indikator, Bobot, dan Benchmark
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                <th className="px-4 py-3">Indikator</th>
                <th className="px-4 py-3">Kategori (Bobot)</th>
                <th className="px-4 py-3">Satuan &amp; Arah</th>
                <th className="px-4 py-3">Bobot Ind.</th>
                <th className="px-4 py-3">Benchmark (0 → 100)</th>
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
                          : 'Kontekstual'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[var(--ink-secondary)]">
                      <div>{ind.satuan}</div>
                      <div className="text-[var(--ink-muted)]">{ind.arah_penilaian}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-xs font-semibold text-[var(--ink-primary)]">
                      {ind.ikut_skor ? `${formatNumber(Number(bi?.bobot ?? 0) * 100, 0)}%` : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-xs">
                      {bm ? (
                        <div>
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {formatNumber(Number(bm.nilai_minimum), 2)} →{' '}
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
                        'Tidak dinilai langsung agar wilayah berpenduduk/luas besar tidak otomatis unggul.'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Katalog Sumber Data & Keterbatasan */}
      <section className="jp-card mt-6 overflow-hidden">
        <div className="border-b border-[var(--border)] px-6 py-4">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Katalog Sumber Data Resmi ({sumber.length} Sumber)
          </h2>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {sumber.map((s) => (
            <div
              key={s.id_sumber}
              className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                  {s.nama_instansi} · Terbit {s.tahun_publikasi}
                </div>
                <div className="mt-0.5 font-semibold text-sm text-[var(--ink-primary)]">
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
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                Buka Tautan
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="jp-subtle-box mt-6 p-6 text-sm text-[var(--ink-secondary)]">
        <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
          Keterbatasan Metode
        </h2>
        <ul className="mt-2 space-y-1.5 text-xs sm:text-sm">
          <li>
            • Rasio fasilitas per 10.000 penduduk belum memperhitungkan kapasitas tempat tidur RS
            atau daya tampung ruang kelas sekolah, sehingga provinsi padat penduduk seperti DKI
            Jakarta dan Jawa Barat tampak lebih rendah pada rasio jumlah unit per penduduk.
          </li>
          <li>
            • Sebagian deret tahun 2024 berstatus <em>Estimasi</em> karena rilis 38 provinsi pasca
            pemekaran 4 DOB Papua belum tersedia seragam di seluruh sektor, sedangkan tahun 2025
            berstatus <em>Parsial</em> karena Panjang Jalan &amp; Faskes 2025 belum dirilis BPS.
          </li>
        </ul>
      </section>
    </div>
  );
}
