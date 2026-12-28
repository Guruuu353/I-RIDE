import { Text, TextInput } from '../components/Themed';
import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import Button from '../components/Button';
import { Stack, router } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { box, card, call, navigate } from '../lib/ui';

export default function Places() {
  const [rows, setRows] = useState<any[]>([]), [q, setQ] = useState(''), [note, setNote] = useState('Searching…');
  const [admin, setAdmin] = useState(false);
  useEffect(() => { supabase.rpc('is_admin').then(r => setAdmin(!!r.data)); }, []);
  useEffect(() => { (async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return setNote('Allow location to find businesses near you.');
    const { coords } = await Location.getCurrentPositionAsync({});
    const { data, error } = await supabase.rpc('nearby_places', { p_lat: coords.latitude, p_lng: coords.longitude, p_km: 25 });
    if (error) return notify(error.message);
    setRows(data); setNote('Nothing found within 25 km.');
  })().catch(() => setNote('Could not get your location.')); }, []);
  const shown = rows.filter(p => `${p.name} ${p.kind}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <FlatList showsVerticalScrollIndicator={false} data={shown} keyExtractor={p => p.id}
      ListHeaderComponent={<View style={{ padding: 12, gap: 8 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Shops and garages' }} />
        <TextInput style={box} placeholder="Search name, shop, repair, garage" value={q} onChangeText={setQ} />
        {admin && <Button title="Add a business (admin)" color="#444" onPress={() => router.push('/place-new')} />}
      </View>}
      ListEmptyComponent={<Text style={{ padding: 16 }}>{note}</Text>}
      renderItem={({ item }) => <View style={card}>
        <Text style={{ fontWeight: '700' }}>{item.name} · {item.kind}</Text>
        {!!item.phone && <Button title={`Call ${item.phone}`} color="#444" onPress={() => call(item.phone)} />}
        <Button title="Photos and products" color="#161616" onPress={() => router.push(`/place/${item.id}`)} />
        <Button title="Navigate" color="#e85d04" onPress={() => navigate(item.lat, item.lng)} />
      </View>} />
  );
}
