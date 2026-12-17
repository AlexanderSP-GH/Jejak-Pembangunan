import { LaporClient } from '@/components/LaporClient';
import { getCategories, getProvinces } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function LaporPage({
  searchParams,
}: {
  searchParams: Promise<{ provinsi?: string }>;
}) {
  const sp = await searchParams;
  const [provinces, categories] = await Promise.all([getProvinces(), getCategories()]);
  const initialProvinsi = sp.provinsi ? Number(sp.provinsi) : undefined;

  return (
    <LaporClient
      provinces={provinces}
      categories={categories}
      initialProvinsi={Number.isFinite(initialProvinsi) ? initialProvinsi : undefined}
    />
  );
}
