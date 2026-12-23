'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from './BrandLogo';

type AuthMode = 'login' | 'register';

interface OpenAuthOptions {
  mode?: AuthMode;
  redirectTo?: string;
}

interface AuthModalContextValue {
  openAuthModal: (options?: OpenAuthOptions) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue>({
  openAuthModal: () => {},
  closeAuthModal: () => {},
});

export function useAuthModal() {
  return useContext(AuthModalContext);
}

interface AuthFormBodyProps {
  initialMode?: AuthMode;
  redirectTo?: string;
  onSuccess?: () => void;
  onClose?: () => void;
  showCloseButton?: boolean;
}

export function AuthFormBody({
  initialMode = 'login',
  redirectTo,
  onSuccess,
  onClose,
  showCloseButton = false,
}: AuthFormBodyProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [namaLengkap, setNamaLengkap] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [initialMode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMsg('Format email tidak valid. Gunakan alamat email yang benar (contoh: nama@domain.id).');
      setLoading(false);
      return;
    }

    const supabase = createClient();
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
        onSuccess?.();
        if (redirectTo && redirectTo.startsWith('/')) {
          router.push(redirectTo);
        }
        router.refresh();
      } else {
        if (namaLengkap.trim().length < 2) {
          throw new Error('Nama pengguna minimal 2 karakter.');
        }
        if (password.length < 6) {
          throw new Error('Kata sandi minimal 6 karakter.');
        }
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              nama_lengkap: namaLengkap.trim(),
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          onSuccess?.();
          if (redirectTo && redirectTo.startsWith('/')) {
            router.push(redirectTo);
          }
          router.refresh();
        } else {
          setSuccessMsg(
            'Pendaftaran berhasil. Periksa kotak masuk email Anda untuk konfirmasi akun sebelum masuk.'
          );
          setMode('login');
        }
      }
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : '';
      const lower = raw.toLowerCase();
      if (lower.includes('invalid login credentials')) {
        setErrorMsg('Email atau kata sandi tidak sesuai.');
      } else if (lower.includes('email not confirmed')) {
        setErrorMsg('Email belum terkonfirmasi. Periksa kotak masuk atau nonaktifkan konfirmasi email di pengaturan auth.');
      } else if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) {
        setErrorMsg('Batas pengiriman email konfirmasi bawaan Supabase (2 email/jam) sedang tercapai. Nonaktifkan opsi Confirm email di Supabase Auth atau pasang Custom SMTP.');
      } else if (lower.includes('already registered')) {
        setErrorMsg('Alamat email sudah terdaftar. Silakan masuk.');
      } else if (lower.includes('invalid') && lower.includes('email')) {
        setErrorMsg('Alamat email ditolak oleh server. Gunakan email yang valid.');
      } else {
        setErrorMsg(raw || 'Terjadi kesalahan autentikasi.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
      <div className="h-[3px] w-full bg-gradient-to-r from-[var(--accent)] via-[var(--accent)] to-[var(--signal)]" />

      <div className="p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-9 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] sm:text-xl">
                {mode === 'login' ? 'Masuk Akun' : 'Buat Akun Baru'}
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Portal Jejak Pembangunan Indonesia
              </p>
            </div>
          </div>

          {showCloseButton && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela masuk"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'login'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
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
            className={`rounded-lg py-2 text-xs font-semibold transition-all ${
              mode === 'register'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-sm'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Daftar
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-700 dark:text-emerald-300">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
                Nama Pengguna
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Masukkan nama pengguna"
                  className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] pl-9 pr-3 text-sm text-[var(--ink-primary)]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@domain.id"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] pl-9 pr-3 text-sm text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-primary)]">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] pl-9 pr-10 text-sm text-[var(--ink-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-xl bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] shadow-sm transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {loading ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Buat Akun'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [redirectTo, setRedirectTo] = useState<string | undefined>(undefined);

  const openAuthModal = useCallback((options?: OpenAuthOptions) => {
    setMode(options?.mode ?? 'login');
    setRedirectTo(options?.redirectTo);
    setOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <AuthModalContext.Provider value={{ openAuthModal, closeAuthModal }}>
      {children}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Autentikasi Akun"
          onClick={closeAuthModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <AuthFormBody
              initialMode={mode}
              redirectTo={redirectTo}
              onSuccess={closeAuthModal}
              onClose={closeAuthModal}
              showCloseButton
            />
          </div>
        </div>
      )}
    </AuthModalContext.Provider>
  );
}
