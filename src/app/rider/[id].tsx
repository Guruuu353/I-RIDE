import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId, ask } from '../../lib/notify';
import { card } from '../../lib/ui';
import { C } from '../../lib/theme';
import { Text } from '../../components/Themed';
import Button from '../../components/Button';
import { Chip } from '../../components/Topics';

const skills = ['Defensive riding', 'Night riding', 'Off-road', 'Long distance', 'Mechanics', 'First aid', 'Pillion carrying', 'Group leading'];
export default function Rider() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [d, setD] = useState<any>(null);
  const load = useCallback(async () => {
    const me = await myId();
    const [p, c, f, posts, mine] = await Promise.all([
      supabase.from('profiles').select('username,full_name,town,style,years,bio,avatar_url,skills').eq('id', id).maybeSingle(),
      supabase.rpc('rider_card', { u: id }),
      supabase.from('follows').select('accepted').eq('follower', me).eq('followed', id).maybeSingle(),
      supabase.from('posts').select('id,body,media').eq('author', id).order('created_at', { ascending: false }).limit(30),
      supabase.from('rider_ratings').select('stars').eq('rider', id).eq('rater', me).maybeSingle()]);
    setD({ me, p: p.data ?? {}, c: c.data ?? {}, follow: f.data, posts: posts.data ?? [], mine: mine.data?.stars ?? 0 });
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!d) return null;
  const { p, c, me, follow } = d, self = me === id;
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.message); load(); };
  const badge = c.km >= 1000 ? '🏆 Road veteran' : c.km >= 100 ? '🛣 Regular rider' : '🌱 Starter';
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: p.username ?? 'Rider' }} />
      <View style={[card, { alignItems: 'center' }]}>
        {p.avatar_url ? <Image source={{ uri: p.avatar_url }} style={{ width: 110, height: 110, borderRadius: 55, borderWidth: 3, borderColor: '#ff6a13' }} /> : <Text style={{ fontSize: 60 }}>🏍️</Text>}
        <Text style={{ fontSize: 24, fontWeight: '900' }}>{p.full_name || p.username || 'Rider'}</Text>
        <Text style={{ color: C.muted }}>{[p.town, p.style, p.years != null && `${p.years} years riding`].filter(Boolean).join(' · ')}</Text>
        <Text style={{ fontWeight: '800' }}>{badge}{c.rating ? `  ·  ★ ${c.rating} (${c.ratings})` : ''}</Text>
        <Text style={{ textAlign: 'center' }}>{p.bio}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch' }}>{[[c.followers, 'Followers'], [c.following, 'Following'], [c.likes, 'Likes'], [c.km ?? '–', 'Km']].map(([v, k]) =>
          <View key={k} style={{ alignItems: 'center' }}><Text style={{ fontSize: 22, fontWeight: '900' }}>{v ?? 0}</Text><Text style={{ color: C.muted }}>{k}</Text></View>)}</View>
        {!self && <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title={follow ? (follow.accepted ? 'Unfollow' : 'Requested · cancel') : 'Follow'} onPress={() => run(follow ? supabase.from('follows').delete().match({ follower: me, followed: id }) : supabase.from('follows').insert({ follower: me, followed: id }))} />
          <Button title="Message" color="#161616" onPress={() => router.push(`/chat/${id}`)} />
          <Button title="Block" color="#777" onPress={() => ask('Block this rider?', async () => { const { error } = await supabase.from('blocks').insert({ blocker: me, blocked: id }); if (error) notify(error.message); else router.replace('/'); })} /></View>}
        {!self && c.can_rate && <Text>Rate as a rider: {[1, 2, 3, 4, 5].map(n => <Text key={n} style={{ fontSize: 30, color: '#ff9f1c' }} onPress={() => run(supabase.from('rider_ratings').upsert({ rider: id, rater: me, stars: n }))}>{n <= d.mine ? '★' : '☆'}</Text>)}</Text>}
      </View>
      <View style={card}><Text style={{ fontWeight: '900' }}>{self ? 'Your skills (tap to choose)' : 'Skills (self-declared)'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(self ? skills : p.skills ?? []).map((s: string) => <Chip key={s} label={s} on={!!p.skills?.includes(s)}
          press={() => self && run(supabase.from('profiles').update({ skills: p.skills.includes(s) ? p.skills.filter((x: string) => x !== s) : [...p.skills, s] }).eq('id', id))} />)}</View></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 4 }}>{d.posts.map((x: any) => <Pressable key={x.id} onPress={() => router.push(`/post/${x.id}`)}
        style={{ width: '32.5%', aspectRatio: 1, backgroundColor: C.card, borderRadius: 10, overflow: 'hidden', justifyContent: 'center' }}>
        {x.media?.[0] && !/\.(mp4|webm|mov)$/i.test(x.media[0]) ? <Image source={{ uri: x.media[0] }} style={{ width: '100%', height: '100%' }} />
          : <Text numberOfLines={4} style={{ padding: 8, textAlign: 'center' }}>{x.media?.[0] ? '🎥 Video' : x.body}</Text>}</Pressable>)}</View>
    </ScrollView>
  );
}
