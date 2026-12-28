import { useCallback, useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import Button from '../../components/Button';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';

export default function Rider() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [p, setP] = useState<any>(null), [confirm, setConfirm] = useState(false);
  const load = useCallback(async () => {
    const me = await myId();
    const f = () => supabase.from('follows').select('*', { count: 'exact', head: true });
    const [profile, followers, following, mine] = await Promise.all([
      supabase.from('profiles').select('username,bio').eq('id', id).maybeSingle(),
      f().eq('followed', id), f().eq('follower', id), f().eq('followed', id).eq('follower', me),
    ]);
    setP({ ...profile.data, followers: followers.count ?? 0, following: following.count ?? 0, followed: !!mine.count, self: me === id });
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const toggle = async () => {
    const me = await myId(), q = supabase.from('follows');
    const { error } = await (p.followed ? q.delete().match({ follower: me, followed: id }) : q.insert({ follower: me, followed: id }));
    if (error) notify(error.message); else load();
  };
  const block = async () => {
    if (!confirm) return setConfirm(true);
    const { error } = await supabase.from('blocks').insert({ blocker: await myId(), blocked: id });
    if (error) notify(error.message); else router.replace('/');
  };
  return (
    <View style={{ padding: 20, gap: 12 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Rider' }} />
      {p && <>
        <Text style={{ fontSize: 24, fontWeight: '800' }}>{p.username ?? 'Rider'}</Text>
        <Text>{p.bio}</Text>
        <Text>{p.followers} followers · {p.following} following</Text>
        {!p.self && <>
          <Button title={p.followed ? 'Unfollow' : 'Follow'} color="#e85d04" onPress={toggle} />
          <Button title={confirm ? 'Tap again to block' : 'Block'} color="#777" onPress={block} />
        </>}
      </>}
    </View>
  );
}
