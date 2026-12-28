import { useCallback, useState } from 'react';
import { FlatList, View, Text } from 'react-native';
import Button from '../../components/Button';
import { Link, router, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';

export default function Trips() {
  const [trips, setTrips] = useState<any[]>([]), [me, setMe] = useState('');
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('trips').select('id,title,starts_at,owner,trip_members(user_id,accepted)').order('starts_at');
    if (error) notify(error.message); else setTrips(data);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const answer = async (trip: string, yes: boolean) => {
    const q = supabase.from('trip_members');
    const { error } = await (yes ? q.update({ accepted: true }) : q.delete()).match({ trip_id: trip, user_id: me });
    if (error) notify(error.message); else load();
  };
  return (
    <FlatList data={trips} keyExtractor={t => t.id}
      ListHeaderComponent={<View style={{ padding: 12 }}><Button title="Plan a trip" color="#e85d04" onPress={() => router.push('/trip/new')} /></View>}
      ListEmptyComponent={<Text style={{ padding: 16 }}>No trips yet.</Text>}
      renderItem={({ item }) => {
        const invited = item.owner !== me && !item.trip_members.find((m: any) => m.user_id === me)?.accepted;
        return <View style={{ padding: 16, borderTopWidth: 1, borderColor: '#ddd', gap: 8 }}>
          <Text style={{ fontWeight: '700' }}>{item.title}</Text>
          <Text>{new Date(item.starts_at).toLocaleString()}</Text>
          {invited ? <><Button title="Accept invite" color="#e85d04" onPress={() => answer(item.id, true)} />
            <Button title="Decline" color="#777" onPress={() => answer(item.id, false)} /></>
            : <Link href={`/trip/${item.id}`}>Open trip</Link>}
        </View>;
      }} />
  );
}
