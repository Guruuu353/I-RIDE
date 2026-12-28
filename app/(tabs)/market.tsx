import { useCallback, useState } from 'react';
import { FlatList, View, Text, TextInput } from 'react-native';
import Button from '../../components/Button';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { notify, myId } from '../../lib/notify';
import { box, card, call } from '../../lib/ui';

const empty = { title: '', category: '', price: '', phone: '' };
export default function Market() {
  const [rows, setRows] = useState<any[]>([]), [me, setMe] = useState(''), [q, setQ] = useState('');
  const [form, setForm] = useState(empty), [selling, setSelling] = useState(false);
  const load = useCallback(async () => {
    setMe(await myId());
    const { data, error } = await supabase.from('listings').select('*').eq('sold', false).order('created_at', { ascending: false }).limit(100);
    if (error) notify(error.message); else setRows(data);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const save = async () => {
    const price = Number(form.price);
    if (!form.title.trim() || !form.category.trim() || !form.phone.trim() || !form.price || !(price >= 0)) return notify('Fill in every field.');
    const { error } = await supabase.from('listings').insert({ ...form, price });
    if (error) return notify(error.message);
    setForm(empty); setSelling(false); load();
  };
  const sold = async (id: string) => { const { error } = await supabase.from('listings').update({ sold: true }).eq('id', id); if (error) notify(error.message); load(); };
  const report = async (id: string) => {
    const { error } = await supabase.from('reports').insert({ target_type: 'listing', target_id: id, reason: 'Suspicious listing' });
    notify(error ? error.message : 'Reported. An admin will check it.');
  };
  const shown = rows.filter(l => `${l.title} ${l.category}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <FlatList data={shown} keyExtractor={l => l.id}
      ListHeaderComponent={<View style={{ padding: 12, gap: 8 }}>
        <TextInput style={box} placeholder="Search bikes, helmets, parts" value={q} onChangeText={setQ} />
        <Button title={selling ? 'Cancel' : 'Sell something'} color="#444" onPress={() => setSelling(!selling)} />
        {selling && <>
          {(Object.keys(empty) as (keyof typeof empty)[]).map(k => <TextInput key={k} style={box}
            placeholder={{ title: 'What are you selling?', category: 'Category', price: 'Price (KES)', phone: 'Phone buyers can call' }[k]}
            keyboardType={k === 'price' || k === 'phone' ? 'phone-pad' : 'default'} value={form[k]} onChangeText={v => setForm({ ...form, [k]: v })} />)}
          <Button title="Publish" color="#e85d04" onPress={save} />
        </>}
      </View>}
      ListEmptyComponent={<Text style={{ padding: 16 }}>No listings yet.</Text>}
      renderItem={({ item }) => <View style={card}>
        <Text style={{ fontWeight: '700' }}>{item.title}</Text>
        <Text>{item.category} · {item.currency} {Number(item.price).toLocaleString()}</Text>
        {item.seller === me ? <Button title="Mark sold" color="#777" onPress={() => sold(item.id)} /> : <>
          <Button title="Call seller" color="#e85d04" onPress={() => call(item.phone)} />
          <Text style={{ color: '#c00' }} onPress={() => report(item.id)}>Report</Text>
        </>}
      </View>} />
  );
}
