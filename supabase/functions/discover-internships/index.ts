import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from 'npm:@supabase/supabase-js@2.118.0';

const queries = [
  'site:linkedin.com/posts ("IIT" OR "Indian Institute of Technology") internship applications',
  'site:linkedin.com/posts ("NIT" OR "National Institute of Technology") research internship applications',
  'site:ac.in "Indian Institute of Technology" internship apply',
  'site:ac.in "National Institute of Technology" internship applications',
  'site:gov.in India internship applications students deadline',
  '(site:nic.in OR site:internship.aicte-india.org) internship apply India',
];
const base = 'https://api.apify.com/v2';
const actor = 'apify~google-search-scraper';
const hash = (s: string) => createHash('sha256').update(s).digest();

Deno.serve(async request => {
  const secret = Deno.env.get('OPPORTUNITIES_IMPORT_SECRET');
  if (!secret || !timingSafeEqual(hash(secret), hash(request.headers.get('x-import-secret') ?? ''))) {
    return Response.json({error:'Unauthorized'}, {status:401});
  }
  if (request.method !== 'POST') return Response.json({error:'POST required'}, {status:405});
  const action = new URL(request.url).searchParams.get('action') ?? 'status';
  if (action === 'start' && Deno.env.get('APIFY_PAID_RUNS_ENABLED') !== 'true') {
    return Response.json({status:'PAUSED'}, {status:403});
  }
  const token = Deno.env.get('APIFY_TOKEN');
  if (!token) return Response.json({error:'APIFY_TOKEN is missing'}, {status:503});
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const day = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const headers = {Authorization: 'Bearer ' + token, 'Content-Type':'application/json'};
  const runs = db.from('internship_discovery_runs');
  try {
    if (action === 'start') {
      const {error} = await runs.insert({run_day:day});
      if (error && error.code !== '23505') throw new Error('Could not reserve daily run');
      if (!error) {
        const since = new Date(Date.now()-30*86400000).toISOString().slice(0,10);
        const response = await fetch(base + '/actors/' + actor + '/runs?maxTotalChargeUsd=0.05&timeout=180', {
          method:'POST', headers, body:JSON.stringify({
            queries:queries.map(q => q+' after:'+since).join('\n'),
            countryCode:'in', languageCode:'en', maxPagesPerQuery:1, maxConcurrency:2,
          }),
        });
        if (!response.ok) throw new Error('Apify start returned HTTP '+response.status);
        const {data} = await response.json();
        const saved = await runs.update({actor_run_id:data.id}).eq('run_day',day);
        if (saved.error) throw new Error('Could not record Actor run ID');
      }
    } else if (action !== 'status') return Response.json({error:'Unknown action'}, {status:400});
    const {data:row,error} = await runs.select('actor_run_id').eq('run_day',day).maybeSingle();
    if (error) throw new Error('Could not read daily run');
    if (!row) return Response.json({status:'NOT_STARTED'});
    if (!row.actor_run_id) return Response.json({status:'RESERVED',day});
    const response = await fetch(base+'/actor-runs/'+encodeURIComponent(row.actor_run_id),{headers});
    if (!response.ok) throw new Error('Apify status returned HTTP '+response.status);
    const {data:run} = await response.json();
    if (run.status !== 'SUCCEEDED') return Response.json({status:run.status,runId:run.id});
    const dataset = await fetch(base+'/datasets/'+encodeURIComponent(run.defaultDatasetId)+'/items?clean=true&limit=6',{headers});
    if (!dataset.ok) throw new Error('Apify dataset returned HTTP '+dataset.status);
    const pages = await dataset.json();
    const candidates = pages.flatMap((page: {organicResults?: {url:string;title:string;description?:string}[]}) =>
      (page.organicResults ?? []).map(({url,title,description})=>({url,title,description})));
    return Response.json({status:run.status,runId:run.id,candidates});
  } catch (error) {
    return Response.json({error:error instanceof Error ? error.message : 'Discovery failed'}, {status:502});
  }
});
