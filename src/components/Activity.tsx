import { useCallback, useState } from 'react';
import { Animated, Image, Platform, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { myId } from '../lib/notify';
import { card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text } from './Themed';

export default function Activity() {
  const [tab, setTab] = useState<'Posts' | 'Rides' | 'Trips'>('Posts'), [d, setD] = useState<any>({ Posts: [], Rides: [], Trips: [], followers: 0, following: 0 });
  const [all, setAll] = useState(false), pop = useState(() => new Animated.Value(0))[0];
  useFocusEffect(useCallback(() => { pop.setValue(0); Animated.spring(pop, { toValue: 1, friction: 6, useNativeDriver: Platform.OS !== 'web' }).start(); }, []));
  const open = (k: string) => k === 'Followers' || k === 'Following' ? router.push(`/people?type=${k.toLowerCase()}`) : k === 'Km ridden' ? router.push('/rides') : (setTab('Posts'), setAll(true));
  useFocusEffect(useCallback(() => { (async () => {
    const id = await myId();
    const count = () => supabase.from('follows').select('*', { count: 'exact', head: true });
    const [p, r, t, a, b] = await Promise.all([
      supabase.from('posts').select('id,body,media,likes(count),comments(count),post_views(count)').eq('author', id).order('created_at', { ascending: false }).limit(30),
      supabase.from('rides').select('id,km,seconds,created_at').order('created_at', { ascending: false }).limit(30),
      supabase.from('trips').select('id,title,starts_at').order('starts_at', { ascending: false }).limit(30),
      count().eq('followed', id).eq('accepted', true), count().eq('follower', id).eq('accepted', true)]);
    setD({ Posts: p.data ?? [], Rides: r.data ?? [], Trips: t.data ?? [], followers: a.count ?? 0, following: b.count ?? 0 });
  })(); }, []));
  const km = d.Rides.reduce((s: number, r: any) => s + Number(r.km), 0);
  return (
    <View>
      <Animated.View style={[card, { flexDirection: 'row', justifyContent: 'space-around', opacity: pop, transform: [{ scale: pop }] }]}>
        {[[d.Posts.length, 'Posts'], [d.followers, 'Followers'], [d.following, 'Following'], [km.toFixed(0), 'Km ridden'], [d.Posts.reduce((s: number, x: any) => s + (x.post_views?.[0]?.count ?? 0), 0), 'Views']].map(([v, k]) =>
          <Pressable key={k} onPress={() => open(String(k))} style={{ alignItems: 'center' }}><Text style={{ fontSize: 22, fontWeight: '900' }}>{v}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{k}</Text></Pressable>)}
      </Animated.View>
      <View style={{ flexDirection: 'row', marginHorizontal: 12 }}>{(['Posts', 'Rides', 'Trips'] as const).map(t =>
        <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, padding: 12, borderBottomWidth: 3, borderColor: t === tab ? '#e85d04' : 'transparent' }}>
          <Text style={{ textAlign: 'center', fontWeight: '800' }}>{t}</Text></Pressable>)}</View>
      {!d[tab].length && <Text style={[card, { color: C.muted }]}>Nothing here yet.</Text>}
      {d[tab].slice(0, all ? 30 : 3).map((x: any) => tab === 'Posts' ? <Pressable key={x.id} onPress={() => router.push(`/analytics/${x.id}`)} style={[card, { flexDirection: 'row' }]}>
          {!!x.media?.[0] && !/\.(mp4|webm|mov)$/i.test(x.media[0]) && <Image source={{ uri: x.media[0] }} style={{ width: 64, height: 64, borderRadius: 10 }} />}
          <View style={{ flex: 1 }}><Text numberOfLines={2}>{x.body || 'Photo or video'}</Text><Text style={{ color: C.muted }}>❤️ {x.likes[0]?.count ?? 0}  💬 {x.comments[0]?.count ?? 0}  👁 {x.post_views?.[0]?.count ?? 0}</Text><Text style={{ color: '#ff6a13', fontWeight: '800' }}>Analytics · edit · delete ›</Text></View></Pressable>
        : tab === 'Rides' ? <Text key={x.id} style={card}>🏍️ {x.km} km · {Math.round(x.seconds / 60)} min · {new Date(x.created_at).toLocaleDateString()}</Text>
        : <Text key={x.id} style={card} onPress={() => router.push(`/trip/${x.id}`)}>🗺 {x.title} · {new Date(x.starts_at).toLocaleDateString()}</Text>)}
      {d[tab].length > 3 && <Text onPress={() => setAll(!all)} style={{ textAlign: 'center', padding: 10, fontWeight: '900', color: '#ff6a13' }}>{all ? 'Show less' : `Show all ${d[tab].length}`}</Text>}
    </View>
  );
}
