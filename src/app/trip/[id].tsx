import { Text, TextInput } from '../../components/Themed';
import { useCallback, useEffect, useState } from 'react';
import { View, Linking } from 'react-native';
import Button from '../../components/Button';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { notify, myId, ask } from '../../lib/notify';
import { navigate } from '../../lib/ui';
import TripMap from '../../components/TripMap';
import type { MapData } from '../../lib/tripHtml';

export default function Trip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [trip, setTrip] = useState<any>(null), [me, setMe] = useState(''), [name, setName] = useState('');
  const [sharing, setSharing] = useState(false), [friends, setFriends] = useState<any[]>([]), [data, setData] = useState<MapData>({ riders: [] });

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

  useEffect(() => { myId().then(u => supabase.from('follows').select('follower,profiles!follows_follower_fkey(username)').eq('followed', u).eq('accepted', true).limit(20)).then(r => setFriends(r.data ?? [])); }, []);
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
      <TripMap data={{ ...data, routes: trip?.route ? [trip.route] : [], selected: 0, fit: trip?.id, places: (trip?.stops ?? []).map((p: number[], i: number) => ({ lat: p[0], lng: p[1], name: `Stop ${i + 1}` })) }} />
      <Button title={sharing ? 'Stop sharing my position' : 'Share my position with this trip'} color={sharing ? '#c00' : '#e85d04'} onPress={share} />
      {trip && <Text style={{ fontWeight: '700' }}>{new Date(trip.starts_at).toLocaleString()}{[trip.kind, trip.pace, trip.meet && `Meet: ${trip.meet}`, trip.notes].filter(Boolean).map(x => `\n${x}`)}</Text>}
      {data.dest && <Button title="Show route and navigate" color="#444" onPress={() => navigate(data.dest![0], data.dest![1])} />}
      {trip?.owner === me && <>
        <TextInput style={{ borderWidth: 1, borderColor: '#999', borderRadius: 10, padding: 12 }} placeholder="Invite by username" autoCapitalize="none" value={name} onChangeText={setName} />
        <Button title="Invite" color="#444" onPress={invite} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{friends.map(x => <Button key={x.follower} color="#555" title={`+ ${x.profiles?.username ?? 'Rider'}`} onPress={async () => {
          const { error } = await supabase.from('trip_members').insert({ trip_id: id, user_id: x.follower }); notify(!error ? 'Invite sent' : error.code === '23505' ? 'Already invited.' : error.message); }} />)}</View>
      </>}
      {trip && trip.owner !== me && <Text style={{ color: '#888', textAlign: 'center' }} onPress={() => ask('Report this trip?', async () => { const { error } = await supabase.from('reports').insert({ target_type: 'trip', target_id: id, reason: `Trip: ${trip.title}` }); notify(error ? error.message : 'Reported.'); })}>⚑ Report trip</Text>}
      {trip && <Text style={{ color: '#c00', textAlign: 'center' }} onLongPress={leave}>Hold to {trip.owner === me ? 'delete' : 'leave'} trip</Text>}
    </View>
  );
}
