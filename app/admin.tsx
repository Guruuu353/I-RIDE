import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Text, TextInput } from 'react-native';
import Button from '../components/Button';
import { Stack } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { card, call, navigate } from '../lib/ui';

export default function Admin() {
  const [places, setPlaces] = useState<any[]>([]), [reports, setReports] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]), [replies, setReplies] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const [p, r] = await Promise.all([
      supabase.from('places').select('*').eq('verified', false),
      supabase.from('reports').select('*').eq('status', 'open').eq('target_type', 'listing'),
    ]);
    const t = await supabase.from('tickets').select('*').eq('status', 'open').order('created_at');
    setTickets(t.data ?? []); setPlaces(p.data ?? []); setReports(r.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  // The database rejects these actions for anyone who is not an admin.
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.message); load(); };
  const close = (id: string) => run(supabase.from('reports').update({ status: 'closed' }).eq('id', id));
  return (
    <ScrollView>
      <Stack.Screen options={{ headerShown: true, title: 'Admin' }} />
      <Text style={{ padding: 14, fontWeight: '800' }}>Businesses waiting: {places.length}</Text>
      {places.map(p => <View key={p.id} style={card}>
        <Text>{p.name} · {p.kind}</Text>
        <Button title={`Call ${p.phone}`} color="#444" onPress={() => call(p.phone)} />
        <Button title="Check location" color="#444" onPress={() => navigate(p.lat, p.lng)} />
        <Button title="Approve" color="#2a7" onPress={() => run(supabase.from('places').update({ verified: true }).eq('id', p.id))} />
        <Button title="Reject" color="#c00" onPress={() => run(supabase.from('places').delete().eq('id', p.id))} />
      </View>)}
      <Text style={{ padding: 14, fontWeight: '800' }}>Reported listings: {reports.length}</Text>
      {reports.map(r => <View key={r.id} style={card}>
        <Text>{r.reason}</Text>
        <Button title="Remove listing" color="#c00" onPress={async () => { await run(supabase.from('listings').delete().eq('id', r.target_id)); close(r.id); }} />
        <Button title="Dismiss" color="#777" onPress={() => close(r.id)} />
      </View>)}
      <Text style={{ padding: 14, fontWeight: '800' }}>Open tickets: {tickets.length}</Text>
      {tickets.map(t => <View key={t.id} style={card}>
        <Text style={{ fontWeight: '700' }}>{t.subject}</Text><Text>{t.body}</Text>
        <TextInput placeholder="Reply" multiline value={replies[t.id] ?? ''} onChangeText={v => setReplies({ ...replies, [t.id]: v })} />
        <Button title="Send reply and close" color="#2a7" onPress={() => replies[t.id]?.trim()
          ? run(supabase.from('tickets').update({ reply: replies[t.id].trim(), status: 'closed' }).eq('id', t.id)) : notify('Write a reply first.')} />
      </View>)}
    </ScrollView>
  );
}
