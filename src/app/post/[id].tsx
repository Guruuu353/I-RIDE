import { Text, TextInput } from '../../components/Themed';
import { C } from '../../lib/theme';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';
import { box } from '../../lib/ui';
import Button from '../../components/Button';

export default function Comments() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [rows, setRows] = useState<any[]>([]), [body, setBody] = useState(''), [me, setMe] = useState('');
  const [to, setTo] = useState<any>(null);
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('comments').select('id,body,user_id,parent_id,profiles!comments_user_id_fkey(username),comment_likes(user_id)').eq('post_id', id).order('created_at');
    if (error) notify(error.message); else setRows(data);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.message); await load(); return !error; };
  const send = async () => {
    if (!body.trim()) return;
    if (await run(supabase.from('comments').insert({ post_id: id, body: body.trim(), parent_id: to?.id ?? null }))) { setBody(''); setTo(null); }
  };
  // one level of replies, shown under their comment
  const ordered = rows.filter(r => !r.parent_id).flatMap(r => [r, ...rows.filter(c => c.parent_id === r.id)]);
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Comments' }} />
      <FlatList showsVerticalScrollIndicator={false} data={ordered} keyExtractor={r => r.id} ListEmptyComponent={<Text style={{ padding: 16 }}>No comments yet. Start the conversation.</Text>}
        renderItem={({ item }) => { const liked = item.comment_likes.some((l: any) => l.user_id === me); return (
          <View style={{ margin: 6, marginLeft: item.parent_id ? 40 : 10, padding: 12, borderRadius: 14, backgroundColor: C.card, gap: 6 }}>
            <Text style={{ fontWeight: '800' }}>{item.profiles?.username ?? 'Rider'}</Text><Text>{item.body}</Text>
            <View style={{ flexDirection: 'row', gap: 20 }}>
              <Text onPress={() => run(liked ? supabase.from('comment_likes').delete().match({ comment_id: item.id, user_id: me }) : supabase.from('comment_likes').insert({ comment_id: item.id }))}>{liked ? '❤️' : '🤍'} {item.comment_likes.length}</Text>
              <Text onPress={() => setTo(item.parent_id ? rows.find(r => r.id === item.parent_id) : item)}>Reply</Text>
              {item.user_id === me && <Text style={{ color: '#c00' }} onPress={() => run(supabase.from('comments').delete().eq('id', item.id))}>Delete</Text>}
            </View>
          </View>); }} />
      {to && <Text style={{ paddingHorizontal: 14 }} onPress={() => setTo(null)}>Replying to {to.profiles?.username ?? 'Rider'} · cancel</Text>}
      <View style={{ flexDirection: 'row', padding: 10, gap: 8 }}>
        <TextInput style={[box, { flex: 1 }]} placeholder={to ? 'Write a reply' : 'Add a comment'} maxLength={1000} value={body} onChangeText={setBody} />
        <Button title="Send" onPress={send} />
      </View>
    </View>
  );
}
