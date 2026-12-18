import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

function anonKeyRole(key: string): string | null {
  const part = key.split('.')[1]
  if (!part) return null
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/')
    const json = JSON.parse(atob(padded)) as { role?: string }
    return typeof json.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

export type SupabaseConfigError = 'missing' | 'not-anon'

export const supabaseConfigError: SupabaseConfigError | null = !url || !anonKey
  ? 'missing'
  : anonKeyRole(anonKey) !== 'anon'
    ? 'not-anon'
    : null

export const supabase: SupabaseClient | null = supabaseConfigError
  ? null
  : createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
