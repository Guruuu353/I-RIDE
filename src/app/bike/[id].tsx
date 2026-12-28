import { Text, TextInput } from '../../components/Themed';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Image } from 'react-native';
import Button from '../../components/Button';
import { Stack, useLocalSearchParams } from 'expo-router';
import { uploadPhoto } from '../../lib/upload';
import { supabase } from '../../lib/supabase';
import { notify } from '../../lib/notify';
import { box, card } from '../../lib/ui';

const empty = () => ({ done_on: new Date().toISOString().slice(0, 10), work: '', cost: '', next_due_km: '' });
const labels = { done_on: 'Date (YYYY-MM-DD)', work: 'Work done', cost: 'Cost (KES)', next_due_km: 'Next service at (km)' };
export default function Bike() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [bike, setBike] = useState<any>(null), [logs, setLogs] = useState<any[]>([]), [f, setF] = useState(empty());
  const load = useCallback(async () => {
    const [b, l] = await Promise.all([
      supabase.from('bikes').select('*').eq('id', id).maybeSingle(),
      supabase.from('service_logs').select('*').eq('bike_id', id).order('done_on', { ascending: false }),
    ]);
    setBike(b.data); setLogs(l.data ?? []);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    if (!f.work.trim()) return notify('Describe the work done.');
    const { error } = await supabase.from('service_logs').insert({ bike_id: id, done_on: f.done_on, work: f.work.trim(),
      cost: f.cost ? Number(f.cost) : null, next_due_km: f.next_due_km ? Number(f.next_due_km) : null });
    if (error) return notify('Check the date and numbers. ' + error.message);
    setF(empty()); load();
  };
  const total = logs.reduce((s, l) => s + Number(l.cost ?? 0), 0);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Stack.Screen options={{ headerShown: true, title: bike ? `${bike.make} ${bike.model}` : 'Motorcycle' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {bike?.photos?.map((u: string) => <Image key={u} source={{ uri: u }} style={{ width: '48%', aspectRatio: 4 / 3, borderRadius: 12 }} />)}
      </View>
      {bike && bike.photos.length < 6 && <Button title={`Add bike photo (${bike.photos.length}/6)`} color="#161616" onPress={async () => {
        const url = await uploadPhoto(false, false); if (!url) return;
        const { error } = await supabase.from('bikes').update({ photos: [...bike.photos, url] }).eq('id', id);
        if (error) notify(error.message); else load(); }} />}
      {bike && bike.photos.length < 6 && <Button title="📷 Take a photo" color="#555" onPress={async () => { const url = await uploadPhoto(false, true); if (!url) return;
        const { error } = await supabase.from('bikes').update({ photos: [...bike.photos, url] }).eq('id', id); if (error) notify(error.message); else load(); }} />}
      <Text style={{ fontWeight: '800' }}>Total spent: KES {total.toLocaleString()}</Text>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(k =>
        <TextInput key={k} style={box} placeholder={labels[k]} value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} />)}
      <Button title="Save service record" color="#e85d04" onPress={add} />
      {logs.map(l => <View key={l.id} style={card}>
        <Text style={{ fontWeight: '700' }}>{l.done_on} · {l.work}</Text>
        {l.cost != null && <Text>KES {Number(l.cost).toLocaleString()}</Text>}
        {l.next_due_km != null && <Text>Next service at {l.next_due_km} km</Text>}
      </View>)}
    </ScrollView>
  );
}
