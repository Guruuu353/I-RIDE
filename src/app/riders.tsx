import { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { box, card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';
import { Chip } from '../components/Topics';

const all = ['Weekend rides', 'Long tours', 'Off-road', 'Sport bikes', 'Mechanics', 'Photography', 'Charity rides', 'Boda business', 'Learning to ride', 'Night rides'];
export default function Riders() {
  const [q, setQ] = useState(''), [rows, setRows] = useState<any[]>([]), [me, setMe] = useState<any>(null), [pick, setPick] = useState(''), [near, setNear] = useState(false), [edit, setEdit] = useState(false);
  const loadMe = useCallback(async () => { const id = await myId(); const { data } = await supabase.from('profiles').select('id,town,interests').eq('id', id).single(); setMe(data); if (data && !data.interests?.length) setEdit(true); }, []);
  useEffect(() => { loadMe(); }, [loadMe]);
  useEffect(() => { if (!me) return; const t = setTimeout(async () => {
    const s = q.replace(/[^\p{L}\p{N}_ ]/gu, '').trim();
    let query = supabase.from('profiles').select('id,username,full_name,town,style,avatar_url,interests').not('username', 'is', null).neq('id', me.id).limit(100);
    if (s) query = query.or(`username.ilike.%${s}%,full_name.ilike.%${s}%,town.ilike.%${s}%`);
    if (pick) query = query.contains('interests', [pick]);
    if (near && me.town) query = query.ilike('town', me.town.replace(/[%_]/g, ''));
    const found = (await query).data ?? [];
    // best matches first: shared interests, then same town
    const score = (r: any) => 2 * (r.interests ?? []).filter((i: string) => me.interests.includes(i)).length + (r.town?.toLowerCase() === me.town?.toLowerCase() ? 1 : 0);
    setRows(found.map(r => ({ ...r, score: score(r) })).sort((a, b) => b.score - a.score));
  }, 300); return () => clearTimeout(t); }, [q, pick, near, me]);
  const toggle = async (i: string) => { const next = me.interests.includes(i) ? me.interests.filter((x: string) => x !== i) : [...me.interests, i];
    const { error } = await supabase.from('profiles').update({ interests: next }).eq('id', me.id); if (error) return notify(error.message); setMe({ ...me, interests: next }); };
  const hi = async (r: any) => { const shared = r.interests?.find((i: string) => me.interests.includes(i));
    const { error } = await supabase.from('messages').insert({ recipient: r.id, body: shared ? `👋 Hi! We both like ${shared.toLowerCase()}. Want to ride some time?` : '👋 Hi! Want to ride some time?' });
    notify(!error ? 'Hello sent.' : error.code === '42501' ? 'You already said hi. Wait for a reply.' : error.message); };
  return <FlatList showsVerticalScrollIndicator={false} data={rows} keyExtractor={r => r.id} keyboardShouldPersistTaps="handled"
    ListHeaderComponent={<View style={{ padding: 12, gap: 8 }}><Stack.Screen options={{ headerShown: true, title: 'Find riders' }} />
      <TextInput style={box} placeholder="Name, username or town" value={q} onChangeText={setQ} />
      <Text style={{ fontWeight: '900' }} onPress={() => setEdit(!edit)}>{edit ? 'Why do you ride? Tap all that fit ▴' : '✎ My interests ▾'}</Text>
      {edit && me && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{all.map(i => <Chip key={i} label={i} on={me.interests.includes(i)} press={() => toggle(i)} />)}</View>}
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}><Chip label="📍 My town" on={near} press={() => setNear(!near)} />{all.map(i => <Chip key={i} label={i} on={pick === i} press={() => setPick(pick === i ? '' : i)} />)}</ScrollView></View>}
    ListEmptyComponent={<Text style={{ padding: 16 }}>No riders match. Try fewer filters.</Text>}
    renderItem={({ item }) => <View style={card}>
      <Pressable onPress={() => router.push(`/rider/${item.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {item.avatar_url ? <Image source={{ uri: item.avatar_url }} style={{ width: 56, height: 56, borderRadius: 28 }} /> : <Text style={{ fontSize: 36 }}>🏍️</Text>}
        <View style={{ flex: 1 }}><Text style={{ fontWeight: '900', fontSize: 17 }}>{item.username}</Text><Text style={{ color: C.muted }}>{[item.full_name, item.town, item.style].filter(Boolean).join(' · ')}</Text>
          {item.score > 1 && <Text style={{ color: '#ff6a13', fontWeight: '800' }}>★ Good match</Text>}<Text style={{ color: C.muted }}>{item.interests?.slice(0, 3).join(' · ')}</Text></View></Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Button title="👋 Say hi" onPress={() => hi(item)} /></View><View style={{ flex: 1 }}><Button title="View profile" color="#555" onPress={() => router.push(`/rider/${item.id}`)} /></View></View></View>} />;
}
