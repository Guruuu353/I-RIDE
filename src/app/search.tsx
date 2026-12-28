import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { box, card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import { Chip } from '../components/Topics';

export default function Search() {
  const [q, setQ] = useState(''), [people, setPeople] = useState<any[]>([]), [posts, setPosts] = useState<any[]>([]), [tags, setTags] = useState<[string, number][]>([]);
  useEffect(() => { supabase.from('posts').select('body').order('created_at', { ascending: false }).limit(200).then(r => {
    const n: Record<string, number> = {}; (r.data ?? []).forEach((p: any) => new Set<string>(p.body?.match(/#\w+/g) ?? []).forEach(t => { n[t] = (n[t] ?? 0) + 1; }));
    setTags(Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 10)); }); }, []);
  useEffect(() => { const t = setTimeout(async () => {
    const s = q.replace(/[^\p{L}\p{N}_# ]/gu, '').trim(); if (!s) { setPeople([]); setPosts([]); return; }
    const [a, b] = await Promise.all([supabase.from('profiles').select('id,username,town,avatar_url').ilike('username', `%${s.replace('#', '')}%`).limit(6),
      supabase.from('posts').select('id,body,media').ilike('body', `%${s}%`).order('created_at', { ascending: false }).limit(30)]);
    setPeople(a.data ?? []); setPosts(b.data ?? []); }, 300); return () => clearTimeout(t); }, [q]);
  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Search' }} />
      <View style={{ padding: 12 }}><TextInput style={box} autoFocus placeholder="Riders, posts or #tags" value={q} onChangeText={setQ} /></View>
      {!q && <View style={card}><Text style={{ fontWeight: '900', fontSize: 20 }}>🔥 Trending now</Text>
        {tags.map(([t, n], i) => <Pressable key={t} onPress={() => setQ(t)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 }}>
          <Text style={{ fontSize: 22, fontWeight: '900', color: i < 3 ? '#ff6a13' : C.muted, width: 30 }}>{i + 1}</Text><Text style={{ fontWeight: '800', flex: 1 }}>{t}</Text><Text style={{ color: C.muted }}>{n} posts</Text></Pressable>)}</View>}
      {people.map(p => <Pressable key={p.id} onPress={() => router.push(`/rider/${p.id}`)} style={[card, { flexDirection: 'row', alignItems: 'center' }]}>
        {p.avatar_url ? <Image source={{ uri: p.avatar_url }} style={{ width: 40, height: 40, borderRadius: 20 }} /> : <Text style={{ fontSize: 28 }}>🏍️</Text>}<Text style={{ fontWeight: '800' }}>{p.username}</Text><Text style={{ color: C.muted }}>{p.town}</Text></Pressable>)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, paddingHorizontal: 12 }}>{posts.map(p => <Pressable key={p.id} onPress={() => router.push(`/view/${p.id}`)} style={{ width: '32.5%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden', backgroundColor: C.card, justifyContent: 'center' }}>
        {p.media?.[0] && !/\.(mp4|webm|mov)$/i.test(p.media[0]) ? <Image source={{ uri: p.media[0] }} style={{ width: '100%', height: '100%' }} /> : <Text numberOfLines={4} style={{ padding: 6, textAlign: 'center' }}>{p.media?.[0] ? '🎥 ' : ''}{p.body}</Text>}</Pressable>)}</View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', padding: 12 }}><Chip label="Find riders by interest" on={false} press={() => router.push('/riders')} /></View>
    </ScrollView>
  );
}
