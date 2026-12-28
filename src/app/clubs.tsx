import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { uploadPhoto } from '../lib/upload';
import { box, card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';
import Form from '../components/Form';
import { Chip } from '../components/Topics';

const kinds = ['Touring', 'Boda welfare', 'Sport', 'Off-road', 'Social', 'Charity'];
export default function Clubs() {
  const [rows, setRows] = useState<any[]>([]), [q, setQ] = useState(''), [kind, setKind] = useState(''), [adding, setAdding] = useState(false), [cover, setCover] = useState('');
  const load = useCallback(async () => { const { data, error } = await supabase.from('clubs').select('*,club_members(count)').order('name'); if (error) notify(error.message); else setRows(data); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const shown = rows.filter(c => (!kind || c.category === kind) && `${c.name} ${c.town ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Clubs' }} />
      <View style={{ padding: 12, gap: 8 }}><TextInput style={box} placeholder="Search clubs by name or town" value={q} onChangeText={setQ} />
        <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{kinds.map(k => <Chip key={k} label={k} on={kind === k} press={() => setKind(kind === k ? '' : k)} />)}</ScrollView>
        <Button title={adding ? 'Close' : '＋ Start a club'} onPress={() => setAdding(!adding)} /></View>
      {adding && <View style={card}>
        <Button title={cover ? 'Change cover ✓' : '🖼 Add a cover picture'} color="#555" onPress={async () => { const u = await uploadPhoto(); if (u) setCover(u); }} />
        <Form submit="Create club" fields={[{ key: 'name', label: 'Club name', pattern: /^.{3,50}$/, hint: 'Use 3 to 50 characters.' }, { key: 'category', label: 'Kind of club', options: kinds }, { key: 'town', label: 'Town or area' },
          { key: 'schedule', label: 'When do you meet or ride?' }, { key: 'about', label: 'Who is it for?', multiline: true }, { key: 'rules', label: 'Club rules', multiline: true }]}
          onSubmit={async v => { const { error } = await supabase.from('clubs').insert({ ...v, cover: cover || null }); if (error) return error.code === '23505' ? 'That name is taken.' : error.message; setAdding(false); setCover(''); load(); }} /></View>}
      {!shown.length && <Text style={[card, { textAlign: 'center' }]}>🏁 No clubs match yet.</Text>}
      {shown.map(c => <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)} style={[card, { padding: 0, overflow: 'hidden' }]}>
        {c.cover ? <Image source={{ uri: c.cover }} style={{ width: '100%', height: 150 }} /> : <View style={{ height: 70, backgroundColor: '#e85d04' }} />}
        <View style={{ padding: 14, gap: 4 }}><Text style={{ fontSize: 20, fontWeight: '900' }}>{c.name}</Text><Text style={{ color: C.muted }}>{[c.category, c.town, c.schedule].filter(Boolean).join(' · ')}</Text><Text numberOfLines={2}>{c.about}</Text><Text style={{ fontWeight: '800' }}>👥 {c.club_members[0]?.count ?? 0} riders</Text></View></Pressable>)}
    </ScrollView>
  );
}
