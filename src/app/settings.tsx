import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { ask } from '../lib/notify';
import { dark, toggleTheme, C } from '../lib/theme';
import { card } from '../lib/ui';
import { Text } from '../components/Themed';
import Privacy from '../components/Privacy';

const Row = ({ icon, label, note, press, color = '#ff6a13' }: { icon: any; label: string; note?: string; press?: () => void; color?: string }) =>
  <Pressable onPress={press} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
    <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={21} color={color} /></View>
    <View style={{ flex: 1 }}><Text style={{ fontWeight: '800', fontSize: 16 }}>{label}</Text>{!!note && <Text style={{ color: C.muted, fontSize: 12 }}>{note}</Text>}</View>
    {!!press && <Ionicons name="chevron-forward" size={18} color={C.muted} />}</Pressable>;
const Title = ({ t }: { t: string }) => <Text style={{ fontWeight: '900', color: C.muted, paddingHorizontal: 20, paddingTop: 12 }}>{t}</Text>;
export default function Settings() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => { supabase.rpc('is_admin').then(r => setAdmin(!!r.data)); }, []);
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
    <Stack.Screen options={{ headerShown: true, title: 'Settings' }} />
    <Title t="ACCOUNT" />
    <View style={card}><Row icon="person" label="My profile" note="Photo, details and riding styles" press={() => router.push('/profile')} /><Row icon="diamond" label="Plan and payments" press={() => router.push('/plans')} />
      <Row icon="bar-chart" label="My posts and analytics" press={() => router.push('/profile')} /></View>
    <Title t="PRIVACY AND SAFETY" />
    <Privacy />
    <View style={card}><Row icon="warning" label="SOS contacts" color="#e5484d" press={() => router.push('/sos')} /></View>
    <Title t="DISPLAY" />
    <View style={card}><Row icon={dark ? 'moon' : 'sunny'} label={dark ? 'Dark mode' : 'Light mode'} note={Platform.OS === 'web' ? 'Tap to switch' : 'Follows your phone setting'} press={Platform.OS === 'web' ? toggleTheme : undefined} color="#8b5cf6" /></View>
    <Title t="HELP AND ABOUT" />
    <View style={card}><Row icon="help-buoy" label="Help and support" press={() => router.push('/support')} color="#3b82f6" /><Row icon="book" label="Rider rules, learning and terms" press={() => router.push('/learn')} color="#3b82f6" />
      {admin && <Row icon="shield-checkmark" label="Admin panel" press={() => router.push('/admin')} color="#10b981" />}
      <Row icon="log-out" label="Sign out" color="#e5484d" press={() => ask('Sign out?', () => supabase.auth.signOut())} /></View>
  </ScrollView>;
}
