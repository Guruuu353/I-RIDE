import { useCallback, useEffect, useState } from 'react';
import { FlatList, View, Text, TextInput } from 'react-native';
import Button from '../../components/Button';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';

export default function Comments() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [rows, setRows] = useState<any[]>([]), [body, setBody] = useState(''), [me, setMe] = useState('');
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('comments')
      .select('id,body,user_id,profiles!comments_user_id_fkey(username)').eq('post_id', id).order('created_at');
    if (error) notify(error.message); else setRows(data);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const send = async () => {
    if (!body.trim()) return;
    const { error } = await supabase.from('comments').insert({ post_id: id, body: body.trim() });
    if (error) return notify(error.message);
    setBody(''); load();
  };
  const remove = async (c: string) => {
    const { error } = await supabase.from('comments').delete().eq('id', c);
    if (error) notify(error.message); else load();
  };
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Comments' }} />
      <FlatList data={rows} keyExtractor={r => r.id} ListEmptyComponent={<Text style={{ padding: 16 }}>No comments yet.</Text>}
        renderItem={({ item }) => <View style={{ padding: 12 }}>
          <Text style={{ fontWeight: '700' }}>{item.profiles?.username ?? 'Rider'}</Text><Text>{item.body}</Text>
          {item.user_id === me && <Text style={{ color: '#c00' }} onPress={() => remove(item.id)}>Delete</Text>}
        </View>} />
      <View style={{ flexDirection: 'row', padding: 12, gap: 8 }}>
        <TextInput style={{ flex: 1 }} placeholder="Add a comment" maxLength={1000} value={body} onChangeText={setBody} />
        <Button title="Send" color="#e85d04" onPress={send} />
      </View>
    </View>
  );
}
