import { Text, TextInput } from '../components/Themed';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Button from '../components/Button';
import { Stack, router } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { box } from '../lib/ui';
import TripMap from '../components/TripMap';

export default function NewPlace() {
  const [name, setName] = useState(''), [phone, setPhone] = useState(''), [kind, setKind] = useState('repair');
  const [spot, setSpot] = useState<[number, number]>(), [center, setCenter] = useState<[number, number]>();
  useEffect(() => { (async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return;
    const { coords } = await Location.getCurrentPositionAsync({});
    setCenter([coords.latitude, coords.longitude]);
  })().catch(() => {}); }, []);
  const data = useMemo(() => ({ dest: spot, center, riders: [] }), [spot, center]);
  const pick = useCallback((a: number, b: number) => setSpot([a, b]), []);
  const save = async () => {
    if (!name.trim() || !phone.trim() || !spot) return notify('Add the name, phone and map location.');
    const { error } = await supabase.from('places').insert({ name: name.trim(), phone: phone.trim(), kind, lat: spot[0], lng: spot[1], verified: !!(await supabase.rpc('is_admin')).data });
    if (error) return notify(error.message);
    notify('Business added.'); router.back();
  };
  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Add my business' }} />
      <TextInput style={box} placeholder="Business name" value={name} onChangeText={setName} />
      <TextInput style={box} placeholder="Public phone number" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <View style={{ flexDirection: 'row', gap: 6 }}>{['shop', 'repair', 'garage', 'fuel'].map(k =>
        <Button key={k} title={k} color={k === kind ? '#e85d04' : '#777'} onPress={() => setKind(k)} />)}</View>
      <Text>Tap the map at your business.</Text>
      <TripMap data={data} onPick={pick} />
      <Button title="Submit" color="#e85d04" onPress={save} />
    </View>
  );
}
