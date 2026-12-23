import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profil } = await supabase
    .from('profil_pengguna')
    .select('peran')
    .eq('id_pengguna', user.id)
    .maybeSingle();

  if (profil?.peran !== 'Admin') {
    return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ ok: true });
}
