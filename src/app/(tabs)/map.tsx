import { Text, TextInput } from '../../components/Themed';
import { C } from '../../lib/theme';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import * as Location from 'expo-location';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import TripMap from '../../components/TripMap';
import Button from '../../components/Button';
import { supabase } from '../../lib/supabase';
import { notify } from '../../lib/notify';
import { Chip } from '../../components/Topics';
import { along, fuelNear, metres, nearest, routes as findRoutes, search, Route } from '../../lib/route';

const panel = { backgroundColor: C.card, borderRadius: 18, padding: 12, gap: 8, elevation: 6, boxShadow: '0 4px 18px #0003' } as const;
const clock = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ` : '') + `${Math.round(s / 60) % 60} min`;
const fresh = { trail: [] as number[][], m: 0, s: 0, max: 0, speed: 0 };

export default function RideMap() {
  const [me, setMe] = useState<number[]>(), [q, setQ] = useState(''), [hits, setHits] = useState<any[]>([]);
  const [list, setList] = useState<Route[]>([]), [sel, setSel] = useState(0), [dest, setDest] = useState<number[]>();
  const [riding, setRiding] = useState(false), [ride, setRide] = useState(fresh), [done, setDone] = useState<typeof fresh>();
  const [places, setPlaces] = useState<any[]>([]), [busy, setBusy] = useState('');
  const here = useRef<number[] | undefined>(undefined), last = useRef<{ p: number[]; t: number } | null>(null), rerouted = useRef(0);

  useEffect(() => { let on = true; (async () => {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return setBusy('Allow location to use the ride map.');
    const c = (await Location.getCurrentPositionAsync({})).coords;
    if (!on) return;
    here.current = [c.latitude, c.longitude]; setMe(here.current);
    const { data } = await supabase.rpc('nearby_places', { p_lat: c.latitude, p_lng: c.longitude, p_km: 25 });
    setPlaces(data ?? []);
  })().catch(() => setBusy('Could not get your location.')); return () => { on = false; }; }, []);

  const goTo = useCallback(async (to: number[]) => {
    if (!here.current) return notify('Still finding your location.');
    setHits([]); setBusy('Finding routes…');
    try { const found = await findRoutes(here.current, to); setList(found); setSel(0); setDest(to); setBusy(found.length ? '' : 'No route found.'); }
    catch { setBusy('Route search failed. Check your connection.'); }
  }, []);
  const look = async () => { if (!q.trim()) return; setBusy('Searching…');
    try { const r = await search(q); setHits(r); setBusy(r.length ? '' : 'Place not found. Add the town name.'); } catch { setBusy('Search failed.'); } };

  const { to } = useLocalSearchParams<{ to?: string }>();
  useEffect(() => { if (to && me) { goTo(to.split(',').map(Number)); router.setParams({ to: undefined }); } }, [to, !!me]);
  const [stops, setStops] = useState<any[]>([]);
  useEffect(() => { let on = true; setStops([]); if (list[sel]) along(list[sel]).then(s => on && setStops(s)).catch(() => {}); return () => { on = false; }; }, [list, sel]);

  useEffect(() => {
    if (!riding) return;
    let on = true, timer: any;
    activateKeepAwakeAsync().catch(() => {});
    last.current = null;
    const seconds = setInterval(() => setRide(r => ({ ...r, s: r.s + 1 })), 1000);
    const tick = async () => {
      try {
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (!on) return;
        if ((coords.accuracy ?? 0) <= 60) {
          const p = [coords.latitude, coords.longitude], t = Date.now(), prev = last.current;
          here.current = p; setMe(p);
          const step = prev ? metres(prev.p, p) : 0;
          const speed = Math.max(0, Math.round((coords.speed ?? (prev ? step / ((t - prev.t) / 1000) : 0)) * 3.6));
          if (!prev || step > 8) { last.current = { p, t }; setRide(r => ({ ...r, m: r.m + step, trail: [...r.trail, p], speed, max: Math.max(r.max, speed) })); }
          else setRide(r => ({ ...r, speed }));
        }
      } catch {}
      if (on) timer = setTimeout(tick, 2500);
    };
    tick();
    return () => { on = false; clearTimeout(timer); clearInterval(seconds); deactivateKeepAwake().catch(() => {}); };
  }, [riding]);

  const route = list[sel];
  const spot = route && me ? nearest(route.line, me) : null;
  let left = route?.m ?? 0;
  if (route && spot && riding) { left = 0; for (let i = spot.i; i < route.line.length - 1; i++) left += metres(route.line[i], route.line[i + 1]); }
  const average = ride.s > 60 && ride.m / ride.s > 2.8 ? ride.m / ride.s : route ? route.m / route.s : 0;
  const eta = average ? left / average : 0;
  const next = route && spot ? route.steps.find(t => nearest(route.line, t.at).i > spot.i) : undefined;
  // left the route: ask for a new one, at most every 20 seconds
  useEffect(() => { if (riding && dest && spot && spot.d > 150 && Date.now() - rerouted.current > 20000) { rerouted.current = Date.now(); goTo(dest); } }, [me]);

  const [quiet, setQuiet] = useState(false), said = useRef('');
  const turn = next && me ? Math.round(metres(me, next.at)) : null;
  const fuel = riding && me ? stops.find(s => s.fuel && metres(me, [s.lat, s.lng]) < 300) : null;
  const alert = !riding ? null
    : route && left < 80 ? { key: 'arrive', text: 'You have arrived.' }
    : turn !== null && turn <= 200 ? { key: 'turn' + next!.at.join(), text: `In ${Math.max(10, Math.round(turn / 10) * 10)} metres, ${next!.text.split(' · ')[0]}` }
    : fuel ? { key: 'fuel' + fuel.lat, text: 'Fuel station nearby.' } : null;
  useEffect(() => { if (alert && !quiet && said.current !== alert.key) { said.current = alert.key; Speech.speak(alert.text); } }, [alert?.key, quiet]);

  const [layers, setLayers] = useState(['Fuel', 'Garages', 'Shops']), [pumps, setPumps] = useState<any[]>([]);
  useEffect(() => { if (me) fuelNear(me).then(setPumps).catch(() => {}); }, [!!me]);
  const shown = useMemo(() => [...places, ...stops, ...(list.length ? [] : pumps)].filter(p => {
    const layer = p.fuel || p.kind === 'fuel' ? 'Fuel' : p.kind === 'repair' || p.kind === 'garage' ? 'Garages' : p.kind === 'shop' ? 'Shops' : '';
    return !layer || layers.includes(layer); }), [places, stops, pumps, list.length, layers]);

  const data = useMemo(() => ({ riders: [], me, center: me as [number, number] | undefined, routes: list.map(r => r.line), selected: sel,
    fit: dest?.join(), trail: ride.trail, follow: riding, places: shown }), [me, list, sel, dest, ride.trail, riding, shown]);
  const pick = useCallback((a: number, b: number) => { if (!riding) goTo([a, b]); }, [riding, goTo]);

  const finish = async () => {
    setRiding(false);
    if (ride.m < 50) { setRide(fresh); return notify('Ride too short to save.'); }
    const { error } = await supabase.from('rides').insert({ km: (ride.m / 1000).toFixed(2), seconds: ride.s, max_kmh: ride.max, route: ride.trail });
    if (error) return notify(error.message);
    setDone(ride); setList([]); setDest(undefined);
  };
  const share = async () => {
    const { error } = await supabase.from('posts').insert({ body: `🏍️ Just rode ${(done!.m / 1000).toFixed(1)} km in ${clock(done!.s)}.` });
    if (error) return notify(error.message);
    setDone(undefined); setRide(fresh); router.push('/');
  };
  const Stat = ({ v, k }: { v: string; k: string }) => <View style={{ alignItems: 'center', flex: 1 }}>
    <Text style={{ color: '#fff', fontSize: 26, fontWeight: '900' }}>{v}</Text><Text style={{ color: '#9aa4b8', fontSize: 12 }}>{k}</Text></View>;

  return (
    <View style={{ flex: 1 }}>
      <TripMap data={data} onPick={pick} />
      <View style={{ position: 'absolute', top: 10, left: 52, right: 10, gap: 8 }}>
        {riding ? <View style={[panel, { backgroundColor: '#0f1420' }]}>
          <Text style={{ color: '#fff', alignSelf: 'flex-end' }} onPress={() => { Speech.stop(); setQuiet(!quiet); }}>{quiet ? '🔇 Voice off' : '🔊 Voice on'}</Text>
          {alert && <Text style={{ color: '#fff', fontSize: 20, fontWeight: '900' }}>{alert.text}</Text>}
          {next && <Text style={{ color: '#ff9c5b', fontWeight: '800' }}>{next.text} · {Math.round(metres(me!, next.at))} m</Text>}
          <View style={{ flexDirection: 'row' }}><Stat v={`${ride.speed}`} k="km/h" /><Stat v={((route ? left : ride.m) / 1000).toFixed(1)} k={route ? 'km left' : 'km ridden'} />
            <Stat v={route ? clock(eta) : clock(ride.s)} k={route ? 'time left' : 'time'} />
            {route && <Stat v={new Date(Date.now() + eta * 1000).toTimeString().slice(0, 5)} k="arrive" />}</View>
        </View> : <View style={panel}>
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={look} returnKeyType="search" placeholder="Where to? Search or tap the map" style={{ fontSize: 16, padding: 6 }} />
          {hits.map(h => <Pressable key={h.name} onPress={() => goTo(h.at)}><Text numberOfLines={2} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: '#eee' }}>📍 {h.name}</Text></Pressable>)}
        </View>}
        {!riding && <View style={{ flexDirection: 'row', gap: 6 }}>{['Fuel', 'Garages', 'Shops'].map(l => <Chip key={l} label={l === 'Fuel' ? '⛽ Fuel' : l === 'Garages' ? '🔧 Garages' : '🛒 Shops'} on={layers.includes(l)} press={() => setLayers(o => o.includes(l) ? o.filter(x => x !== l) : [...o, l])} />)}</View>}
        {!!busy && <Text style={[panel, { fontWeight: '700' }]}>{busy}</Text>}
      </View>
      <View style={{ position: 'absolute', bottom: 16, left: 10, right: 10, gap: 8 }}>
        {done ? <View style={panel}><Text style={{ fontSize: 18, fontWeight: '900' }}>Ride saved · {(done.m / 1000).toFixed(1)} km · {clock(done.s)}</Text>
          <Button title="Share to feed" onPress={share} /><Button title="Close" color="#888" onPress={() => { setDone(undefined); setRide(fresh); }} /></View>
        : <>
          {!riding && !!list.length && <View style={{ flexDirection: 'row', gap: 8 }}>{list.map((r, i) =>
            <Pressable key={i} onPress={() => setSel(i)} style={[panel, { flex: 1, borderWidth: 3, borderColor: i === sel ? '#e85d04' : '#fff' }]}>
              <Text style={{ fontWeight: '900', fontSize: 18 }}>{clock(r.s)}</Text><Text>{(r.m / 1000).toFixed(1)} km · Route {i + 1}</Text></Pressable>)}</View>}
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
            {riding ? <><Button title="Pause" color="#161616" onPress={() => setRiding(false)} /><Button title="Finish ride" color="#d00000" onPress={finish} /></>
              : <><Button title={ride.s ? 'Resume' : route ? '▶ Start ride' : '● Record ride'} onPress={() => setRiding(true)} />
                {!!ride.s && <Button title="Finish" color="#161616" onPress={finish} />}
                <Button title="Shops" color="#161616" onPress={() => router.push('/places')} /></>}
            <Button title="SOS" color="#d00000" onPress={() => router.push('/sos')} />
          </View>
        </>}
      </View>
    </View>
  );
}
