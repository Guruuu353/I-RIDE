import { Text, TextInput, Link } from '../../components/Themed';
import { useEffect, useState } from 'react';
import { ScrollView, View, Image , Pressable } from 'react-native';
import Button from '../../components/Button';

import Menu from '../../components/Menu';
import Form from '../../components/Form';
import { uploadPhoto } from '../../lib/upload';
import Privacy from '../../components/Privacy';
import Activity from '../../components/Activity';
import { router } from 'expo-router';
import { dark, toggleTheme } from '../../lib/theme';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';

export default function Profile() {
  const [editing, setEditing] = useState(false);
  const [admin, setAdmin] = useState(false), [me, setMe] = useState(''), [profile, setProfile] = useState<any>(null);
  const [find, setFind] = useState(''), [found, setFound] = useState<any[]>([]);
  useEffect(() => { (async () => {
    const id = await myId(); setMe(id);
    const { data, error } = await supabase.from('profiles').select('username,full_name,town,style,years,bio,avatar_url,is_admin').eq('id', id).single();
    if (error) return notify(error.message);
    const { is_admin, ...rest } = data; setAdmin(is_admin); setProfile(rest);
  })(); }, []);
  const search = async () => {
    const { data, error } = await supabase.from('profiles').select('id,username').ilike('username', `%${find.trim()}%`).limit(20);
    if (error) notify(error.message); else setFound(data);
  };
  const box = { borderWidth: 1, borderColor: '#999', borderRadius: 10, padding: 12 };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable accessibilityLabel="Change profile photo" onPress={async () => { const url = await uploadPhoto(); if (!url) return; const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', me); if (error) notify(error.message); else setProfile({ ...profile, avatar_url: url }); }}
          style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: '#e85d04', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {profile?.avatar_url ? <Image source={{ uri: profile.avatar_url }} style={{ width: 76, height: 76 }} /> : <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900' }}>{(profile?.username ?? '?')[0].toUpperCase()}</Text>}</Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => router.push(`/rider/${me}`)}><Text style={{ fontSize: 20, fontWeight: '900' }}>{profile?.full_name || profile?.username || 'Rider'}</Text><Text>@{profile?.username ?? ''} · view profile ›</Text></Pressable>
        <Pressable accessibilityLabel="Settings" onPress={() => router.push('/settings')}><Text style={{ fontSize: 28 }}>⚙️</Text></Pressable>
      </View>
      <Button title={editing ? 'Close editor' : '✎ Edit profile'} color="#555" onPress={() => setEditing(!editing)} />
      {editing && profile && <Form submit="Save profile" initial={Object.fromEntries(Object.entries(profile).map(([k, v]) => [k, String(v ?? '')]))}
        fields={[{ key: 'username', label: 'Username', pattern: /^[A-Za-z0-9_]{3,20}$/, hint: 'Use 3 to 20 letters, numbers or _.' },
          { key: 'full_name', label: 'Full name' }, { key: 'town', label: 'Town or area' }, { key: 'style', label: 'Riding styles', optional: true, multi: true, options: ['Boda', 'Daily commute', 'Touring', 'Sport', 'Off-road', 'Hobby'] },
          { key: 'years', label: 'Years riding', number: true, pattern: /^([0-9]|[1-6][0-9]|70)$/, hint: 'Enter a whole number from 0 to 70.' },
          { key: 'bio', label: 'About you', optional: true, multiline: true }]}
        onSubmit={async v => { const { error } = await supabase.from('profiles').update({ username: v.username.toLowerCase(), full_name: v.full_name,
          town: v.town, style: v.style, years: Number(v.years), bio: v.bio }).eq('id', me);
          if (error) return error.code === '23505' ? 'That username is taken.' : error.message; }} />}
      <Activity />
      <Menu />
    </ScrollView>
  );
}
