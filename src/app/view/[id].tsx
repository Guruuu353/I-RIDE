import { useCallback, useEffect, useState } from 'react';
import { FlatList } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { myId, notify } from '../../lib/notify';
import PostCard from '../../components/PostCard';

const fields = 'id,author,body,media,edits,created_at,profiles!posts_author_fkey(username,avatar_url),likes(user_id,emoji),comments(count),post_views(count)';
// The opened post first, then posts sharing its hashtags, then everything else.
export default function Viewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [rows, setRows] = useState<any[]>([]), [me, setMe] = useState(''), [following, setFollowing] = useState<string[]>([]), [active, setActive] = useState(id);
  const follows = useCallback(async (u: string) => setFollowing(((await supabase.from('follows').select('followed').eq('follower', u)).data ?? []).map((f: any) => f.followed)), []);
  useEffect(() => { (async () => {
    const u = await myId(); setMe(u); follows(u);
    const first = await supabase.from('posts').select(fields).eq('id', id).maybeSingle();
    if (!first.data) return notify('This post is not available.');
    const tags = (first.data.body?.match(/#\w+/g) ?? []).slice(0, 4);
    const like = tags.length ? (await supabase.from('posts').select(fields).neq('id', id).or(tags.map((t: string) => `body.ilike.%${t}%`).join(',')).order('created_at', { ascending: false }).limit(10)).data ?? [] : [];
    const rest = (await supabase.from('posts').select(fields).neq('id', id).order('created_at', { ascending: false }).limit(30)).data ?? [];
    setRows([first.data, ...like, ...rest.filter((r: any) => !like.some((l: any) => l.id === r.id))]);
  })(); }, [id]);
  const [seen] = useState(() => ({ config: { itemVisiblePercentThreshold: 60 }, on: ({ viewableItems }: any) => setActive(viewableItems[0]?.item.id) }));
  const follow = async (a: string) => { const q = supabase.from('follows'); const { error } = await (following.includes(a) ? q.delete().match({ follower: me, followed: a }) : q.insert({ follower: me, followed: a })); if (error) notify(error.message); else follows(me); };
  return <FlatList data={rows} keyExtractor={p => p.id} showsVerticalScrollIndicator={false} viewabilityConfig={seen.config} onViewableItemsChanged={seen.on}
    ListHeaderComponent={<Stack.Screen options={{ headerShown: true, title: 'Related posts' }} />}
    renderItem={({ item }) => <PostCard p={item} me={me} active={item.id === active} following={following.includes(item.author)} onFollow={() => follow(item.author)} onGone={() => setRows(r => r.filter(x => x.id !== item.id))} />} />;
}
