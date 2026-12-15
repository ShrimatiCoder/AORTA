import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';
import { fetchIndianListings } from './jsearch.ts';

function matchesSecret(received: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(received), digest(expected));
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } });
  }
  const importSecret = Deno.env.get('OPPORTUNITIES_IMPORT_SECRET');
  if (!importSecret || !matchesSecret(request.headers.get('x-import-secret') ?? '', importSecret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const apiKey = Deno.env.get('JSEARCH_API_KEY');
  const transport = Deno.env.get('JSEARCH_TRANSPORT') ?? 'rapidapi';
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!apiKey || !supabaseUrl || !serviceKey || !['rapidapi', 'direct'].includes(transport)) {
    return Response.json({ error: 'Importer configuration is incomplete' }, { status: 503 });
  }

  const scope = new URL(request.url).searchParams.get('scope') ?? 'general';
  if (scope !== 'general' && scope !== 'iit' && scope !== 'nit') {
    return Response.json({ error: 'Unknown search scope' }, { status: 400 });
  }
  let result;
  try {
    result = await fetchIndianListings(apiKey, transport === 'direct' ? 'direct' : 'rapidapi', fetch, scope);
  } catch (error) {
    console.error('JSearch import failed', error instanceof Error ? error.message : 'Unknown provider error');
    return Response.json({ error: 'JSearch request failed' }, { status: 502 });
  }

  if (result.listings.length) {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
    const { error } = await supabase.from('opportunities').upsert(result.listings, {
      onConflict: 'provider,provider_listing_id',
      defaultToNull: false,
    });
    if (error) {
      console.error('Opportunity upsert failed', error.code);
      return Response.json({ error: 'Could not save listings' }, { status: 500 });
    }
  }
  return Response.json({ saved: result.listings.length, skipped: result.skipped });
});
