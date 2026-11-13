import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim();

const isPlaceholder = (val: string | undefined): boolean => {
  if (!val) return true;
  return (
    val.includes('your-project-id') ||
    val.includes('your-publishable-key') ||
    val.includes('your-anon-key') ||
    val.length < 10
  );
};

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !isPlaceholder(supabaseUrl) &&
    !isPlaceholder(supabaseKey) &&
    supabaseUrl.startsWith('https://')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function getSupabaseConfigStatus(): {
  isConfigured: boolean;
  hasUrl: boolean;
  hasKey: boolean;
} {
  return {
    isConfigured: isSupabaseConfigured,
    hasUrl: Boolean(supabaseUrl && !isPlaceholder(supabaseUrl)),
    hasKey: Boolean(supabaseKey && !isPlaceholder(supabaseKey)),
  };
}
