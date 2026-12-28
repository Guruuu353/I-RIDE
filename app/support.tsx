import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Text, TextInput } from 'react-native';
import Button from '../components/Button';
import { Stack } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { box, card } from '../lib/ui';

export default function Support() {
  const [rows, setRows] = useState<any[]>([]), [subject, setSubject] = useState(''), [body, setBody] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('tickets').select('*').eq('user_id', await myId()).order('created_at', { ascending: false });
    if (error) notify(error.message); else setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  const send = async () => {
    if (!subject.trim() || !body.trim()) return notify('Add a subject and describe the problem.');
    const { error } = await supabase.from('tickets').insert({ subject: subject.trim(), body: body.trim() });
    if (error) return notify(error.message);
    setSubject(''); setBody(''); load();
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Help and support' }} />
      <TextInput style={box} placeholder="Subject" value={subject} onChangeText={setSubject} />
      <TextInput style={box} placeholder="What happened?" multiline value={body} onChangeText={setBody} />
      <Button title="Send ticket" color="#e85d04" onPress={send} />
      {rows.map(t => <View key={t.id} style={card}>
        <Text style={{ fontWeight: '700' }}>{t.subject} · {t.status}</Text><Text>{t.body}</Text>
        {t.reply && <Text>Support: {t.reply}</Text>}
      </View>)}
    </ScrollView>
  );
}
