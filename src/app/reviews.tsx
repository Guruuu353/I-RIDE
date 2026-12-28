import { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { uploadPhoto } from '../lib/upload';
import { card, box } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';
import { Chip } from '../components/Topics';

const bikes: Record<string, string[]> = { Bajaj: ['Boxer BM 100', 'Boxer 150', 'Pulsar 150'], TVS: ['HLX 125', 'Apache 160'], Honda: ['CG 125', 'Ace CB125', 'XR150L'], Yamaha: ['Crux', 'YBR125', 'MT-15'],
  Suzuki: ['GN125', 'DR200'], KTM: ['Duke 200', '390 Adventure'], Kawasaki: ['Ninja 400', 'Versys 650'], 'Royal Enfield': ['Classic 350', 'Himalayan'], BMW: ['G 310 GS', 'R 1250 GS'], Other: [] };
const Row = ({ list, value, set }: { list: string[]; value: string; set: (v: string) => void }) =>
  <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{list.map(x => <Chip key={x} label={x} on={x === value} press={() => set(x)} />)}</ScrollView>;
export default function Reviews() {
  const [rows, setRows] = useState<any[]>([]), [make, setMake] = useState('Bajaj'), [model, setModel] = useState(''), [other, setOther] = useState('');
  const [body, setBody] = useState(''), [stars, setStars] = useState(0), [photo, setPhoto] = useState(''), [error, setError] = useState('');
  const load = useCallback(async () => { const r = await supabase.from('reviews').select('*,profiles!reviews_author_fkey(username)').limit(300); if (r.error) notify(r.error.message); else setRows(r.data); }, []);
  useEffect(() => { load(); }, [load]);
  const custom = make === 'Other' || model === 'Other';
  const shown = rows.filter(r => (make === 'Other' ? !bikes[r.make] : r.make === make) && (!model || model === 'Other' || r.model === model));
  const avg = shown.length ? (shown.reduce((s, r) => s + r.rating, 0) / shown.length).toFixed(1) : null;
  const add = async () => {
    const parts = other.trim().split(/\s+/);
    const m = make === 'Other' ? parts[0] : make, md = custom ? (make === 'Other' ? parts.slice(1).join(' ') : other.trim()) : model;
    if (!m || !md) return setError(make === 'Other' ? 'Type the make, then the model.' : 'Choose or type the model.');
    if (!stars) return setError('Tap the stars to rate.');
    if (body.trim().length < 10) return setError('Tell riders a bit more (10 letters or more).');
    const r = await supabase.from('reviews').insert({ make: m, model: md, rating: stars, body: body.trim(), photo: photo || null });
    if (r.error) return setError(r.error.code === '23505' ? 'You already reviewed this model.' : r.error.message);
    setBody(''); setStars(0); setPhoto(''); setError(''); load();
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 80 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Bike reviews' }} />
      <View style={card}><Text style={{ fontWeight: '900' }}>Pick a bike</Text>
        <Row list={Object.keys(bikes)} value={make} set={v => { setMake(v); setModel(''); setOther(''); }} />
        {make !== 'Other' && <Row list={[...bikes[make], 'Other']} value={model} set={setModel} />}
        {custom && <TextInput style={box} placeholder={make === 'Other' ? 'Make and model' : 'Model'} value={other} onChangeText={setOther} />}
        {avg && <Text style={{ fontSize: 22, fontWeight: '900' }}>★ {avg} · {shown.length} review{shown.length > 1 ? 's' : ''}</Text>}</View>
      {shown.map(r => <View key={r.id} style={card}>{!!r.photo && <Image source={{ uri: r.photo }} style={{ width: '100%', height: 200, borderRadius: 12 }} />}
        <Text style={{ fontWeight: '900' }}>{r.make} {r.model} {'★'.repeat(r.rating)}</Text><Text>{r.body}</Text><Text style={{ color: C.muted }}>{r.profiles?.username ?? 'Rider'}</Text></View>)}
      <View style={card}><Text style={{ fontWeight: '900' }}>Your review</Text>
        <Text style={{ fontSize: 34 }}>{[1, 2, 3, 4, 5].map(n => <Text key={n} style={{ fontSize: 34, color: '#ff9f1c' }} onPress={() => setStars(n)}>{n <= stars ? '★' : '☆'}</Text>)}</Text>
        <TextInput style={box} multiline placeholder="Fuel use, comfort, reliability, running costs" value={body} onChangeText={setBody} />
        <Button title={photo ? 'Change photo ✓' : '📷 Add a photo of the bike'} color="#555" onPress={async () => { const u = await uploadPhoto(); if (u) setPhoto(u); }} />
        {!!error && <Text style={{ color: '#e5484d' }}>{error}</Text>}<Button title="Post review" onPress={add} /></View>
    </ScrollView>
  );
}
