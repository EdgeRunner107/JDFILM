import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { createSettingsRepository } from './config-storage';
import type { Database } from './supabase-client';
import { DEFAULT_CONFIG } from './default-config';
// Request-scoped memoization only. No user session or privileged server key.
export const metadataConfig = cache(async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return DEFAULT_CONFIG;
  try {
    const client = createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}});
    const snapshot = await createSettingsRepository(client,3500).loadConfig();
    return snapshot.config ?? DEFAULT_CONFIG;
  } catch { return DEFAULT_CONFIG; }
});
