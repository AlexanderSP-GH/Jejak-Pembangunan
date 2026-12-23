'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthFormBody } from '@/components/AuthModalContext';

function MasukFallbackContent() {
  const searchParams = useSearchParams();
  const lanjut = searchParams.get('lanjut') || '/';

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-12">
      <AuthFormBody initialMode="login" redirectTo={lanjut} />
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-12 text-sm">Memuat...</div>}>
      <MasukFallbackContent />
    </Suspense>
  );
}
