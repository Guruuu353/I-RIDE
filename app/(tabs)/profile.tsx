import { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput } from 'react-native';
import Button from '../../components/Button';
import { Link } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';

export default function Profile() {
  const [admin, setAdmin] = useState(false), [me, setMe] = useState(''), [username, setUsername] = useState(''), [bio, setBio] = useState('');
  const [find, setFind] = useState(''), [found, setFound] = useState<any[]>([]);
  useEffect(() => { (async () => {
    const id = await myId(); setMe(id);
    const { data } = await supabase.from('profiles').select('username,bio,is_admin').eq('id', id).single(); setAdmin(!!data?.is_admin);
    setUsername(data?.username ?? ''); setBio(data?.bio ?? '');
  })(); }, []);
  const save = async () => {
    const { error } = await supabase.from('profiles').update({ username: username.trim().toLowerCase(), bio }).eq('id', me);
    notify(!error ? 'Saved' : error.code === '23505' ? 'That username is taken.' : error.code === '23514' ? 'Use 3–20 letters, numbers or _.' : error.message);
  };
  const search = async () => {
    const { data, error } = await supabase.from('profiles').select('id,username').ilike('username', `%${find.trim()}%`).limit(20);
    if (error) notify(error.message); else setFound(data);
  };
  const box = { borderWidth: 1, borderColor: '#999', borderRadius: 10, padding: 12 };
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
      <TextInput style={box} placeholder="Username" autoCapitalize="none" value={username} onChangeText={setUsername} />
      <TextInput style={box} placeholder="About you and your bike" multiline value={bio} onChangeText={setBio} />
      <Button title="Save profile" color="#e85d04" onPress={save} />
      {me ? <Link href={`/rider/${me}`}>View my public profile</Link> : null}
      <TextInput style={box} placeholder="Find riders by username" autoCapitalize="none" value={find} onChangeText={setFind} onSubmitEditing={search} />
      <Button title="Search" color="#444" onPress={search} />
      {found.map(r => <Link key={r.id} href={`/rider/${r.id}`}>{r.username ?? 'Rider'}</Link>)}
      <Link href="/garage">My Garage</Link>
      <Link href="/support">Help and support</Link>
      <Link href="/plans">Plans and payments</Link>
      {admin && <Link href="/admin">Admin panel</Link>}
      <Text onPress={() => supabase.auth.signOut()} style={{ color: '#c00', marginTop: 16 }}>Sign out</Text>
    </ScrollView>
  );
}
