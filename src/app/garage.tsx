import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text } from '../components/Themed';
import Button from '../components/Button';
import Form from '../components/Form';

export default function Garage() {
  const [rows, setRows] = useState<any[]>([]), [adding, setAdding] = useState(false);
  const load = useCallback(async () => { const { data, error } = await supabase.from('bikes').select('*,service_logs(next_due_km,cost)'); if (error) notify(error.message); else setRows(data); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'My Garage' }} />
      {rows.map(b => { const due = Math.max(0, ...b.service_logs.map((l: any) => l.next_due_km ?? 0)), left = due - (b.mileage_km ?? 0), spent = b.service_logs.reduce((s: number, l: any) => s + Number(l.cost ?? 0), 0);
        return <Pressable key={b.id} onPress={() => router.push(`/bike/${b.id}`)} style={[card, { padding: 0, overflow: 'hidden' }]}>
          {b.photos?.[0] ? <Image source={{ uri: b.photos[0] }} style={{ width: '100%', height: 190 }} /> : <View style={{ height: 120, backgroundColor: '#1d2433', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="bicycle" size={56} color="#ff6a13" /><Text style={{ color: '#fff' }}>Tap to add photos</Text></View>}
          <View style={{ padding: 14, gap: 6 }}><Text style={{ fontSize: 20, fontWeight: '900' }}>{b.make} {b.model}</Text>
            <Text style={{ color: C.muted }}>{[b.plate, b.year, b.cc && `${b.cc} cc`].filter(Boolean).join(' · ')}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text>🛣 {(b.mileage_km ?? 0).toLocaleString()} km</Text><Text>🔧 KES {spent.toLocaleString()} spent</Text></View>
            {!!due && <Text style={{ fontWeight: '900', color: left <= 300 ? '#e5484d' : '#1b9f4b' }}>{left <= 0 ? '⚠ Service overdue' : `Next service in ${left.toLocaleString()} km`}</Text>}</View></Pressable>; })}
      {!rows.length && <Text style={[card, { textAlign: 'center' }]}>🏍️ Your garage is empty. Add your first motorcycle.</Text>}
      {!adding ? <View style={{ padding: 12 }}><Button title="＋ Add motorcycle" onPress={() => setAdding(true)} /></View> : <View style={card}>
        <Form submit="Save motorcycle" fields={[{ key: 'make', label: 'Make', options: ['Bajaj', 'TVS', 'Honda', 'Yamaha', 'Suzuki', 'KTM', 'Other'] }, { key: 'model', label: 'Model' }, { key: 'plate', label: 'Number plate', optional: true },
          { key: 'year', label: 'Year', number: true, optional: true }, { key: 'cc', label: 'Engine cc', number: true, optional: true }, { key: 'mileage_km', label: 'Mileage (km)', number: true }]}
          onSubmit={async v => { const { error } = await supabase.from('bikes').insert({ make: v.make, model: v.model, plate: v.plate.toUpperCase() || null, year: Number(v.year) || null, cc: Number(v.cc) || null, mileage_km: Math.round(Number(v.mileage_km)) });
            if (error) return error.message; setAdding(false); load(); }} />
        <Button title="Cancel" color="#888" onPress={() => setAdding(false)} /></View>}
    </ScrollView>
  );
}
