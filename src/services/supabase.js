const env = window.__ONBOARDING_ENV__ ?? {};

let clientPromise;

export const getSupabaseConfig = () => ({
  url: env.VITE_SUPABASE_URL ?? '',
  anonKey: env.VITE_SUPABASE_ANON_KEY ?? '',
});

export const createSupabaseClient = async () => {
  const config = getSupabaseConfig();
  if (!config.url || !config.anonKey) {
    console.warn('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Supabase persistence is disabled.');
    return null;
  }

  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  return createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
};

export const getSupabase = () => {
  clientPromise ??= createSupabaseClient();
  return clientPromise;
};

export const requireSupabase = async () => {
  const supabase = await getSupabase();
  if (!supabase) {
    throw new Error('Supabase er ikke konfigureret. Udfyld VITE_SUPABASE_URL og VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
};

export const getCurrentUserId = async () => {
  const supabase = await getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
};
