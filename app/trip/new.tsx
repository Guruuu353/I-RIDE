import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, TextInput } from 'react-native';
import Button from '../../components/Button';
import { Stack, router } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { notify } from '../../lib/notify';
import TripMap from '../../components/TripMap';

export default function NewTrip() {
  const [title, setTitle] = useState(''), [when, setWhen] = useState('');
  const [dest, setDest] = useState<[number, number]>(), [center, setCenter] = useState<[number, number]>();
  useEffect(() => { (async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return;
    const { coords } = await Location.getCurrentPositionAsync({});
    setCenter([coords.latitude, coords.longitude]);
  })().catch(() => {}); }, []);
  const data = useMemo(() => ({ dest, center, riders: [] }), [dest, center]);
  const pick = useCallback((lat: number, lng: number) => setDest([lat, lng]), []);
  const save = async () => {
    const start = new Date(when.trim().replace(' ', 'T'));
    if (!title.trim() || !dest || isNaN(start.getTime())) return notify('Add a name, a date and time, and tap the destination on the map.');
    const { data: t, error } = await supabase.from('trips')
      .insert({ title: title.trim(), starts_at: start.toISOString(), dest_lat: dest[0], dest_lng: dest[1] }).select('id').single();
    if (error) notify(error.message); else router.replace(`/trip/${t.id}`);
  };
  const box = { borderWidth: 1, borderColor: '#999', borderRadius: 10, padding: 12 };
  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Plan a trip' }} />
      <TextInput style={box} placeholder="Trip name" value={title} onChangeText={setTitle} />
      <TextInput style={box} placeholder="Start: 2027-01-09 07:30" value={when} onChangeText={setWhen} />
      <TripMap data={data} onPick={pick} />
      <Button title={dest ? 'Create trip' : 'Tap the map to set a destination'} color="#e85d04" onPress={save} />
    </View>
  );
}
