import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text } from '../components/Themed';
import Form from '../components/Form';

const faq = [['How do I share my location safely?', 'Open a trip and tap Share my position, or go live to followers. Sharing stops when you leave that screen.'],
  ['My M-Pesa payment does not show', 'Open Plans and tap Check my payment. If it still fails, send a ticket with the date, time and amount. Never send your PIN.'],
  ['How do I make my account private?', 'Menu, then Settings. You approve each follower after that.'],
  ['How do I register my business?', 'Create a new account and choose "I run a business". An admin checks it before riders see it.'],
  ['Does SOS call for help by itself?', 'No. It prepares a text to your contacts and you press Send. Call emergency services when you can.']];
export default function Support() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const [rows, setRows] = useState<any[]>([]), [open, setOpen] = useState('');
  const load = useCallback(async () => { const { data, error } = await supabase.from('tickets').select('*').eq('user_id', await myId()).order('created_at', { ascending: false }); if (error) notify(error.message); else setRows(data); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Help and support' }} />
      <Text style={{ fontWeight: '900', fontSize: 18, padding: 14 }}>Quick answers</Text>
      {faq.map(([q, a]) => <Pressable key={q} style={card} onPress={() => setOpen(open === q ? '' : q)}><Text style={{ fontWeight: '800' }}>{q} {open === q ? '▴' : '▾'}</Text>{open === q && <Text>{a}</Text>}</Pressable>)}
      <View style={card}><Text style={{ fontWeight: '900', fontSize: 18 }}>Still need help?</Text>
        <Form key={topic} submit="Send to support" initial={topic ? { topic } : undefined} fields={[{ key: 'topic', label: 'What is it about?', options: ['Account', 'Payment', 'Safety', 'Report a rider', 'Bug', 'Idea'] }, { key: 'subject', label: 'Short title' }, { key: 'body', label: 'What happened?', multiline: true }]}
          onSubmit={async v => { const { error } = await supabase.from('tickets').insert({ subject: `[${v.topic}] ${v.subject}`, body: v.body }); if (error) return error.message; load(); }} /></View>
      {rows.map(t => <View key={t.id} style={card}><Text style={{ color: t.status === 'open' ? '#ff9f1c' : '#1b9f4b', fontWeight: '900' }}>{t.status === 'open' ? '● Waiting' : '✓ Answered'}</Text>
        <Text style={{ fontWeight: '800' }}>{t.subject}</Text><Text>{t.body}</Text><Text style={{ color: C.muted }}>{new Date(t.created_at).toLocaleString()}</Text>{!!t.reply && <Text style={{ fontWeight: '700' }}>Support: {t.reply}</Text>}</View>)}
    </ScrollView>
  );
}
