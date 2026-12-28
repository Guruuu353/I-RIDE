import { Text } from '../components/Themed';
import { useEffect, useState } from 'react';
import { FlatList } from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { card } from '../lib/ui';

const words: Record<string, string> = { likes: 'liked your post', comments: 'commented on your post', follows: 'followed you', trip_members: 'invited you to a trip', trips: 'planned a public trip', orders: 'sent you an order', tickets: 'replied to your support ticket' };
export default function Alerts() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { (async () => {
    const { data, error } = await supabase.from('notifications').select('*,profiles!notifications_actor_fkey(username)').order('created_at', { ascending: false }).limit(50);
    if (error) return notify(error.message);
    setRows(data); await supabase.from('notifications').update({ read: true }).eq('read', false);
  })(); }, []);
  return (
    <FlatList showsVerticalScrollIndicator={false} data={rows} keyExtractor={r => r.id} ListEmptyComponent={<Text style={{ padding: 16 }}>Nothing yet.</Text>}
      ListHeaderComponent={<Stack.Screen options={{ headerShown: true, title: 'Alerts' }} />}
      renderItem={({ item }) => <Text style={[card, { fontWeight: item.read ? '400' : '800' }]}
        onPress={() => router.push(item.post_id ? `/post/${item.post_id}` : item.kind === 'tickets' ? '/support' : item.kind === 'orders' ? '/orders' : item.kind === 'follows' ? `/rider/${item.actor}` : '/trips')}>
        {item.profiles?.username ?? 'A rider'} {words[item.kind]}{'\n'}<Text style={{ fontSize: 12, opacity: 0.6 }}>{new Date(item.created_at).toLocaleString()}{item.read ? '' : ' · new'}</Text></Text>} />
  );
}
