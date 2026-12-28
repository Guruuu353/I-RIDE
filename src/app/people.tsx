import { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { myId, notify, ask } from '../lib/notify';
import { card } from '../lib/ui';
import { Text } from '../components/Themed';

export default function People() {
  const { type } = useLocalSearchParams<{ type: string }>();
  const fans = type !== 'following';
  const [rows, setRows] = useState<any[]>([]), [me, setMe] = useState('');
  const load = useCallback(async () => { const id = await myId(); setMe(id);
    const { data, error } = await supabase.from('follows').select(`follower,followed,profiles!follows_${fans ? 'follower' : 'followed'}_fkey(username,town,avatar_url)`).eq(fans ? 'followed' : 'follower', id).eq('accepted', true);
    if (error) notify(error.message); else setRows(data); }, [fans]);
  useEffect(() => { load(); }, [load]);
  return <FlatList showsVerticalScrollIndicator={false} data={rows} keyExtractor={r => r.follower + r.followed}
    ListHeaderComponent={<Stack.Screen options={{ headerShown: true, title: fans ? 'Followers' : 'Following' }} />}
    ListEmptyComponent={<Text style={card}>Nobody here yet.</Text>}
    renderItem={({ item }) => { const other = fans ? item.follower : item.followed;
      return <Pressable onPress={() => router.push(`/rider/${other}`)} style={[card, { flexDirection: 'row', alignItems: 'center' }]}>
        {item.profiles?.avatar_url ? <Image source={{ uri: item.profiles.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} /> : <Text style={{ fontSize: 30 }}>🏍️</Text>}
        <Text style={{ flex: 1, fontWeight: '800' }}>{item.profiles?.username ?? 'Rider'}</Text>
        <Text style={{ color: '#e5484d' }} onPress={() => ask(fans ? 'Remove this follower?' : 'Unfollow this rider?', async () => { await supabase.from('follows').delete().match(fans ? { follower: other, followed: me } : { follower: me, followed: other }); load(); })}>{fans ? 'Remove' : 'Unfollow'}</Text></Pressable>; }} />;
}
