import { Text, TextInput } from '../../components/Themed';
import { C } from '../../lib/theme';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, View, ScrollView, Pressable } from 'react-native';
import { Stack, router } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { card, box } from '../../lib/ui';
import { along, routes, search, Route } from '../../lib/route';
import { uploadPhoto } from '../../lib/upload';
import { notify, myId } from '../../lib/notify';
import TripMap from '../../components/TripMap';
import Form from '../../components/Form';
import Button from '../../components/Button';

const Chips = ({ list, value, set }: { list: [string, string][]; value: string; set: (v: string) => void }) =>
  <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{list.map(([v, label]) => <Pressable key={v} onPress={() => set(v)}
    style={{ padding: 10, borderRadius: 12, backgroundColor: v === value ? '#e85d04' : C.chip }}><Text style={{ fontWeight: '700', color: v === value ? '#fff' : C.text }}>{label}</Text></Pressable>)}</ScrollView>;
const days: [string, string][] = Array.from({ length: 60 }, (_, i) => { const d = new Date(Date.now() + i * 86400000);
  return [d.toDateString(), d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })]; });
const times: [string, string][] = Array.from({ length: 36 }, (_, i) => { const t = `${String(4 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`; return [t, t]; });

export default function NewTrip() {
  const [day, setDay] = useState(days[1][0]), [time, setTime] = useState('07:00');
  const [start, setStart] = useState<number[]>(), [dest, setDest] = useState<number[]>(), [q, setQ] = useState('');
  const [stopList, setStopList] = useState<number[][]>([]), [addStop, setAddStop] = useState(false), [show, setShow] = useState('Private');
  const [cover, setCover] = useState(''), [join, setJoin] = useState('0'), [club, setClub] = useState(''), [clubs, setClubs] = useState<any[]>([]);
  const [friends, setFriends] = useState<any[]>([]), [invited, setInvited] = useState<string[]>([]);
  useEffect(() => { myId().then(async u => {
    setClubs((await supabase.from('club_members').select('clubs(id,name)').eq('user_id', u)).data?.map((x: any) => x.clubs) ?? []);
    setFriends((await supabase.from('follows').select('follower,profiles!follows_follower_fkey(username)').eq('followed', u).eq('accepted', true).limit(50)).data ?? []); }); }, []);
  const [options, setOptions] = useState<Route[]>([]), [route, setRoute] = useState<Route>(), [stops, setStops] = useState<any[]>([]), [note, setNote] = useState('');
  useEffect(() => { (async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return setNote('Allow location so the route starts where you are.');
    const { coords } = await Location.getCurrentPositionAsync({});
    setStart([coords.latitude, coords.longitude]);
  })().catch(() => setNote('Could not get your location.')); }, []);
  useEffect(() => { if (!start || !dest) return; let on = true; setNote('Finding the route…'); setStops([]); setRoute(undefined);
    routes(start, dest, stopList).then(async r => { if (!on) return; setOptions(r); setRoute(r[0]); setNote(r[0] ? 'Looking for fuel on the way…' : 'No road route found.');
      if (r[0]) { const s = await along(r[0]); if (on) { setStops(s); setNote(''); } } }).catch(() => on && setNote('Map service is busy. The trip can still be saved.'));
    return () => { on = false; }; }, [start, dest, stopList]);
  const find = async () => { try { const [hit] = await search(q); if (hit) setDest(hit.at); else setNote('Place not found. Add the town name.'); } catch { setNote('Search failed. Check your connection.'); } };
  const pick = useCallback((a: number, b: number) => (addStop ? setStopList(s => [...s, [a, b]].slice(0, 5)) : setDest([a, b])), [addStop]);
  const data = useMemo(() => ({ riders: [], center: start as [number, number] | undefined, dest: dest as [number, number] | undefined,
    routes: route ? [route.line] : [], selected: 0, fit: dest?.join(), places: [...stops, ...stopList.map((p, i) => ({ lat: p[0], lng: p[1], name: `Stop ${i + 1}` }))] }), [start, dest, route, stops, stopList]);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Plan a trip' }} />
      <View style={card}><Text style={{ fontWeight: '900' }}>1. Where to?</Text>
        <TextInput style={box} placeholder="Search a destination, or tap the map" value={q} onChangeText={setQ} onSubmitEditing={find} />
        <Button title="Search" color="#161616" onPress={find} />
        <Chips list={[['d', '🏁 Tap sets destination'], ['s', `📍 Tap adds a stop (${stopList.length}/5)`]]} value={addStop ? 's' : 'd'} set={v => setAddStop(v === 's')} />
        {!!stopList.length && <Text style={{ color: '#e5484d' }} onPress={() => setStopList(s => s.slice(0, -1))}>Remove last stop</Text>}
        <View style={{ height: 320 }}><TripMap data={data} onPick={pick} /></View>
        {options.length > 1 && <Chips list={options.map((r, i): [string, string] => [String(i), `Route ${i + 1} · ${(r.m / 1000).toFixed(0)} km`])} value={String(route ? options.indexOf(route) : 0)} set={v => { const r = options[Number(v)]; setRoute(r); along(r).then(setStops).catch(() => {}); }} />}
        {route && <Text style={{ fontWeight: '900', fontSize: 18 }}>{(route.m / 1000).toFixed(0)} km · about {Math.floor(route.s / 3600)} h {Math.round(route.s / 60) % 60} min · {stops.filter(s => s.fuel).length} fuel stations{route.m > 150000 ? ` · ${stops.filter(s => !s.fuel).length} stays` : ''}</Text>}
        {!!note && <Text>{note}</Text>}</View>
      <View style={card}><Text style={{ fontWeight: '900' }}>2. When?</Text><Chips list={days} value={day} set={setDay} /><Chips list={times} value={time} set={setTime} /></View>
      <View style={card}><Text style={{ fontWeight: '900' }}>3. Who can come?</Text>
        <Chips list={[['Private', '🔒 Invited only'], ['Public', '🌍 Anyone on I RIDE']]} value={show} set={setShow} />
        {show === 'Public' && <Text>Anyone who joins can see positions that riders share on this trip. Your followers are alerted.</Text>}
        {!!clubs.length && <Chips list={[['', 'No club'], ...clubs.map((c): [string, string] => [c.id, `🏁 ${c.name}`])]} value={club} set={setClub} />}
        <Text>Joining closes</Text><Chips list={[['0', 'At start'], ['1', '1 day before'], ['3', '3 days before'], ['7', '1 week before']]} value={join} set={setJoin} />
        {!!friends.length && <><Text>Invite followers</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{friends.map(x => <Button key={x.follower} color={invited.includes(x.follower) ? '#1b7f3b' : '#555'}
          title={`${invited.includes(x.follower) ? '✓' : '+'} ${x.profiles?.username ?? 'Rider'}`} onPress={() => setInvited(o => o.includes(x.follower) ? o.filter(i => i !== x.follower) : [...o, x.follower])} />)}</View></>}
        <Button title={cover ? 'Change cover picture' : '🖼 Add a cover picture'} color="#555" onPress={async () => { const u = await uploadPhoto(); if (u) setCover(u); }} />
        {!!cover && <Image source={{ uri: cover }} style={{ width: '100%', height: 160, borderRadius: 12 }} />}</View>
      <View style={card}><Text style={{ fontWeight: '900' }}>4. About the ride</Text>
        <Form submit="Create trip and invite riders" fields={[{ key: 'title', label: 'Trip name' }, { key: 'kind', label: 'Type', options: ['Day ride', 'Overnight tour', 'Charity', 'Training', 'Meet-up'] },
          { key: 'pace', label: 'Pace', options: ['Relaxed', 'Moderate', 'Experienced'] }, { key: 'meet', label: 'Meeting point' },
          { key: 'max_riders', label: 'Maximum riders', number: true, pattern: /^([2-9]|[1-9]\d|[1-4]\d\d|500)$/, hint: 'Choose 2 to 500.' },
          { key: 'fee', label: 'Fee per rider in KES (leave empty if free)', number: true, optional: true },
          { key: 'notes', label: 'Tell riders about the trip: plan, gear and rules', multiline: true }]}
          onSubmit={async v => {
            if (!dest) return 'Choose a destination first.';
            const at = new Date(day); const [h, m] = time.split(':').map(Number); at.setHours(h, m, 0, 0);
            if (at.getTime() < Date.now()) return 'That time has passed. Pick a later one.';
            const { data: t, error } = await supabase.from('trips').insert({ ...v, fee: Number(v.fee) || 0, is_public: show === 'Public', club_id: club || null, cover: cover || null, stops: stopList, route: route?.line.filter((_, i) => i % Math.max(1, Math.ceil(route.line.length / 500)) === 0) ?? null,
              deadline: new Date(Math.max(Date.now() + 3600000, at.getTime() - Number(join) * 86400000)).toISOString(), max_riders: Number(v.max_riders), starts_at: at.toISOString(),
              dest_lat: dest[0], dest_lng: dest[1], meet_lat: start?.[0], meet_lng: start?.[1] }).select('id').single();
            if (error) return error.message;
            if (invited.length) { const r = await supabase.from('trip_members').insert(invited.map(user_id => ({ trip_id: t.id, user_id }))); if (r.error) notify(r.error.message); }
            router.replace(`/trip/${t.id}`); }} />
      </View>
    </ScrollView>
  );
}
