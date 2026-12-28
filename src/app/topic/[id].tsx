import { Text, TextInput } from '../../components/Themed';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify } from '../../lib/notify';
import { box, card } from '../../lib/ui';
import Media from '../../components/Media';
import Button from '../../components/Button';

export default function Topic() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [topic, setTopic] = useState<any>(null), [rows, setRows] = useState<any[]>([]), [body, setBody] = useState('');
  const load = useCallback(async () => {
    const t = await supabase.from('topics').select('title,body,media').eq('id', id).maybeSingle();
    const r = await supabase.from('replies').select('id,body,profiles!replies_author_fkey(username)').eq('topic_id', id).order('created_at');
    setTopic(t.data); setRows(r.data ?? []);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const send = async () => {
    if (!body.trim()) return;
    const { error } = await supabase.from('replies').insert({ topic_id: id, body: body.trim() });
    if (error) return notify(error.message);
    setBody(''); load();
  };
  const report = async () => {
    const { error } = await supabase.from('reports').insert({ target_type: 'topic', target_id: id, reason: `Topic: ${topic?.title}` });
    notify(error ? error.message : 'Reported to the admin.');
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Discussion' }} />
      {topic && <View style={card}><Text style={{ fontWeight: '800', fontSize: 18 }}>{topic.title}</Text>{!!topic.media && <Media uri={topic.media} />}<Text>{topic.body}</Text>
        <Text style={{ color: '#c00' }} onPress={report}>Report</Text></View>}
      {rows.map(r => <View key={r.id} style={card}><Text style={{ fontWeight: '700' }}>{r.profiles?.username ?? 'Rider'}</Text><Text>{r.body}</Text></View>)}
      <View style={card}><TextInput style={box} placeholder="Your reply" multiline value={body} onChangeText={setBody} /><Button title="Reply" onPress={send} /></View>
    </ScrollView>
  );
}
