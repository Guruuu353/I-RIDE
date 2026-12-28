import { Text } from '../components/Themed';
import { useCallback, useState } from 'react';
import { FlatList, View, ScrollView } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import Button from '../components/Button';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { card } from '../lib/ui';

export default function Messages() {
  const [rows, setRows] = useState<any[]>([]), [people, setPeople] = useState<any[]>([]);
  useFocusEffect(useCallback(() => { (async () => {
    const me = await myId();
    const fans = await supabase.from('follows').select('follower,profiles!follows_follower_fkey(username)').eq('followed', me).eq('accepted', true).limit(50);
    setPeople(fans.data ?? []);
    const { data, error } = await supabase.from('messages').select('*,from:profiles!messages_sender_fkey(username),to:profiles!messages_recipient_fkey(username)')
      .order('created_at', { ascending: false }).limit(200);
    if (error) return notify(error.message);
    const chats = new Map();
    data.forEach((m: any) => { const other = m.sender === me ? m.recipient : m.sender;
      if (!chats.has(other)) chats.set(other, { other, unread: data.filter((x: any) => x.sender === other && !x.read_at).length, body: m.body, name: (m.sender === me ? m.to : m.from)?.username ?? 'Rider' }); });
    setRows([...chats.values()]);
  })(); }, []));
  return <FlatList showsVerticalScrollIndicator={false} data={rows} keyExtractor={r => r.other} ListHeaderComponent={<View style={{ padding: 12, gap: 8 }}><Stack.Screen options={{ headerShown: true, title: 'Messages' }} />
      <Text style={{ fontWeight: '900' }}>Start a chat with your followers</Text>
      {!people.length && <Text>No followers yet. When someone follows you, they appear here.</Text>}
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{people.map(p =>
        <Button key={p.follower} title={`💬 ${p.profiles?.username ?? 'Rider'}`} color="#555" onPress={() => router.push(`/chat/${p.follower}`)} />)}</ScrollView></View>}
    ListEmptyComponent={<Text style={{ padding: 16 }}>No messages yet. Open a rider who follows you and tap Message.</Text>}
    renderItem={({ item }) => <Text style={card} numberOfLines={2} onPress={() => router.push(`/chat/${item.other}`)}>
      <Text style={{ fontWeight: '800' }}>{item.name}{item.unread ? `  🔴 ${item.unread}` : ''}{'\n'}</Text>{item.body}</Text>} />;
}
