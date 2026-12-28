import { Text } from './Themed';
import { C } from '../lib/theme';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Image } from 'react-native';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { uploadPhoto } from '../lib/upload';
import { card } from '../lib/ui';
import Button from './Button';
import Form, { F } from './Form';
import TripMap from './TripMap';

const details: F[] = [{ key: 'name', label: 'Business name' }, { key: 'phone', label: 'Public phone', phone: true },
  { key: 'hours', label: 'Opening hours' }, { key: 'about', label: 'Services you offer', multiline: true }];
export default function BusinessHome() {
  const [place, setPlace] = useState<any>(), [items, setItems] = useState<any[]>([]);
  const [kind, setKind] = useState('repair'), [spot, setSpot] = useState<[number, number]>(), [center, setCenter] = useState<[number, number]>();
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('places').select('*').eq('owner', await myId()).limit(1).maybeSingle();
    if (error) return notify(error.message);
    setPlace(data);
    if (data) setItems((await supabase.from('products').select('*').eq('place_id', data.id)).data ?? []);
  }, []);
  useEffect(() => { load(); Location.requestForegroundPermissionsAsync().then(async p => { if (!p.granted) return;
    const { coords } = await Location.getCurrentPositionAsync({}); setCenter([coords.latitude, coords.longitude]); }).catch(() => {}); }, [load]);
  const change = async (values: object) => { const { error } = await supabase.from('places').update(values).eq('id', place.id); if (error) return error.message; await load(); };
  return (
    <ScrollView showsVerticalScrollIndicator={false} style={{ backgroundColor: C.bg }} contentContainerStyle={{ padding: 8, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
      <Text style={{ fontSize: 26, fontWeight: '900', padding: 12 }}>I RIDE Business</Text>
      {place === null && <View style={card}>
        <Text style={{ fontWeight: '800' }}>1. What are you?</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>{['shop', 'repair', 'garage', 'fuel'].map(k => <Button key={k} title={k} color={k === kind ? '#e85d04' : '#888'} onPress={() => setKind(k)} />)}</View>
        <Text style={{ fontWeight: '800' }}>2. Tap the map where you are {spot ? '✓' : ''}</Text>
        <View style={{ height: 280 }}><TripMap data={{ riders: [], dest: spot, center }} onPick={(a, b) => setSpot([a, b])} /></View>
        <Text style={{ fontWeight: '800' }}>3. Your details</Text>
        <Form submit="Register business" fields={details} onSubmit={async v => {
          if (!spot) return 'Tap your location on the map first.';
          const { error } = await supabase.from('places').insert({ ...v, kind, lat: spot[0], lng: spot[1] });
          if (error) return error.message; await load(); }} />
      </View>}
      {place && <>
        <View style={[card, { backgroundColor: place.verified ? '#e2f6e8' : '#fff4d6' }]}>
          <Text style={{ fontWeight: '800' }}>{place.verified ? '✓ Live: riders nearby can find you.' : 'Waiting for admin approval.'}</Text></View>
        <View style={card}><Text style={{ fontWeight: '800' }}>Photos ({place.photos.length}/6)</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{place.photos.map((u: string) => <Image key={u} source={{ uri: u }} style={{ width: 100, height: 100, borderRadius: 10 }} />)}</View>
          {place.photos.length < 6 && <Button title="Add photo" color="#161616" onPress={async () => { const url = await uploadPhoto(); if (url) { const e = await change({ photos: [...place.photos, url] }); if (e) notify(e); } }} />}</View>
        <View style={card}><Text style={{ fontWeight: '800' }}>Products and services</Text>
          {items.map(i => <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text>{i.name} · KES {i.price}</Text>
            <Text style={{ color: '#c00' }} onPress={async () => { await supabase.from('products').delete().eq('id', i.id); load(); }}>Remove</Text></View>)}
          <Form submit="Add item" fields={[{ key: 'name', label: 'Item or service' }, { key: 'price', label: 'Price (KES)', number: true }]}
            onSubmit={async v => { const { error } = await supabase.from('products').insert({ place_id: place.id, name: v.name, price: Number(v.price) }); if (error) return error.message; load(); }} /></View>
        <View style={card}><Text style={{ fontWeight: '800' }}>Business details</Text><Text>Changing the name sends you back for approval.</Text>
          <Form submit="Save changes" fields={details} initial={{ name: place.name, phone: place.phone ?? '', hours: place.hours ?? '', about: place.about ?? '' }} onSubmit={change} /></View>
      </>}
      <Button title="Sign out" color="#888" onPress={() => supabase.auth.signOut()} />
    </ScrollView>
  );
}
