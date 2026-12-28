import { notify } from '../../lib/notify';
import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, View, Text, TextInput, Pressable } from 'react-native';
import { supabase } from '../../lib/supabase';

export default function Feed() {
  const [posts, setPosts] = useState<any[]>([]), [body, setBody] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    const { data, error } = await supabase.from('posts')
      .select('id,author,body,profiles!posts_author_fkey(username),likes(user_id),comments(count)')
      .order('created_at', { ascending: false }).limit(30);
    if (error) notify(error.message); else setPosts(data);
    setBusy(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  const publish = async () => {
    if (!body.trim()) return;
    const { error } = await supabase.from('posts').insert({ body: body.trim() });
    if (error) return notify(error.message);
    setBody(''); load();
  };
  const like = async (p: any) => {
    const me = (await supabase.auth.getUser()).data.user!.id;
    const liked = p.likes.some((l: any) => l.user_id === me);
    const q = supabase.from('likes');
    await (liked ? q.delete().match({ post_id: p.id, user_id: me }) : q.insert({ post_id: p.id }));
    load();
  };
  return (
    <FlatList data={posts} keyExtractor={p => p.id} refreshing={busy} onRefresh={load}
      ListHeaderComponent={<View style={{ flexDirection: 'row', padding: 12, gap: 8 }}>
        <TextInput style={{ flex: 1 }} placeholder="Share your ride…" value={body} onChangeText={setBody} />
        <Pressable onPress={publish}><Text style={{ color: '#e85d04', fontWeight: '700' }}>Post</Text></Pressable></View>}
      ListEmptyComponent={<Text style={{ padding: 24 }}>No rides shared yet. Be the first.</Text>}
      renderItem={({ item }) => <View style={{ padding: 16, borderTopWidth: 1, borderColor: '#ddd', gap: 6 }}>
        <Link href={`/rider/${item.author}`} style={{ fontWeight: '700' }}>{item.profiles?.username ?? 'Rider'}</Link>
        <Text>{item.body}</Text>
        <View style={{ flexDirection: 'row', gap: 24 }}><Pressable onPress={() => like(item)}><Text>❤️ {item.likes.length}</Text></Pressable><Link href={`/post/${item.id}`}>💬 {item.comments[0]?.count ?? 0}</Link></View>
      </View>} />
  );
}
