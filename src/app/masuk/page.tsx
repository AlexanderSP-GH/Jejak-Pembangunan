'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Provinsi } from '@/types/database';

function MasukForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const lanjut = searchParams.get('lanjut') || '/';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [idProvinsi, setIdProvinsi] = useState<string>('');
  const [provinces, setProvinces] = useState<Provinsi[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from('provinsi')
      .select('id_provinsi, nama_provinsi')
      .order('nama_provinsi')
      .then(({ data }) => {
        if (data) setProvinces(data as Provinsi[]);
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const supabase = createClient();
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push(lanjut.startsWith('/') ? lanjut : '/');
        router.refresh();
      } else {
        if (namaLengkap.trim().length < 2) {
          throw new Error('Nama lengkap minimal 2 karakter.');
        }
        if (password.length < 6) {
          throw new Error('Kata sandi minimal 6 karakter.');
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              nama_lengkap: namaLengkap.trim(),
              id_provinsi_domisili: idProvinsi ? Number(idProvinsi) : null,
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          router.push(lanjut.startsWith('/') ? lanjut : '/');
          router.refresh();
        } else {
          setSuccessMsg(
            'Pendaftaran berhasil. Silakan periksa email Anda untuk konfirmasi sebelum masuk.'
          );
          setMode('login');
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan autentikasi.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="jp-card p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">
          Autentikasi Akun
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ink-primary)]">
          {mode === 'login' ? 'Masuk ke Jejak Pembangunan' : 'Daftar Akun Masyarakat'}
        </h1>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          {mode === 'login'
            ? 'Gunakan akun Anda untuk mengirim dan memantau tindak lanjut laporan pembangunan.'
            : 'Registrasi akun baru selalu terdaftar sebagai peran Masyarakat.'}
        </p>

        <div className="mt-5 grid grid-cols-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            Daftar
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mt-4 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
                  Provinsi Domisili (Opsional)
                </label>
                <select
                  value={idProvinsi}
                  onChange={(e) => setIdProvinsi(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
                >
                  <option value="">— Pilih provinsi domisili —</option>
                  {provinces.map((p) => (
                    <option key={p.id_provinsi} value={p.id_provinsi}>
                      {p.nama_provinsi}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
              Alamat Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--ink-primary)]">
              Kata Sandi
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-lg bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {loading ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Buat Akun'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-12 text-sm">Memuat...</div>}>
      <MasukForm />
    </Suspense>
  );
}
