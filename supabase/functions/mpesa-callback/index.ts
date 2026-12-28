import { admin, daraja, env } from '../_shared/daraja.ts';
Deno.serve(async req => {
  if (new URL(req.url).searchParams.get('key') !== env('MPESA_CALLBACK_SECRET')) return new Response('no', { status: 401 });
  const ref = (await req.json())?.Body?.stkCallback?.CheckoutRequestID;
  if (ref) {
    // never trust the callback body: ask Safaricom what really happened
    const q = await daraja('/mpesa/stkpushquery/v1/query', { CheckoutRequestID: ref });
    if (q.ResultCode !== undefined) {
      const { error } = await admin().rpc('apply_payment', { ref, ok: String(q.ResultCode) === '0' });
      if (error) { console.error(error); return new Response('retry', { status: 500 }); }
    }
  }
  return Response.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});
