import { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Linking } from 'react-native';
import Button from '../../components/Button';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';
import TripMap from '../../components/TripMap';
import type { MapData } from '../../lib/tripHtml';

export default function Trip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [trip, setTrip] = useState<any>(null), [me, setMe] = useState(''), [name, setName] = useState('');
  const [sharing, setSharing] = useState(false), [data, setData] = useState<MapData>({ riders: [] });

  useEffect(() => {
    let timer: any;
    const poll = async () => {
      const [t, l] = await Promise.all([
        supabase.from('trips').select('*').eq('id', id).maybeSingle(),
        supabase.from('live_locations').select('lat,lng,profiles!live_locations_user_id_fkey(username)')
          .eq('trip_id', id).gt('expires_at', new Date().toISOString()),
      ]);
      setMe(await myId()); setTrip(t.data);
      setData({ dest: t.data?.dest_lat != null ? [t.data.dest_lat, t.data.dest_lng] : undefined,
        riders: (l.data ?? []).map((r: any) => ({ name: r.profiles?.username ?? 'Rider', lat: r.lat, lng: r.lng })) });
    };
    poll(); timer = setInterval(poll, 10000);
    return () => clearInterval(timer);
  }, [id]);

  // Shares only while this screen is open. Each position expires after 2 minutes.
  useEffect(() => {
    if (!sharing) return;
    let on = true, timer: any;
    const tick = async () => {
      try {
        const { coords } = await Location.getCurrentPositionAsync({});
        const user_id = await myId();
        if (!on) return;
        const { error } = await supabase.from('live_locations').upsert({ user_id, trip_id: id, audience: 'trip',
          lat: coords.latitude, lng: coords.longitude, expires_at: new Date(Date.now() + 120000).toISOString() });
        if (error) throw error;
      } catch (e: any) { notify(e.message); setSharing(false); return; }
      if (on) timer = setTimeout(tick, 10000);
    };
    tick();
    return () => { on = false; clearTimeout(timer); myId().then(u => supabase.from('live_locations').delete().eq('user_id', u)).then(() => {}); };
  }, [sharing, id]);

  const share = async () => {
    if (sharing) return setSharing(false);
    if ((await Location.requestForegroundPermissionsAsync()).granted) setSharing(true); else notify('Location permission is needed.');
  };
  const invite = useCallback(async () => {
    const { data: r } = await supabase.from('profiles').select('id').eq('username', name.trim().toLowerCase()).maybeSingle();
    if (!r) return notify('No rider with that username.');
    const { error } = await supabase.from('trip_members').insert({ trip_id: id, user_id: r.id });
    notify(!error ? 'Invite sent' : error.code === '23505' ? 'Already invited.' : error.message);
    if (!error) setName('');
  }, [id, name]);
  const leave = async () => {
    setSharing(false);
    const owner = trip.owner === me;
    const { error } = await (owner ? supabase.from('trips').delete().eq('id', id)
      : supabase.from('trip_members').delete().match({ trip_id: id, user_id: me }));
    if (error) notify(error.message); else router.back();
  };

  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: trip?.title ?? 'Trip' }} />
      <TripMap data={data} />
      <Button title={sharing ? 'Stop sharing my position' : 'Share my position with this trip'} color={sharing ? '#c00' : '#e85d04'} onPress={share} />
      {data.dest && <Button title="Navigate to destination" color="#444" onPress={() =>
        Linking.openURL(`https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination=${data.dest![0]},${data.dest![1]}`)} />}
      {trip?.owner === me && <>
        <TextInput style={{ borderWidth: 1, borderColor: '#999', borderRadius: 10, padding: 12 }} placeholder="Invite by username" autoCapitalize="none" value={name} onChangeText={setName} />
        <Button title="Invite" color="#444" onPress={invite} />
      </>}
      {trip && <Text style={{ color: '#c00', textAlign: 'center' }} onLongPress={leave}>Hold to {trip.owner === me ? 'delete' : 'leave'} trip</Text>}
    </View>
  );
}
