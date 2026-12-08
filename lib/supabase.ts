import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

export const isCloudSaveConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let cachedClient: SupabaseClient | null = null;

/**
 * Lazily return the Supabase client when NEXT_PUBLIC_SUPABASE_* env vars are configured.
 * Returns null when cloud save is disabled so local play works without runtime errors.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isCloudSaveConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey);
  }
  return cachedClient;
}
