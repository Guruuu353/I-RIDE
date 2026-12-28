import { useCallback, useEffect, useState } from 'react';
import { PermissionsAndroid, Platform, ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { card } from '../lib/ui';
import { streamHtml } from '../lib/streamHtml';
import { Text } from '../components/Themed';
import Button from '../components/Button';
import Form from '../components/Form';
import StreamFrame from '../components/StreamFrame';

export default function Stream() {
  const [rows, setRows] = useState<any[]>([]), [live, setLive] = useState<{ html: string; host: boolean } | null>(null);
  const load = useCallback(async () => { const { data } = await supabase.from('live_streams').select('*,profiles!live_streams_user_id_fkey(username)').gt('expires_at', new Date().toISOString()); setRows(data ?? []); }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  // leaving the screen ends your own broadcast
  useEffect(() => () => { if (live?.host) myId().then(u => supabase.from('live_streams').delete().eq('user_id', u)).then(() => {}); }, [live]);
  const open = async (body: object, host: boolean) => {
    const r = await supabase.functions.invoke('live-token', { body });
    if (r.error) return (await r.error.context?.json?.().catch(() => null))?.error ?? 'Live video is not available yet.';
    setLive({ html: streamHtml(r.data.url, r.data.token, host), host });
  };
  if (live) return <View style={{ flex: 1, backgroundColor: '#000' }}><Stack.Screen options={{ headerShown: true, title: live.host ? 'You are live' : 'Watching' }} />
    <StreamFrame html={live.html} /><View style={{ padding: 10 }}><Button title={live.host ? 'End live video' : 'Leave'} color="#d00000" onPress={() => { setLive(null); load(); }} /></View></View>;
  return <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
    <Stack.Screen options={{ headerShown: true, title: 'Live video' }} />
    {!rows.length && <Text style={card}>Nobody is streaming right now.</Text>}
    {rows.map(r => <View key={r.user_id} style={card}><Text style={{ fontWeight: '900' }}>🔴 {r.title}</Text><Text>{r.profiles?.username ?? 'Rider'}</Text><Button title="Watch" onPress={async () => { const e = await open({ host: r.user_id }, false); if (e) notify(e); }} /></View>)}
    <View style={card}><Text style={{ fontWeight: '900' }}>Go live</Text><Text>Mount your phone and start before you move. Never touch it while riding.</Text>
      <Form submit="Start live video" fields={[{ key: 'title', label: 'What are you showing?' }, { key: 'audience', label: 'Who can watch?', options: ['followers', 'public'] }]}
        onSubmit={async v => { if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'Allow camera access.';
          if (Platform.OS === 'android' && (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO)) !== 'granted') return 'Allow microphone access.';
          return open(v, true); }} /></View>
  </ScrollView>;
}
