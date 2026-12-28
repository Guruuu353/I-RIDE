import { Text, TextInput } from '../../components/Themed';
import { C } from '../../lib/theme';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, View, ScrollView, Image, Pressable } from 'react-native';
import Banners from '../../components/Banners';
import { router, useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { metres } from '../../lib/route';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';
import { uploadPhoto } from '../../lib/upload';
import { box, card, call, navigate } from '../../lib/ui';
import Form from '../../components/Form';
import Button from '../../components/Button';

const cats = ['Motorcycle', 'Helmet', 'Riding gear', 'Spare parts', 'Accessories', 'Tyres and oil'];
export default function Market() {
  const [rows, setRows] = useState<any[]>([]), [me, setMe] = useState(''), [q, setQ] = useState(''), [cat, setCat] = useState('All');
  const [cond, setCond] = useState('Any'), [only, setOnly] = useState(false), [max, setMax] = useState(''), [sell, setSell] = useState(''), [photos, setPhotos] = useState<string[]>([]);
  const [here, setHere] = useState<number[]>(), [nearest, setNearest] = useState(false);
  useEffect(() => { Location.requestForegroundPermissionsAsync().then(async p => { if (!p.granted) return; const { coords } = await Location.getCurrentPositionAsync({}); setHere([coords.latitude, coords.longitude]); }).catch(() => {}); }, []);
  const away = (l: any) => (here && l.lat != null ? metres(here, [l.lat, l.lng]) / 1000 : null);
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('listings').select('*').eq('sold', false).order('created_at', { ascending: false }).limit(100);
    if (error) notify(error.message); else setRows(data);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const filtered = rows.filter(l => (cat === 'All' || l.category === cat) && (cond === 'Any' || l.condition === cond) && (!only || l.delivery) && (!Number(max) || Number(l.price) <= Number(max)) && `${l.title} ${l.make} ${l.model}`.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = nearest ? [...filtered].sort((a, b) => (away(a) ?? 1e9) - (away(b) ?? 1e9)) : filtered;
  const chip = (c: string, on: boolean, press: () => void) => <Pressable key={c} onPress={press} style={{ padding: 10, borderRadius: 18, backgroundColor: on ? '#e85d04' : C.chip }}><Text style={{ fontWeight: '700', color: on ? '#fff' : C.text }}>{c}</Text></Pressable>;
  const bike = sell === 'Motorcycle';
  return (
    <View style={{ flex: 1 }}>
      <FlatList showsVerticalScrollIndicator={false} data={shown} keyExtractor={l => l.id} contentContainerStyle={{ paddingBottom: 90 }}
        ListHeaderComponent={<View style={{ padding: 12, gap: 8 }}>
          <TextInput style={box} placeholder="Search make, model or item" value={q} onChangeText={setQ} />
          <ScrollView showsVerticalScrollIndicator={false} horizontal contentContainerStyle={{ gap: 6 }}>{['All', ...cats].map(c => chip(c, c === cat, () => setCat(c)))}</ScrollView>
          <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{['Any', 'New', 'Used', 'For parts'].map(c => chip(c, c === cond, () => setCond(c)))}{chip('🚚 Delivers', only, () => setOnly(!only))}{chip('📍 Nearest', nearest, () => setNearest(!nearest))}</ScrollView>
          <TextInput style={box} placeholder="Highest price in KES" keyboardType="numeric" value={max} onChangeText={setMax} />
          <Button title="📦 My orders" color="#555" onPress={() => router.push('/orders')} />
          <Banners />
          {!!sell && <View style={[card, { marginHorizontal: 0 }]}>
            <Text style={{ fontWeight: '900' }}>What are you selling?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{cats.map(c => chip(c, c === sell, () => setSell(c)))}</View>
            <View style={{ flexDirection: 'row', gap: 6 }}>{photos.map(u => <Image key={u} source={{ uri: u }} style={{ width: 70, height: 70, borderRadius: 8 }} />)}</View>
            {photos.length < 4 && <Button title={`Add photo (${photos.length}/4)`} color="#161616" onPress={async () => { const u = await uploadPhoto(); if (u) setPhotos(p => [...p, u]); }} />}
            {sell !== '?' && <Form key={sell} submit="Publish" fields={[{ key: 'make', label: bike ? 'Make' : 'Brand', optional: !bike }, { key: 'model', label: bike ? 'Model, year and engine cc' : 'Model or size', optional: !bike },
              { key: 'title', label: 'Title' }, { key: 'condition', label: 'Condition', options: ['New', 'Used', 'For parts'] }, { key: 'price', label: 'Price (KES)', number: true },
              { key: 'phone', label: 'Phone buyers can call', phone: true }, { key: 'town', label: 'Where is it?' }, { key: 'delivery', label: 'Can you deliver?', options: ['Yes', 'No'] }, { key: 'description', label: 'Description', multiline: true }]}
              onSubmit={async v => { if (!photos.length) return 'Add at least one photo.';
                const { error } = await supabase.from('listings').insert({ ...v, delivery: v.delivery === 'Yes', lat: here?.[0] ?? null, lng: here?.[1] ?? null, price: Number(v.price), category: sell, photos });
                if (error) return error.message; setSell(''); setPhotos([]); load(); }} />}
            <Button title="Cancel" color="#888" onPress={() => setSell('')} />
          </View>}
        </View>}
        ListEmptyComponent={<Text style={{ padding: 16 }}>Nothing listed here yet.</Text>}
        renderItem={({ item }) => <View style={card}>
          {!!item.photos?.[0] && <Image source={{ uri: item.photos[0] }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12 }} />}
          <Text style={{ fontWeight: '900', fontSize: 18 }}>{item.currency} {Number(item.price).toLocaleString()}</Text>
          <Text style={{ fontWeight: '700' }}>{item.title}</Text><Text>{[item.category, item.make, item.model, item.condition].filter(Boolean).join(' · ')}</Text><Text>{item.description}</Text>
          {item.seller === me ? <Button title="Mark sold" color="#888" onPress={async () => { const { error } = await supabase.from('listings').update({ sold: true }).eq('id', item.id); if (error) notify(error.message); load(); }} />
            : <>{away(item) != null && <Text style={{ fontWeight: '800', color: '#ff6a13' }} onPress={() => navigate(item.lat, item.lng)}>📍 About {away(item)!.toFixed(1)} km away · show area ›</Text>}<Text>{item.town ?? ''}{item.delivery ? ' · 🚚 delivers' : ' · pickup only'}</Text><Button title="Order" onPress={() => router.push(`/orders?listing=${item.id}`)} /><Button title="Call seller" color="#555" onPress={() => call(item.phone)} /><Text style={{ color: '#c00' }} onPress={async () => { const { error } = await supabase.from('reports').insert({ target_type: 'listing', target_id: item.id, reason: `Listing: ${item.title}` }); notify(error ? error.message : 'Reported.'); }}>Report</Text></>}
        </View>} />
      {!sell && <View style={{ position: 'absolute', right: 16, bottom: 16 }}><Button title="+ Sell" onPress={() => setSell('?')} /></View>}
    </View>
  );
}
