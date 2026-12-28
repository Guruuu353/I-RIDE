import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { card } from '../lib/ui';
import { Text } from './Themed';
import Button from './Button';

export default function Privacy() {
  const [secret, setSecret] = useState(false), [asks, setAsks] = useState<any[]>([]);
  const load = useCallback(async () => {
    const id = await myId();
    const p = await supabase.from('profiles').select('is_private').eq('id', id).single();
    const a = await supabase.from('follows').select('follower,profiles!follows_follower_fkey(username)').eq('followed', id).eq('accepted', false);
    setSecret(!!p.data?.is_private); setAsks(a.data ?? []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.message); load(); };
  const toggle = async () => {
    const id = await myId();
    // going public approves everyone who was waiting
    if (secret) await supabase.from('follows').update({ accepted: true }).eq('followed', id).eq('accepted', false);
    run(supabase.from('profiles').update({ is_private: !secret }).eq('id', id));
  };
  return (
    <View style={card}>
      <Text style={{ fontWeight: '900' }}>{secret ? '🔒 Private account' : '🌍 Public account'}</Text>
      <Text>{secret ? 'Only followers you approve see your posts and stories.' : 'Signed-in riders can see your posts and stories.'}</Text>
      <Button title={secret ? 'Make public' : 'Make private'} color="#555" onPress={toggle} />
      {asks.map(a => <View key={a.follower} style={{ gap: 6 }}><Text>{a.profiles?.username ?? 'A rider'} wants to follow you</Text>
        <Button title="Approve" color="#1b7f3b" onPress={async () => run(supabase.from('follows').update({ accepted: true }).match({ follower: a.follower, followed: await myId() }))} />
        <Button title="Decline" color="#888" onPress={async () => run(supabase.from('follows').delete().match({ follower: a.follower, followed: await myId() }))} /></View>)}
    </View>
  );
}
