import { Text } from '../components/Themed';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { card } from '../lib/ui';
import Button from '../components/Button';

const km = (a: number[], b: number[]) => { const r = Math.PI / 180;
  return 12742 * Math.asin(Math.sqrt(Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2)); };
const zero = { km: 0, seconds: 0, max: 0, route: [] as number[][] };
export default function Record() {
  const [on, setOn] = useState(false), [ride, setRide] = useState(zero), [past, setPast] = useState<any[]>([]);
  const last = useRef<number[] | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from('rides').select('id,km,seconds,max_kmh,created_at').order('created_at', { ascending: false }).limit(30);
    setPast(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!on) return;
    let live = true, timer: any;
    last.current = null; // do not count distance covered while paused
    const clock = setInterval(() => setRide(r => ({ ...r, seconds: r.seconds + 1 })), 1000);
    const tick = async () => {
      try {
        const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (!live) return;
        if ((coords.accuracy ?? 0) <= 50) {
          const p = [coords.latitude, coords.longitude], step = last.current ? km(last.current, p) : 0;
          if (!last.current || step > 0.008) { last.current = p;
            setRide(r => ({ ...r, km: r.km + step, route: [...r.route, p], max: Math.max(r.max, Math.round((coords.speed ?? 0) * 3.6)) })); }
        }
      } catch {}
      if (live) timer = setTimeout(tick, 4000);
    };
    tick();
    return () => { live = false; clearInterval(clock); clearTimeout(timer); };
  }, [on]);
  const toggle = async () => {
    if (on) return setOn(false);
    if ((await Location.requestForegroundPermissionsAsync()).granted) setOn(true); else notify('Location permission is needed.');
  };
  const finish = async () => {
    setOn(false);
    if (ride.km < 0.05) { setRide(zero); return notify('Ride too short to save.'); }
    const { error } = await supabase.from('rides').insert({ km: ride.km.toFixed(2), seconds: ride.seconds, max_kmh: ride.max, route: ride.route });
    if (error) return notify(error.message);
    setRide(zero); load();
  };
  const time = (s: number) => `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m ${s % 60}s`;
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Record a ride' }} />
      <View style={card}>
        <Text style={{ fontSize: 56, fontWeight: '900', textAlign: 'center' }}>{ride.km.toFixed(2)} km</Text>
        <Text style={{ textAlign: 'center', fontSize: 18 }}>{time(ride.seconds)}</Text>
        <Button title={on ? 'Pause' : ride.seconds ? 'Resume' : 'Start ride'} onPress={toggle} />
        {!!ride.seconds && <Button title="Finish and save" color="#161616" onPress={finish} />}
        <Text style={{ color: '#777', textAlign: 'center' }}>Keep this screen open while recording.</Text>
      </View>
      {past.map(r => <Text key={r.id} style={card}>{new Date(r.created_at).toLocaleDateString()} · {r.km} km · {time(r.seconds)} · top {r.max_kmh} km/h (only you)</Text>)}
    </ScrollView>
  );
}
