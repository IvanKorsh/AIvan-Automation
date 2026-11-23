import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function initSupabase(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  if (!isValidHttpUrl(supabaseUrl)) {
    console.warn(
      '[AIvan Automations] Ignoring invalid VITE_SUPABASE_URL (must start with http:// or https://). Falling back to Local Demo Mode.',
    );
    return null;
  }

  try {
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  } catch (err) {
    console.warn(
      '[AIvan Automations] Failed to initialize Supabase client. Falling back to Local Demo Mode.',
      err,
    );
    return null;
  }
}

export const supabase: SupabaseClient | null = initSupabase();
export const isSupabaseConfigured = supabase !== null;

export const CASE_IMAGES_BUCKET = 'case-images';
