import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { admin, env } from '../_shared/daraja.ts';
import { liveToken } from '../_shared/livekit.js';
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' };
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  try {
    const db = admin(), auth = req.headers.get('Authorization') ?? '';
    const { data: { user } } = await db.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return reply({ error: 'Sign in first.' }, 401);
    const { host, title, audience } = await req.json();
    let room = user.id;
    if (title !== undefined) { // going live: paid plan or admin, because video costs money
      const [{ data: plan }, { data: me }] = await Promise.all([db.rpc('plan_of', { u: user.id }), db.from('profiles').select('is_admin').eq('id', user.id).single()]);
      if (plan === 'free' && !me?.is_admin) return reply({ error: 'Live video needs Gold or Platinum.' }, 403);
      const { error } = await db.from('live_streams').upsert({ user_id: user.id, title: String(title).slice(0, 80), audience, expires_at: new Date(Date.now() + 3600000).toISOString() });
      if (error) throw error;
    } else { // watching: the database rules decide, using the viewer's own login
      const asViewer = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } } });
      const { data } = await asViewer.from('live_streams').select('user_id').eq('user_id', host).maybeSingle();
      if (!data) return reply({ error: 'This stream is not available.' }, 404);
      room = host;
    }
    return reply({ url: env('LIVEKIT_URL'), token: await liveToken(env('LIVEKIT_API_KEY'), env('LIVEKIT_API_SECRET'), user.id, room, title !== undefined) });
  } catch (e) { console.error(e); return reply({ error: 'Live video is not set up yet.' }, 500); }
});
