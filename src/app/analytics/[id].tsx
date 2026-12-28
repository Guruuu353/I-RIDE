import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, ask } from '../../lib/notify';
import { card } from '../../lib/ui';
import { C } from '../../lib/theme';
import { Text } from '../../components/Themed';
import Button from '../../components/Button';

export default function Analytics() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [s, setS] = useState<any>(null), grow = useRef(new Animated.Value(0)).current;
  useEffect(() => { supabase.rpc('post_stats', { p: id }).then(r => { if (r.error) return notify(r.error.message); setS(r.data);
    Animated.timing(grow, { toValue: 1, duration: 700, useNativeDriver: false }).start(); }); }, [id]);
  const max = Math.max(1, ...(s?.days ?? []));
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <Stack.Screen options={{ headerShown: true, title: 'Post analytics' }} />
      {s && <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 12 }}>{[['👁 Views', s.views], ['🧍 Riders reached', s.viewers], ['❤️ Likes', s.likes], ['💬 Comments', s.comments]].map(([k, v]) =>
          <View key={k} style={{ width: '47%', backgroundColor: C.card, borderRadius: 18, padding: 16 }}><Text style={{ fontSize: 30, fontWeight: '900' }}>{v}</Text><Text style={{ color: C.muted }}>{k}</Text></View>)}</View>
        <View style={card}><Text style={{ fontWeight: '900' }}>Views, last 7 days</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 150 }}>{(s.days ?? []).map((n: number, i: number) => <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 11 }}>{n}</Text><Animated.View style={{ alignSelf: 'stretch', borderRadius: 6, backgroundColor: '#ff6a13', height: grow.interpolate({ inputRange: [0, 1], outputRange: [2, 2 + (n / max) * 100] }) }} />
            <Text style={{ fontSize: 11, color: C.muted }}>{new Date(Date.now() - (6 - i) * 86400000).toLocaleDateString(undefined, { weekday: 'short' })}</Text></View>)}</View></View>
      </>}
      <View style={card}><Button title="Open or edit post" onPress={() => router.push(`/view/${id}`)} />
        <Button title="Delete post" color="#c0392b" onPress={() => ask('Delete this post?', async () => { const { error } = await supabase.from('posts').delete().eq('id', id); if (error) notify(error.message); else router.back(); })} /></View>
    </ScrollView>
  );
}
