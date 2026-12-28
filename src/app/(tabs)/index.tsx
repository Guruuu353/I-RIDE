import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput, Link } from '../../components/Themed';
import { C } from '../../lib/theme';
import { useCallback, useRef, useState } from 'react';
import { Animated, FlatList, Image, ScrollView, Platform, Pressable, Share, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { uploadPhoto } from '../../lib/upload';
import Media from '../../components/Media';
import Stories from '../../components/Stories';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';
import { box, card } from '../../lib/ui';
import Button from '../../components/Button';

import Post from '../../components/PostCard';
import Banners from '../../components/Banners';
const PAGE = 10;
export default function Feed() {
  const [posts, setPosts] = useState<any[]>([]), [me, setMe] = useState(''), [unread, setUnread] = useState(0);
  const [body, setBody] = useState(''), [photo, setPhoto] = useState('');
  const [following, setFollowing] = useState<string[]>([]), [pending, setPending] = useState<string[]>([]), [followers, setFollowers] = useState(0);
  const [busy, setBusy] = useState(false), [posting, setPosting] = useState(false);
  const { tag } = useLocalSearchParams<{ tag?: string }>();
  // counts a view once per rider, after a post is mostly on screen for a second
  const seen = useRef({ config: { itemVisiblePercentThreshold: 60, minimumViewTime: 1000 }, on: ({ viewableItems }: any) => {
    setActive(viewableItems[0]?.item.id ?? '');
    viewableItems.forEach((v: any) => supabase.from('post_views').insert({ post_id: v.item.id }).then(() => {})); } }).current;
  const loading = useRef(false), done = useRef(false);
  const [mode, setMode] = useState<'Latest' | 'For you' | 'Following'>('Latest'), [active, setActive] = useState(''), [toStory, setToStory] = useState(false), [storyKey, setStoryKey] = useState(0);
  // For you: newest first, lifted by people you follow, likes and comments; older posts sink
  const score = (p: any) => ((following.includes(p.author) ? 4 : 0) + p.likes.length + 2 * (p.comments[0]?.count ?? 0) + 1) / Math.pow((Date.now() - Date.parse(p.created_at)) / 3600000 + 2, 0.8);
  const ranked: any[] = [];
  for (let i = 0; i < posts.length; i += PAGE) ranked.push(...posts.slice(i, i + PAGE).sort((a, b) => score(b) - score(a)));
  const shown = mode === 'Following' ? posts.filter(p => following.includes(p.author) || p.author === me) : mode === 'For you' ? ranked : posts;
  const counts: Record<string, number> = {};
  posts.forEach(p => new Set<string>(p.body?.match(/#\w+/g) ?? []).forEach(t => { counts[t] = (counts[t] ?? 0) + 1; }));
  const trending = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const load = useCallback(async (before?: string) => {
    if (loading.current || (before && done.current)) return;
    loading.current = true; setBusy(true);
    const uid = await myId(); setMe(uid);
    const [mine, fans] = await Promise.all([supabase.from('follows').select('followed,accepted').eq('follower', uid), supabase.from('follows').select('*', { count: 'exact', head: true }).eq('followed', uid)]);
    setFollowing((mine.data ?? []).map((f: any) => f.followed)); setPending((mine.data ?? []).filter((f: any) => !f.accepted).map((f: any) => f.followed)); setFollowers(fans.count ?? 0);
    let q = supabase.from('posts').select('id,author,body,media,edits,created_at,profiles!posts_author_fkey(username,avatar_url),likes(user_id,emoji),comments(count),post_views(count),latest:comments(body,profiles!comments_user_id_fkey(username))')
      .order('created_at', { referencedTable: 'latest', ascending: false }).limit(2, { referencedTable: 'latest' })
      .order('created_at', { ascending: false }).limit(PAGE);
    if (before) q = q.lt('created_at', before);
    if (tag) q = q.ilike('body', `%#${tag}%`);
    const { data, error } = await q;
    if (error) notify(error.message);
    else { done.current = data.length < PAGE; setPosts(old => (before ? [...old, ...data] : data)); }
    const n = await supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('read', false);
    setUnread(n.count ?? 0); loading.current = false; setBusy(false);
  }, [tag]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const pick = async () => { const url = await uploadPhoto(true); if (url) setPhoto(url); };
  const follow = async (id: string) => {
    const has = following.includes(id), q = supabase.from('follows');
    const { error } = await (has ? q.delete().match({ follower: me, followed: id }) : q.insert({ follower: me, followed: id }));
    if (error) notify(error.message); else load();
  };
  const publish = async () => {
    if (posting || (!body.trim() && !photo)) return;
    setPosting(true);
    try {
      const media = photo ? [photo] : [];
      const { error } = await supabase.from('posts').insert({ body: body.trim(), media });
      if (error) throw error;
      if (toStory && photo && !/\.(mp4|webm|mov)$/i.test(photo)) { const s = await supabase.from('stories').insert({ media: photo }); if (s.error) notify(s.error.message); setStoryKey(k => k + 1); }
      setToStory(false); setBody(''); setPhoto(''); await load();
    } catch (e: any) { notify(e.message); } finally { setPosting(false); }
  };
  return (
    <FlatList showsVerticalScrollIndicator={false} viewabilityConfig={seen.config} onViewableItemsChanged={seen.on} data={shown} keyExtractor={p => p.id} refreshing={busy} onRefresh={() => load()}
      style={{ backgroundColor: C.bg }} contentContainerStyle={{ width: '100%', maxWidth: 640, alignSelf: 'center' }}
      onEndReachedThreshold={0.5} onEndReached={() => posts.length && load(posts[posts.length - 1].created_at)}
      ListHeaderComponent={<View>
        <Stories key={storyKey} />
        <Banners />
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.card, marginHorizontal: 12, borderRadius: 20, paddingVertical: 12 }}>
          {([['map', 'Plan trip', '/trip/new', '#ff6a13'], ['radio', 'Live', '/live', '#e5202e'], ['people', 'Community', '/community', '#3b82f6'], ['school', 'Academy', '/academy', '#10b981'], ['storefront', 'Shops', '/places', '#8b5cf6']] as const).map(([icon, label, path, color]) =>
            <Pressable key={path} onPress={() => router.push(path)} style={({ pressed }) => ({ alignItems: 'center', gap: 4, transform: [{ scale: pressed ? 0.9 : 1 }] })}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={22} color={color} /></View><Text style={{ fontSize: 11, fontWeight: '700' }}>{label}</Text></Pressable>)}
        </View>
        {!!tag && <Text onPress={() => { done.current = false; router.setParams({ tag: undefined }); }} style={{ padding: 12, fontWeight: '900', fontSize: 18 }}>#{tag}  ✕</Text>}
        <Pressable onPress={() => router.push('/create')} style={[card, { flexDirection: 'row', alignItems: 'center' }]}>
          <Text style={{ flex: 1, color: C.muted, fontSize: 16 }}>Share your ride: photo, video, #tags…</Text><Text style={{ fontSize: 24 }}>🎥</Text></Pressable>
        {!!trending.length && <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingBottom: 6 }}>
          <Text style={{ fontWeight: '900', alignSelf: 'center' }}>🔥 Trending</Text>
          {trending.map(([t, n]) => <Pressable key={t} onPress={() => { done.current = false; router.setParams({ tag: t.slice(1) }); }} style={{ backgroundColor: C.chip, borderRadius: 16, padding: 8 }}><Text>{t} · {n}</Text></Pressable>)}</ScrollView>}
        <View style={{ flexDirection: 'row', marginHorizontal: 12 }}>{(['Latest', 'For you', 'Following'] as const).map(m =>
          <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, padding: 10, borderBottomWidth: 3, borderColor: m === mode ? '#e85d04' : 'transparent' }}><Text style={{ textAlign: 'center', fontWeight: '900' }}>{m}</Text></Pressable>)}</View>
      </View>}
      ListEmptyComponent={<Text style={{ padding: 24 }}>No rides shared yet. Be the first.</Text>}
      renderItem={({ item }) => <Post p={item} pending={pending.includes(item.author)} active={item.id === active} me={me} following={following.includes(item.author)} onFollow={() => follow(item.author)} onGone={() => setPosts(o => o.filter(x => x.id !== item.id))} />} />
  );
}
