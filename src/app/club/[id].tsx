import { useCallback, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';
import { uploadPhoto } from '../../lib/upload';
import { card } from '../../lib/ui';
import { Text } from '../../components/Themed';
import Button from '../../components/Button';
import { Chip, Composer, TopicCard, topicFields } from '../../components/Topics';

export default function Club() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [club, setClub] = useState<any>(null), [members, setMembers] = useState<any[]>([]), [posts, setPosts] = useState<any[]>([]);
  const [me, setMe] = useState(''), [tab, setTab] = useState<'Posts' | 'Members'>('Posts');
  const load = useCallback(async () => {
    setMe(await myId());
    const [c, m, t] = await Promise.all([supabase.from('clubs').select('*').eq('id', id).maybeSingle(),
      supabase.from('club_members').select('user_id,profiles!club_members_user_id_fkey(username,avatar_url)').eq('club_id', id),
      supabase.from('topics').select(topicFields).eq('club_id', id).order('created_at', { ascending: false }).limit(50)]);
    setClub(c.data); setMembers(m.data ?? []); setPosts(t.data ?? []);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const run = async (q: PromiseLike<{ error: any }>) => { const { error } = await q; if (error) notify(error.message); load(); };
  const joined = members.some(m => m.user_id === me);
  if (!club) return null;
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
      <Stack.Screen options={{ headerShown: true, title: club.name }} />
      {club.cover ? <Image source={{ uri: club.cover }} style={{ width: '100%', height: 200 }} /> : <View style={{ height: 120, backgroundColor: '#e85d04' }} />}
      <View style={card}><Text style={{ fontSize: 24, fontWeight: '900' }}>{club.name}</Text><Text>{[club.category, club.town, club.schedule].filter(Boolean).join(' · ')}</Text><Text>{club.about}</Text>{!!club.rules && <Text>📋 Rules: {club.rules}</Text>}
        <Button title={joined ? 'Leave club' : 'Join club'} color={joined ? '#888' : '#e85d04'} onPress={() => run(joined
          ? supabase.from('club_members').delete().match({ club_id: id, user_id: me }) : supabase.from('club_members').insert({ club_id: id }))} />
        {club.owner === me && <Button title="Change cover photo" color="#555" onPress={async () => { const u = await uploadPhoto(); if (u) run(supabase.from('clubs').update({ cover: u }).eq('id', id)); }} />}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 12 }}>
        <Chip label="Posts" on={tab === 'Posts'} press={() => setTab('Posts')} /><Chip label={`Members ${members.length}`} on={tab === 'Members'} press={() => setTab('Members')} /></View>
      {tab === 'Members' ? members.map(m => <View key={m.user_id} style={[card, { flexDirection: 'row', alignItems: 'center' }]}>
          {!!m.profiles?.avatar_url && <Image source={{ uri: m.profiles.avatar_url }} style={{ width: 40, height: 40, borderRadius: 20 }} />}
          <Text style={{ fontWeight: '800' }} onPress={() => router.push(`/rider/${m.user_id}`)}>{m.profiles?.username ?? 'Rider'}{club.owner === m.user_id ? ' · owner' : ''}</Text></View>)
        : joined ? <><Composer club={id} onDone={load} />{posts.map(t => <TopicCard key={t.id} t={t} />)}</>
        : <Text style={card}>Join the club to see and share its posts.</Text>}
    </ScrollView>
  );
}
