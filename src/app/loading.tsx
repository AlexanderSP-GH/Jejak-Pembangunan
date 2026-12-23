export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-24 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
      </div>
      <div className="mt-6 h-80 animate-pulse rounded-lg bg-[var(--bg-subtle)]" />
    </div>
  );
}
