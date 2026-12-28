import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { card, call, navigate } from '../lib/ui';
import { Text } from '../components/Themed';
import Button from '../components/Button';
import TripMap from '../components/TripMap';
import Form from '../components/Form';

export default function Orders() {
  const { listing } = useLocalSearchParams<{ listing?: string }>();
  const [rows, setRows] = useState<any[]>([]), [me, setMe] = useState(''), [item, setItem] = useState<any>(null), [spot, setSpot] = useState<[number, number]>();
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('orders').select('*,listings(title,price,seller,phone)').order('created_at', { ascending: false });
    if (error) notify(error.message); else setRows(data);
  }, []);
  useEffect(() => { load(); if (listing) supabase.from('listings').select('*').eq('id', listing).maybeSingle().then(r => setItem(r.data)); }, [load, listing]);
  const set = async (id: string, status: string) => { const { error } = await supabase.from('orders').update({ status }).eq('id', id); if (error) notify(error.message); load(); };
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Orders' }} />
      {item && <View style={card}><Text style={{ fontWeight: '900', fontSize: 18 }}>Order: {item.title} · KES {item.price}</Text>
        <Text>Pay the seller when you receive the item and have checked it.</Text>
        <Text style={{ fontWeight: '800' }}>Tap a public place to meet {spot ? '✓' : '(for pickup)'}</Text>
        <View style={{ height: 260 }}><TripMap data={{ riders: [], dest: spot, center: item.lat != null ? [item.lat, item.lng] : [-1.29, 36.82] }} onPick={(a, b) => setSpot([a, b])} /></View>
        <Text>Meet in daylight somewhere busy, such as a fuel station. Inspect first, then pay.</Text>
        <Form submit="Send order" fields={[{ key: 'method', label: 'How will you get it?', options: item.delivery ? ['Pickup', 'Delivery'] : ['Pickup'] }, { key: 'phone', label: 'Your phone', phone: true }, { key: 'meet_time', label: 'When suits you?', options: ['Today', 'Tomorrow', 'This weekend', 'Call to agree'] }, { key: 'address', label: 'Delivery address (if delivery)', optional: true }]}
          onSubmit={async v => { if (v.method === 'Delivery' && !v.address) return 'Add the delivery address.';
            if (v.method === 'Pickup' && !spot) return 'Tap the meeting point on the map.';
            const { error } = await supabase.from('orders').insert({ listing_id: item.id, method: v.method, phone: v.phone, address: v.address, meet_time: v.meet_time, meet_lat: v.method === 'Pickup' ? spot![0] : null, meet_lng: v.method === 'Pickup' ? spot![1] : null }); if (error) return error.message; setItem(null); load(); }} /></View>}
      {!rows.length && <Text style={card}>No orders yet.</Text>}
      {rows.map(o => { const selling = o.listings?.seller === me, open = !['completed', 'cancelled'].includes(o.status); return <View key={o.id} style={card}>
        <Text style={{ fontWeight: '900' }}>{selling ? '📦 Order for you' : '🛒 Your order'} · {o.status}</Text>
        <Text>{o.listings?.title} · {o.method}{o.address ? ` · ${o.address}` : ''}</Text>
        {!!o.meet_time && <Text>🕒 {o.meet_time}</Text>}
        {open && o.meet_lat != null && <Button title="📍 Route to meeting point" color="#161616" onPress={() => navigate(o.meet_lat, o.meet_lng)} />}
        {open && <><Button title={selling ? 'Call buyer' : 'Call seller'} color="#555" onPress={() => call(selling ? o.phone : o.listings.phone)} />
          {selling && o.status === 'new' && <Button title="Accept" color="#1b7f3b" onPress={() => set(o.id, 'accepted')} />}
          {selling && o.status === 'accepted' && <Button title="Mark sent or ready" onPress={() => set(o.id, 'sent')} />}
          {!selling && o.status === 'sent' && <Button title="I received it" color="#1b7f3b" onPress={() => set(o.id, 'completed')} />}
          <Button title="Cancel order" color="#888" onPress={() => set(o.id, 'cancelled')} /></>}
      </View>; })}
    </ScrollView>
  );
}
