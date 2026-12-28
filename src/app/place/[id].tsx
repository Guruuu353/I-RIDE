import { Text } from '../../components/Themed';
import { useEffect, useState } from 'react';
import { ScrollView, View, Image } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { card, call, navigate } from '../../lib/ui';
import Button from '../../components/Button';

export default function Place() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  useEffect(() => { supabase.from('places').select('*,products(*)').eq('id', id).maybeSingle().then(r => setP(r.data)); }, [id]);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: p?.name ?? 'Business' }} />
      {p && <>
        <ScrollView showsVerticalScrollIndicator={false} horizontal contentContainerStyle={{ gap: 8 }}>{p.photos.map((u: string) => <Image key={u} source={{ uri: u }} style={{ width: 260, height: 180, borderRadius: 14 }} />)}</ScrollView>
        <View style={card}><Text style={{ fontSize: 20, fontWeight: '900' }}>{p.name}</Text><Text>{p.kind} · {p.hours}</Text><Text>{p.about}</Text>
          <Button title={`Call ${p.phone}`} color="#161616" onPress={() => call(p.phone)} /><Button title="Navigate" onPress={() => navigate(p.lat, p.lng)} /></View>
        {p.products.map((i: any) => <Text key={i.id} style={card}>{i.name} · KES {i.price}</Text>)}
      </>}
    </ScrollView>
  );
}
