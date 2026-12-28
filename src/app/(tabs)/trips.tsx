import { useCallback, useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId, ask } from '../../lib/notify';
import { card } from '../../lib/ui';
import { C } from '../../lib/theme';
import { Text } from '../../components/Themed';
import Button from '../../components/Button';

const tabs = ['Upcoming', 'My trips', 'Invites', 'Past'] as const;
export default function Trips() {
  const [rows, setRows] = useState<any[]>([]), [me, setMe] = useState(''), [tab, setTab] = useState<typeof tabs[number]>('Upcoming');
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('trips').select('*,going,clubs(name),trip_members(user_id,accepted),profiles!trips_owner_fkey(username)').order('starts_at').limit(100);
    if (error) notify(error.message); else setRows(data);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const mine = (t: any) => t.trip_members.find((m: any) => m.user_id === me);
  const past = (t: any) => Date.parse(t.starts_at) < Date.now() - 86400000;
  const shown = rows.filter(t => tab === 'Past' ? past(t) : !past(t) && (tab === 'Upcoming' || (tab === 'My trips' ? t.owner === me || mine(t)?.accepted : mine(t) && !mine(t).accepted)));
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.code === '42501' ? 'Joining has closed or the trip is full.' : error.message); load(); };
  return (
    <FlatList showsVerticalScrollIndicator={false} data={tab === 'Past' ? [...shown].reverse() : shown} keyExtractor={t => t.id} refreshing={false} onRefresh={load}
      ListHeaderComponent={<View style={{ padding: 12, gap: 10 }}>
        <Button title="＋ Plan a trip" onPress={() => router.push('/trip/new')} />
        <View style={{ flexDirection: 'row', gap: 6 }}>{tabs.map(t => <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, padding: 10, borderRadius: 18, backgroundColor: t === tab ? '#e85d04' : C.chip }}>
          <Text style={{ textAlign: 'center', fontWeight: '800', color: t === tab ? '#fff' : C.text }}>{t}</Text></Pressable>)}</View></View>}
      ListEmptyComponent={<Text style={{ padding: 20, textAlign: 'center' }}>🏍️ No trips here yet.</Text>}
      renderItem={({ item: t }) => { const m = mine(t), days = Math.ceil((Date.parse(t.starts_at) - Date.now()) / 86400000); const open = Date.parse(t.deadline ?? t.starts_at) > Date.now() && !(t.max_riders && t.going >= t.max_riders);
        return <View style={[card, { padding: 0, overflow: 'hidden' }]}>
          <Pressable onPress={() => router.push(`/trip/${t.id}`)}>
            {t.cover ? <Image source={{ uri: t.cover }} style={{ width: '100%', height: 160 }} /> : <View style={{ height: 80, backgroundColor: '#1d2433', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 36 }}>🏍️🏍️🏍️</Text></View>}
            <View style={{ padding: 14, gap: 4 }}>
              <Text style={{ color: '#ff6a13', fontWeight: '900' }}>{new Date(t.starts_at).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{days > 0 ? ` · in ${days} day${days > 1 ? 's' : ''}` : ''}</Text>
              <Text style={{ fontSize: 20, fontWeight: '900' }}>{t.title}</Text>
              <Text style={{ color: C.muted }}>{[t.is_public ? '🌍 Public' : '🔒 Private', t.clubs?.name && `🏁 ${t.clubs.name}`, t.kind, t.pace, `by ${t.profiles?.username ?? 'Rider'}`].filter(Boolean).join(' · ')}</Text>
              <Text>👥 {t.going} going{t.max_riders ? ` of ${t.max_riders}` : ''} · {Number(t.fee) ? `KES ${t.fee}` : 'Free'}{t.deadline ? ` · join by ${new Date(t.deadline).toLocaleDateString()}` : ''}</Text></View></Pressable>
          {!past(t) && t.owner !== me && <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 8 }}>
            {!m ? (open ? <Button title="Join this ride" onPress={() => run(supabase.from('trip_members').insert({ trip_id: t.id, user_id: me, accepted: true }))} /> : <Text style={{ color: C.muted }}>Joining is closed.</Text>)
              : !m.accepted ? <><Button title="Accept invite" color="#1b7f3b" onPress={() => run(supabase.from('trip_members').update({ accepted: true }).match({ trip_id: t.id, user_id: me }))} />
                <Button title="Decline" color="#888" onPress={() => run(supabase.from('trip_members').delete().match({ trip_id: t.id, user_id: me }))} /></>
              : <Button title="✓ You are going · leave" color="#555" onPress={() => ask('Leave this trip?', () => run(supabase.from('trip_members').delete().match({ trip_id: t.id, user_id: me })))} />}</View>}
        </View>; }} />
  );
}
