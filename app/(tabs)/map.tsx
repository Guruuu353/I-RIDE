import { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import Button from '../../components/Button';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import * as Location from 'expo-location';
import MapFrame from '../../components/MapFrame';
import { mapHtml } from '../../lib/mapHtml';

export default function RideMap() {
  const [html, setHtml] = useState(''), [note, setNote] = useState('Finding you…');
  useEffect(() => { (async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return setNote('Allow location to see the map and nearby fuel.');
    const { coords } = await Location.getCurrentPositionAsync({});
    const { data } = await supabase.rpc('nearby_places', { p_lat: coords.latitude, p_lng: coords.longitude, p_km: 25 });
    setHtml(mapHtml(coords.latitude, coords.longitude, data ?? []));
  })().catch(() => setNote('Could not get your location. Check GPS and reopen.')); }, []);
  return <View style={{ flex: 1 }}><Button title="Find shops and garages" color="#e85d04" onPress={() => router.push('/places')} />{html ? <MapFrame html={html} /> : <Text style={{ padding: 24 }}>{note}</Text>}</View>;
}
