import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, ask } from '../lib/notify';
import { metres } from '../lib/route';
import { box, card, navigate } from '../lib/ui';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';
import TripMap from '../components/TripMap';

// ?shared=<id> shows someone's shared route; otherwise your own saved rides.
export default function Rides() {
  const { shared } = useLocalSearchParams<{ shared?: string }>();
  const [rows, setRows] = useState<any[]>([]), [open, setOpen] = useState<any>(null), [title, setTitle] = useState('');
  const load = useCallback(async () => {
    if (shared) { const r = await supabase.from('shared_routes').select('*').eq('id', shared).maybeSingle(); setOpen(r.data ? { ...r.data, route: r.data.line } : null); if (!r.data) notify('This route is not available.'); return; }
    const { data, error } = await supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) notify(error.message); else setRows(data);
  }, [shared]);
  useEffect(() => { load(); }, [load]);
  const share = async () => {
    const line: number[][] = open.route, first = line[0], last = line[line.length - 1];
    // hide the first and last 300 m so homes and parking spots are not revealed
    const safe = line.filter(p => metres(p, first) > 300 && metres(p, last) > 300);
    if (safe.length < 5) return notify('This ride is too short to share safely.');
    if (title.trim().length < 3) return notify('Give the route a name first.');
    const r = await supabase.from('shared_routes').insert({ title: title.trim(), km: open.km, line: safe }).select('id').single();
    if (r.error) return notify(r.error.message);
    const p = await supabase.from('posts').insert({ body: `I recommend this route: ${title.trim()} (${open.km} km) route:${r.data.id} #route` });
    if (p.error) return notify(p.error.message);
    router.push('/');
  };
  const end = open?.route?.[open.route.length - 1];
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: shared ? 'Shared route' : 'My rides' }} />
      {open && <View style={card}>
        <Text style={{ fontWeight: '900', fontSize: 18 }}>{open.title ?? new Date(open.created_at).toLocaleString()} · {open.km} km</Text>
        <View style={{ height: 320 }}><TripMap data={{ riders: [], routes: [open.route], selected: 0, fit: open.id }} /></View>
        {end && <Button title="Ride to the end point" onPress={() => navigate(end[0], end[1])} />}
        {!shared && <><TextInput style={box} placeholder="Name this route to share it" value={title} onChangeText={setTitle} />
          <Button title="Recommend to riders" color="#161616" onPress={share} />
          <Text style={{ color: '#e5484d' }} onPress={() => ask('Delete this ride?', async () => { await supabase.from('rides').delete().eq('id', open.id); setOpen(null); load(); })}>Delete ride</Text></>}
      </View>}
      {!shared && !rows.length && <Text style={card}>No saved rides yet. Record one on the ride map.</Text>}
      {rows.map(r => <Text key={r.id} style={card} onPress={() => { setOpen(r); setTitle(''); }}>🏍️ {new Date(r.created_at).toLocaleDateString()} · {r.km} km · {Math.round(r.seconds / 60)} min</Text>)}
    </ScrollView>
  );
}
