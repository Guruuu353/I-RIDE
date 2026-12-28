import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput } from 'react-native';
import Button from '../components/Button';
import { Stack } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { box } from '../lib/ui';

export default function Plans() {
  const [sub, setSub] = useState<any>(null), [phone, setPhone] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.from('subscriptions').select('plan,expires_at').eq('user_id', await myId()).single();
    setSub(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  const active = sub?.expires_at && new Date(sub.expires_at) > new Date();
  const buy = async (plan: string) => {
    setBusy(true);
    const { error } = await supabase.functions.invoke('mpesa-pay', { body: { plan, phone } });
    setBusy(false);
    if (error) return notify((await error.context?.json?.().catch(() => null))?.error ?? error.message);
    notify('Enter your M-Pesa PIN on your phone, then tap Check my payment.');
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Plans' }} />
      <Text style={{ fontSize: 20, fontWeight: '800' }}>Your plan: {active ? sub.plan : 'free'}</Text>
      {active && <Text>Until {new Date(sub.expires_at).toLocaleDateString()}</Text>}
      <Text>Gold: unlimited trips, 15 listings. Platinum: unlimited trips and listings.</Text>
      <Text>Each payment is for 30 days and does not renew by itself. Moving from Gold to Platinum starts a new 30 days.</Text>
      <TextInput style={box} placeholder="M-Pesa number, e.g. 07XXXXXXXX" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <Button title="Gold · KES 299" color="#e85d04" disabled={busy} onPress={() => buy('gold')} />
      <Button title="Platinum · KES 699" color="#444" disabled={busy} onPress={() => buy('platinum')} />
      <Button title="Check my payment" color="#777" onPress={async () => { const { error } = await supabase.functions.invoke('mpesa-recheck'); if (error) notify(error.message); load(); }} />
    </ScrollView>
  );
}
