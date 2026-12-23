import { Suspense } from 'react';
import { BandingkanClient } from '@/components/BandingkanClient';
import { getBandingkanBundle } from '@/lib/data';

export const revalidate = 300;

export default async function BandingkanPage() {
  const {
    years,
    provinces,
    categories,
    indicators,
    rankings,
    categoryScores,
    indicatorScores,
    indicatorSources,
  } = await getBandingkanBundle();

  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8 text-sm text-[var(--ink-muted)]">Memuat perbandingan...</div>}>
      <BandingkanClient
        years={years}
        provinces={provinces}
        categories={categories}
        indicators={indicators}
        rankings={rankings}
        categoryScores={categoryScores}
        indicatorScores={indicatorScores}
        indicatorSources={indicatorSources}
      />
    </Suspense>
  );
}
