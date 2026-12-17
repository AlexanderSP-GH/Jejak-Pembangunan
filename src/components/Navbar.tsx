'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Moon, ShieldCheck, Sun, User, X, LogOut } from 'lucide-react';
import { useTheme } from './ThemeProvider';
import { createClient } from '@/lib/supabase/client';
import type { ProfilPengguna } from '@/types/database';

const NAV_ITEMS = [
  { href: '/', label: 'Beranda' },
  { href: '/peringkat', label: 'Peringkat' },
  { href: '/bandingkan', label: 'Bandingkan' },
  { href: '/lapor', label: 'Laporan' },
  { href: '/informasi', label: 'Informasi' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profil, setProfil] = useState<ProfilPengguna | null>(null);

  useEffect(() => {
    const supabase = createClient();

    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setProfil(null);
        return;
      }
      const { data } = await supabase
        .from('profil_pengguna')
        .select('*')
        .eq('id_pengguna', user.id)
        .maybeSingle();
      setProfil((data as ProfilPengguna) ?? null);
    }

    loadProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadProfile();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setProfil(null);
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--accent-soft)] text-[var(--accent)] transition-colors group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 17l6-6 4 4 8-8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M17 7h4v4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div className="leading-tight">
              <span className="font-display block text-base font-bold tracking-tight text-[var(--ink-primary)]">
                JEJAK PEMBANGUNAN
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                Observatorium 38 Provinsi
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Menu Utama">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/' || pathname.startsWith('/wilayah')
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {profil?.peran === 'Admin' && (
              <Link
                href="/admin"
                aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
                className={`ml-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  pathname.startsWith('/admin')
                    ? 'bg-[var(--signal-soft)] text-[var(--signal)]'
                    : 'text-[var(--signal)] hover:bg-[var(--signal-soft)]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {profil ? (
            <div className="hidden items-center gap-2 sm:flex">
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs">
                <User className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span className="max-w-[130px] truncate font-semibold text-[var(--ink-primary)]">
                  {profil.nama_lengkap}
                </span>
                <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                  {profil.peran}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Keluar"
                className="flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <Link
              href="/masuk"
              className="hidden h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] sm:inline-flex"
            >
              Masuk
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Buka navigasi"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/' || pathname.startsWith('/wilayah')
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {profil?.peran === 'Admin' && (
              <Link
                href="/admin"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--signal)]"
              >
                <ShieldCheck className="h-4 w-4" />
                Dashboard Admin
              </Link>
            )}
            <div className="mt-2 border-t border-[var(--border)] pt-2">
              {profil ? (
                <div className="flex items-center justify-between px-2 py-1">
                  <div className="text-xs">
                    <div className="font-semibold text-[var(--ink-primary)]">{profil.nama_lengkap}</div>
                    <div className="text-[var(--ink-muted)]">{profil.peran}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      handleSignOut();
                    }}
                    className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-rose-600"
                  >
                    Keluar
                  </button>
                </div>
              ) : (
                <Link
                  href="/masuk"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full rounded-lg bg-[var(--accent)] py-2.5 text-center text-sm font-semibold text-[var(--accent-ink)]"
                >
                  Masuk / Daftar
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
