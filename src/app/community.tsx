import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { card } from '../lib/ui';
import { Text } from '../components/Themed';
import Button from '../components/Button';
import { Chip, Composer, TopicCard, cats, topicFields } from '../components/Topics';

export default function Community() {
  const [rows, setRows] = useState<any[]>([]), [cat, setCat] = useState('All');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('topics').select(topicFields).is('club_id', null).order('created_at', { ascending: false }).limit(50);
    if (error) notify(error.message); else setRows(data);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const shown = rows.filter(t => cat === 'All' || t.category === cat);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Community' }} />
      <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
        <View style={{ flex: 1 }}><Button title="🏁 Clubs" color="#161616" onPress={() => router.push('/clubs')} /></View>
        <View style={{ flex: 1 }}><Button title="⭐ Bike reviews" color="#161616" onPress={() => router.push('/reviews')} /></View></View>
      <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}>{['All', ...cats].map(c => <Chip key={c} label={c} on={c === cat} press={() => setCat(c)} />)}</ScrollView>
      <Composer onDone={load} />
      {!shown.length && <Text style={card}>Nothing here yet. Be the first to share.</Text>}
      {shown.map(t => <TopicCard key={t.id} t={t} />)}
    </ScrollView>
  );
}
