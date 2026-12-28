import { Text, TextInput } from '../../components/Themed';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Image } from 'react-native';
import { uploadPhoto } from '../../lib/upload';
import { C } from '../../lib/theme';
import { supabase } from '../../lib/supabase';
import { notify } from '../../lib/notify';
import { box } from '../../lib/ui';
import Button from '../../components/Button';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [rows, setRows] = useState<any[]>([]), [body, setBody] = useState('');
  const load = useCallback(async () => {
    const { data } = await supabase.from('messages').select('*').or(`sender.eq.${id},recipient.eq.${id}`).order('created_at', { ascending: false }).limit(100);
    setRows(data ?? []);
    if (data?.some(m => m.sender === id && !m.read_at)) await supabase.from('messages').update({ read_at: new Date().toISOString() }).eq('sender', id).is('read_at', null);
  }, [id]);
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, [load]);
  const send = async (photo?: string) => {
    const text = photo ?? body.trim();
    if (!text) return;
    const { error } = await supabase.from('messages').insert({ recipient: id, body: text });
    if (error) return notify(error.code === '42501' ? 'Your hello was sent. Wait for a reply before sending more.' : error.message);
    setBody(''); load();
  };
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Chat' }} />
      <FlatList showsVerticalScrollIndicator={false} inverted data={rows} keyExtractor={m => m.id} renderItem={({ item }) => <Text style={{ margin: 6, padding: 12, borderRadius: 16, maxWidth: '80%',
        alignSelf: item.sender === id ? 'flex-start' : 'flex-end', backgroundColor: item.sender === id ? C.card : '#d9560a', color: item.sender === id ? C.text : '#fff', fontSize: 16 }}>{/^https:\/\/\S+\.(jpe?g|png|webp|gif)$/i.test(item.body) ? <Image source={{ uri: item.body }} style={{ width: 220, height: 220 }} resizeMode="cover" /> : item.body}</Text>} />
      <View style={{ flexDirection: 'row', padding: 10, gap: 8 }}>
        <TextInput style={[box, { flex: 1 }]} placeholder="Message" value={body} onChangeText={setBody} onSubmitEditing={() => send()} />
        <Button title="📷" color="#555" onPress={async () => { const u = await uploadPhoto(); if (u) send(u); }} />
        <Button title="Send" onPress={() => send()} />
      </View>
    </View>
  );
}
