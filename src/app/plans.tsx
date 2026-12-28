import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { box, card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';

// Only benefits the database actually enforces are listed here.
const plans = [
  { id: 'free', name: '🌱 Free', price: 0, color: '#6b7280', perks: ['Feed, stories, chat, maps and SOS', 'Host 2 trips a month', '3 market listings', '1 club', 'Book lessons'] },
  { id: 'gold', name: '🥇 Gold', price: 299, color: '#d4a017', perks: ['Everything in Free', 'Unlimited trips', '15 market listings', '3 clubs', 'Apply to be a trainer and earn', 'Broadcast live video'] },
  { id: 'platinum', name: '💎 Platinum', price: 699, color: '#5b8def', perks: ['Everything in Gold', 'Unlimited market listings', 'Unlimited clubs'] },
];
export default function Plans() {
  const [sub, setSub] = useState<any>(null), [used, setUsed] = useState([0, 0, 0]), [pays, setPays] = useState<any[]>([]), [phone, setPhone] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const id = await myId(), month = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const count = (t: string) => supabase.from(t).select('*', { count: 'exact', head: true });
    const [s, t, l, c, p] = await Promise.all([supabase.from('subscriptions').select('plan,expires_at').eq('user_id', id).single(),
      count('trips').eq('owner', id).gte('created_at', month), count('listings').eq('seller', id).eq('sold', false), count('clubs').eq('owner', id),
      supabase.from('payments').select('id,amount,status,created_at').eq('user_id', id).order('created_at', { ascending: false }).limit(5)]);
    setSub(s.data); setUsed([t.count ?? 0, l.count ?? 0, c.count ?? 0]); setPays(p.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const now = sub?.expires_at && new Date(sub.expires_at) > new Date() ? sub.plan : 'free';
  const max = now === 'free' ? [2, 3, 1] : now === 'gold' ? [null, 15, 3] : [null, null, null];
  const buy = async (plan: string) => {
    if (!/^(\+?254|0)[17]\d{8}$/.test(phone.replace(/\s/g, ''))) return setError('Enter a Safaricom number, e.g. 0712345678.');
    setError(''); setBusy(true);
    const r = await supabase.functions.invoke('mpesa-pay', { body: { plan, phone } });
    setBusy(false);
    if (r.error) return setError((await r.error.context?.json?.().catch(() => null))?.error ?? 'Payment could not start. Try again later.');
    notify('Enter your M-Pesa PIN, then tap Check my payment.');
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Plans' }} />
      <View style={card}><Text style={{ fontSize: 22, fontWeight: '900' }}>You are on {plans.find(p => p.id === now)!.name}</Text>
        {now !== 'free' && <Text style={{ color: C.muted }}>Until {new Date(sub.expires_at).toLocaleDateString()}</Text>}
        {['Trips this month', 'Active listings', 'Clubs'].map((k, i) => <View key={k} style={{ gap: 4 }}><Text>{k}: {used[i]} {max[i] ? `of ${max[i]}` : '· unlimited'}</Text>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line }}><View style={{ height: 8, borderRadius: 4, backgroundColor: '#ff6a13', width: `${max[i] ? Math.min(100, (used[i] / max[i]!) * 100) : 100}%` }} /></View></View>)}</View>
      <View style={card}><Text style={{ fontWeight: '800' }}>M-Pesa number</Text><TextInput style={box} keyboardType="phone-pad" placeholder="07XXXXXXXX" value={phone} onChangeText={setPhone} />
        {!!error && <Text style={{ color: '#e5484d' }}>{error}</Text>}<Text style={{ color: C.muted }}>Each payment lasts 30 days and does not renew by itself.</Text></View>
      {plans.map(p => <View key={p.id} style={[card, { borderWidth: 2, borderColor: p.id === now ? p.color : 'transparent' }]}>
        <Text style={{ fontSize: 22, fontWeight: '900' }}>{p.name}</Text><Text style={{ fontSize: 18, color: p.color, fontWeight: '900' }}>{p.price ? `KES ${p.price} / 30 days` : 'KES 0'}</Text>
        {p.perks.map(x => <Text key={x}>✓ {x}</Text>)}
        {!!p.price && <Button title={p.id === now ? 'Add 30 more days' : `Get ${p.id}`} disabled={busy || (now === 'platinum' && p.id === 'gold')} onPress={() => buy(p.id)} />}</View>)}
      <View style={card}><Button title="Check my payment" color="#555" onPress={async () => { await supabase.functions.invoke('mpesa-recheck'); load(); }} />
        {pays.map(p => <Text key={p.id}>{new Date(p.created_at).toLocaleDateString()} · KES {p.amount} · {p.status}</Text>)}
        <Text style={{ color: '#ff6a13', fontWeight: '800' }} onPress={() => router.push('/support?topic=Payment')}>Problem with a payment? Get help ›</Text></View>
    </ScrollView>
  );
}
