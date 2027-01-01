import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

// Existing deployments already use these three browser-safe Supabase settings.
const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const env = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_');
const publicKeys = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY'];

export default defineConfig({
  integrations: [react()],
  server: { port: 5173 },
  vite: {
    plugins: [tailwindcss()],
    define: Object.fromEntries(publicKeys.map(key => [
      `import.meta.env.${key}`, JSON.stringify(env[key] ?? ''),
    ])),
  },
});
