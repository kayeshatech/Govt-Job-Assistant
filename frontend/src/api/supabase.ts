import { createClient } from '@supabase/supabase-js';

// The SDK appends its own service paths to the project URL.
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  .replace(/\/(?:rest|auth)\/v1\/*$/i, '')
  .replace(/\/+$/, '');
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

export function getSupabase() {
  if (!supabase) throw new Error('Account service is not configured.');
  return supabase;
}

export default supabase;
