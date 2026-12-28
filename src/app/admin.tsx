import { Text, TextInput } from '../components/Themed';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Button from '../components/Button';
import { Stack } from 'expo-router';
import Form from '../components/Form';
import { uploadPhoto } from '../lib/upload';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { card, call, navigate } from '../lib/ui';

export default function Admin() {
  const [trainers, setTrainers] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({}), [banners, setBanners] = useState<any[]>([]);
  const [places, setPlaces] = useState<any[]>([]), [reports, setReports] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]), [replies, setReplies] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const [p, r] = await Promise.all([
      supabase.from('places').select('*').eq('verified', false),
      supabase.from('reports').select('*').eq('status', 'open'),
    ]);
    const t = await supabase.from('tickets').select('*').eq('status', 'open').order('created_at');
    setTickets(t.data ?? []); setPlaces(p.data ?? []); setStats((await supabase.rpc('admin_stats')).data ?? {}); setBanners((await supabase.from('banners').select('*')).data ?? []); setTrainers((await supabase.from('trainers').select('*').eq('verified', false)).data ?? []); setReports(r.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  // The database rejects these actions for anyone who is not an admin.
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.message); load(); };
  const close = (id: string) => run(supabase.from('reports').update({ status: 'closed' }).eq('id', id));
  return (
    <ScrollView>
      <Stack.Screen options={{ headerShown: true, title: 'Admin' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 }}>{Object.entries(stats).map(([k, v]) => <View key={k} style={{ backgroundColor: '#1d2433', borderRadius: 14, padding: 14, minWidth: 104 }}>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>{v}</Text><Text style={{ color: '#aab' }}>{k}</Text></View>)}</View>
      <View style={card}><Text style={{ fontWeight: '800' }}>Banner adverts</Text>
        {banners.map(b => <View key={b.id} style={{ gap: 4 }}><Text>{b.title}</Text><Button title="Remove banner" color="#c00" onPress={() => run(supabase.from('banners').delete().eq('id', b.id))} /></View>)}
        <Form submit="Choose picture and publish" fields={[{ key: 'title', label: 'Headline' }, { key: 'link', label: 'Link (https://…)', optional: true, pattern: /^https:\/\/.+/, hint: 'Start with https://' }]}
          onSubmit={async v => { const image = await uploadPhoto(); if (!image) return 'Choose a picture.'; const { error } = await supabase.from('banners').insert({ image, title: v.title, link: v.link || null }); if (error) return error.message; load(); }} /></View>
      {trainers.map(t => <View key={t.user_id} style={card}><Text>Trainer: {t.name} · {t.area}</Text>
        <Button title={`Call ${t.phone}`} color="#444" onPress={() => call(t.phone)} />
        <Button title="Approve trainer" color="#2a7" onPress={() => run(supabase.from('trainers').update({ verified: true }).eq('user_id', t.user_id))} />
        <Button title="Reject" color="#c00" onPress={() => run(supabase.from('trainers').delete().eq('user_id', t.user_id))} /></View>)}
      <Text style={{ padding: 14, fontWeight: '800' }}>Businesses waiting: {places.length}</Text>
      {places.map(p => <View key={p.id} style={card}>
        <Text>{p.name} · {p.kind}</Text>
        <Button title={`Call ${p.phone}`} color="#444" onPress={() => call(p.phone)} />
        <Button title="Check location" color="#444" onPress={() => navigate(p.lat, p.lng)} />
        <Button title="Approve" color="#2a7" onPress={() => run(supabase.from('places').update({ verified: true }).eq('id', p.id))} />
        <Button title="Reject" color="#c00" onPress={() => run(supabase.from('places').delete().eq('id', p.id))} />
      </View>)}
      <Text style={{ padding: 14, fontWeight: '800' }}>Reports: {reports.length}</Text>
      {reports.map(r => <View key={r.id} style={card}>
        <Text>{r.reason}</Text>
        <Button title={`Remove ${r.target_type}`} color="#c00" onPress={async () => { await run(supabase.from(r.target_type === 'topic' ? 'topics' : r.target_type === 'post' ? 'posts' : r.target_type === 'trip' ? 'trips' : 'listings').delete().eq('id', r.target_id)); close(r.id); }} />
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
