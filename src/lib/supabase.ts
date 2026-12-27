import { createClient } from '@supabase/supabase-js';
import { env } from './env';

export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Handled explicitly once inside AuthCallbackPage so PKCE code_verifier is never consumed twice
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});
