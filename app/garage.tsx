import { useCallback, useEffect, useState } from 'react';
import { ScrollView, TextInput } from 'react-native';
import Button from '../components/Button';
import { Stack, Link } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { box, card } from '../lib/ui';

export default function Garage() {
  const [rows, setRows] = useState<any[]>([]), [make, setMake] = useState(''), [model, setModel] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('bikes').select('*');
    if (error) notify(error.message); else setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    if (!make.trim() || !model.trim()) return notify('Add the make and model.');
    const { error } = await supabase.from('bikes').insert({ make: make.trim(), model: model.trim() });
    if (error) return notify(error.message);
    setMake(''); setModel(''); load();
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Stack.Screen options={{ headerShown: true, title: 'My Garage' }} />
      {rows.map(b => <Link key={b.id} href={`/bike/${b.id}`} style={card}>{b.make} {b.model}</Link>)}
      <TextInput style={box} placeholder="Make" value={make} onChangeText={setMake} />
      <TextInput style={box} placeholder="Model" value={model} onChangeText={setModel} />
      <Button title="Add motorcycle" color="#e85d04" onPress={add} />
    </ScrollView>
  );
}
