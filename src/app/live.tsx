import { Text } from '../components/Themed';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { uploadPhoto } from '../lib/upload';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import Button from '../components/Button';
import TripMap from '../components/TripMap';
import type { MapData } from '../lib/tripHtml';

export default function Live() {
  const [data, setData] = useState<MapData>({ riders: [] }), [center, setCenter] = useState<[number, number]>();
  const [audience, setAudience] = useState<'followers' | 'public' | null>(null);
  useEffect(() => {
    const poll = async () => {
      const { data: rows } = await supabase.from('live_locations').select('lat,lng,profiles!live_locations_user_id_fkey(username)').gt('expires_at', new Date().toISOString());
      setData({ riders: (rows ?? []).map((r: any) => ({ name: r.profiles?.username ?? 'Rider', lat: r.lat, lng: r.lng })) });
    };
    Location.requestForegroundPermissionsAsync().then(async p => {
      if (!p.granted) return;
      const { coords } = await Location.getCurrentPositionAsync({});
      setCenter([coords.latitude, coords.longitude]);
    }).catch(() => {});
    poll(); const t = setInterval(poll, 10000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!audience) return;
    let on = true, timer: any;
    const tick = async () => {
      try {
        const { coords } = await Location.getCurrentPositionAsync({});
        const user_id = await myId();
        if (!on) return;
        const { error } = await supabase.from('live_locations').upsert({ user_id, trip_id: null, audience,
          lat: coords.latitude, lng: coords.longitude, expires_at: new Date(Date.now() + 120000).toISOString() });
        if (error) throw error;
      } catch (e: any) { notify(e.message); setAudience(null); return; }
      if (on) timer = setTimeout(tick, 10000);
    };
    tick();
    return () => { on = false; clearTimeout(timer); myId().then(u => supabase.from('live_locations').delete().eq('user_id', u)).then(() => {}); };
  }, [audience]);
  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Live riders' }} />
      <Text>{data.riders.length} live now{audience ? ` · you are live to ${audience === 'public' ? 'everyone (approximate spot)' : 'followers'}` : ''}</Text>
      <TripMap data={{ ...data, center }} />
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
        <Button title="🎥 Record video" color="#555" onPress={async () => { const u = await uploadPhoto(true, true, true); if (!u) return;
          const k = 'drafts:' + (await myId()); const list = JSON.parse((await AsyncStorage.getItem(k)) ?? '[]');
          await AsyncStorage.setItem(k, JSON.stringify([{ id: Date.now(), body: '#ride', media: u }, ...list])); notify('Saved to your drafts in Create.'); }} />
        <Button title="📡 Live video" color="#161616" onPress={() => router.push('/stream')} />
        <Button title="SOS" color="#d00000" onPress={() => router.push('/sos')} />
      </View>
      {audience ? <Button title="Pause broadcasting" color="#c00" onPress={() => setAudience(null)} /> : <>
        <Button title="Go live to followers" onPress={() => setAudience('followers')} />
        <Button title="Go live to everyone" color="#161616" onPress={() => setAudience('public')} />
      </>}
    </View>
  );
}
