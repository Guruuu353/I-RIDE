import { admin, daraja, env } from '../_shared/daraja.ts';
const prices = { gold: 299, platinum: 699 } as const; // the server decides the price
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  try {
    const db = admin();
    const { data: { user } } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (!user) return reply({ error: 'Sign in first.' }, 401);
    const { plan, phone, lesson_id } = await req.json();
    let amount: number | undefined = prices[plan as keyof typeof prices];
    if (lesson_id) { // the price comes from the trainer's record, never from the app
      const { data: l } = await db.from('lesson_requests').select('learner,status,paid,trainers(price)').eq('id', lesson_id).single();
      if (!l || l.learner !== user.id || l.status !== 'accepted' || l.paid) return reply({ error: 'This lesson cannot be paid.' }, 400);
      amount = Math.ceil(Number((l as any).trainers.price));
    }
    const msisdn = String(phone).replace(/\D/g, '').replace(/^0/, '254');
    if (!amount || !/^254[17]\d{8}$/.test(msisdn)) return reply({ error: 'Enter a valid Safaricom number.' }, 400);
    const { data: sub } = await db.from('subscriptions').select('plan,expires_at').eq('user_id', user.id).single();
    if (plan === 'gold' && sub?.plan === 'platinum' && new Date(sub.expires_at) > new Date()) return reply({ error: 'Platinum is still active.' }, 400);
    const { count } = await db.from('payments').select('*', { count: 'exact', head: true })
      .eq('user_id', user.id).gt('created_at', new Date(Date.now() - 60000).toISOString());
    if (count) return reply({ error: 'Wait a minute before trying again.' }, 429);
    const r = await daraja('/mpesa/stkpush/v1/processrequest', {
      TransactionType: 'CustomerPayBillOnline', Amount: amount, PartyA: msisdn, PartyB: env('MPESA_SHORTCODE'), PhoneNumber: msisdn,
      CallBackURL: `${env('SUPABASE_URL')}/functions/v1/mpesa-callback?key=${env('MPESA_CALLBACK_SECRET')}`,
      AccountReference: 'IRIDE', TransactionDesc: 'Subscription' });
    if (r.ResponseCode !== '0') return reply({ error: r.errorMessage ?? 'M-Pesa request failed.' }, 502);
    const { error } = await db.from('payments').insert({ user_id: user.id, provider: 'mpesa', provider_ref: r.CheckoutRequestID, amount, currency: 'KES', ...(lesson_id ? { lesson_id } : { plan }) });
    if (error) throw error;
    return reply({ ok: true });
  } catch (e) { console.error(e); return reply({ error: 'Payment could not start.' }, 500); }
});
