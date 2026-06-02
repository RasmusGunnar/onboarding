const env = window.__ONBOARDING_ENV__ ?? {};

export const createSupabaseClient = async () => {
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
    console.warn('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Supabase persistence is disabled.');
    return null;
  }

  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
  return createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
};
