import { admin, daraja } from '../_shared/daraja.ts';
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  const db = admin();
  const { data: { user } } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
  if (!user) return new Response('Sign in first', { status: 401, headers });
  const { data } = await db.from('payments').select('provider_ref').eq('user_id', user.id).eq('status', 'pending')
    .order('created_at', { ascending: false }).limit(3);
  for (const p of data ?? []) {
    const q = await daraja('/mpesa/stkpushquery/v1/query', { CheckoutRequestID: p.provider_ref });
    if (q.ResultCode !== undefined) await db.rpc('apply_payment', { ref: p.provider_ref, ok: String(q.ResultCode) === '0' });
  }
  return new Response('{}', { headers });
});
