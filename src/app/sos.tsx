import { Text, TextInput } from '../components/Themed';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View, Pressable, Linking, Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { box, card, call } from '../lib/ui';
import Button from '../components/Button';

export default function Sos() {
  const [rows, setRows] = useState<any[]>([]), [name, setName] = useState(''), [phone, setPhone] = useState('');
  const [spot, setSpot] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('emergency_contacts').select('*');
    if (error) notify(error.message); else setRows(data);
  }, []);
  // find the position as soon as the screen opens, so the message is ready
  useEffect(() => { load(); (async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return;
    const c = (await Location.getCurrentPositionAsync({})).coords;
    setSpot(`https://maps.google.com/?q=${c.latitude},${c.longitude}`);
  })().catch(() => {}); }, [load]);
  const alertContacts = () => {
    if (!rows.length) return notify('Add an emergency contact first.');
    const body = encodeURIComponent(`SOS from I RIDE. I need help. ${spot || 'My location is not available.'}`);
    const to = rows.map(r => r.phone.replace(/\s/g, '')).join(',');
    Linking.openURL(`sms:${to}${Platform.OS === 'ios' ? '&' : '?'}body=${body}`);
  };
  const add = async () => {
    if (!name.trim() || !phone.trim()) return notify('Add a name and phone number.');
    const { error } = await supabase.from('emergency_contacts').insert({ name: name.trim(), phone: phone.trim() });
    if (error) return notify(error.message);
    setName(''); setPhone(''); load();
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Emergency SOS' }} />
      <Pressable accessibilityRole="button" accessibilityLabel="Hold to send SOS" onLongPress={alertContacts} delayLongPress={1200}
        style={({ pressed }) => ({ alignSelf: 'center', width: 190, height: 190, borderRadius: 95, backgroundColor: pressed ? '#8f0000' : '#d00000', alignItems: 'center', justifyContent: 'center' })}>
        <Text style={{ color: '#fff', fontSize: 44, fontWeight: '900' }}>SOS</Text><Text style={{ color: '#fff' }}>Hold to alert</Text>
      </Pressable>
      <Text style={{ textAlign: 'center' }}>{spot ? 'Location ready.' : 'Finding your location…'} Your SMS app opens and you must press Send.</Text>
      <Button title="Call emergency services (112)" color="#161616" onPress={() => call('112')} />
      {rows.map(r => <View key={r.id} style={card}><Text>{r.name} · {r.phone}</Text>
        <Text style={{ color: '#c00' }} onPress={async () => { await supabase.from('emergency_contacts').delete().eq('id', r.id); load(); }}>Remove</Text></View>)}
      <TextInput style={box} placeholder="Contact name" value={name} onChangeText={setName} />
      <TextInput style={box} placeholder="Phone number" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <Button title="Save contact" onPress={add} />
    </ScrollView>
  );
}
