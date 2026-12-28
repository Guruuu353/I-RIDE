import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

export default function Banners() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { supabase.from('banners').select('*').order('created_at', { ascending: false }).limit(5).then(r => setRows(r.data ?? [])); }, []);
  if (!rows.length) return null;
  return <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, padding: 12 }}>{rows.map(b =>
    <Pressable key={b.id} onPress={() => b.link && Linking.openURL(b.link)} style={{ width: 300, height: 130, borderRadius: 16, overflow: 'hidden' }}>
      <Image source={{ uri: b.image }} style={{ width: '100%', height: '100%' }} />
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#000a', padding: 8 }}><Text style={{ color: '#fff', fontWeight: '800' }}>{b.title} · Ad</Text></View></Pressable>)}</ScrollView>;
}
