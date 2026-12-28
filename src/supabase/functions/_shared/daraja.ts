import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
export const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`Missing ${k}`); return v; };
export const admin = () => createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
export async function daraja(path: string, body: Record<string, unknown>) {
  const base = env('MPESA_BASE');
  const auth = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: 'Basic ' + btoa(`${env('MPESA_KEY')}:${env('MPESA_SECRET')}`) } });
  const { access_token } = await auth.json();
  const Timestamp = new Date(Date.now() + 3 * 3600e3).toISOString().replace(/\D/g, '').slice(0, 14);
  const BusinessShortCode = env('MPESA_SHORTCODE');
  const res = await fetch(base + path, { method: 'POST',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ BusinessShortCode, Timestamp, Password: btoa(BusinessShortCode + env('MPESA_PASSKEY') + Timestamp), ...body }) });
  return res.json();
}
