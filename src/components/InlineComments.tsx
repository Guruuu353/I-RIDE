import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { C } from '../lib/theme';
import { box } from '../lib/ui';
import { Text, TextInput } from './Themed';
import Button from './Button';

export default function InlineComments({ post }: { post: string }) {
  const [rows, setRows] = useState<any[]>([]), [body, setBody] = useState('');
  const load = useCallback(async () => { const { data } = await supabase.from('comments').select('id,body,profiles!comments_user_id_fkey(username)').eq('post_id', post).order('created_at', { ascending: false }).limit(50); setRows(data ?? []); }, [post]);
  useEffect(() => { load(); }, [load]);
  const send = async () => { if (!body.trim()) return; const { error } = await supabase.from('comments').insert({ post_id: post, body: body.trim() }); if (error) return notify(error.message); setBody(''); load(); };
  return <View style={{ padding: 12, gap: 8 }}>
    {rows.map(c => <Text key={c.id}><Text style={{ fontWeight: '900' }}>{c.profiles?.username ?? 'Rider'} </Text>{c.body}</Text>)}
    <Text style={{ color: C.muted }} onPress={() => router.push(`/post/${post}`)}>View all, like and reply ›</Text>
    <View style={{ flexDirection: 'row', gap: 8 }}><TextInput style={[box, { flex: 1 }]} placeholder="Add a comment" value={body} onChangeText={setBody} onSubmitEditing={send} /><Button title="Send" onPress={send} /></View>
  </View>;
}
