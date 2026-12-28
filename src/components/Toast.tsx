import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { listeners } from '../lib/notify';

export default function Toast() {
  const [m, setM] = useState('');
  useEffect(() => { let t: any; const show = (x: string) => { setM(x); clearTimeout(t); t = setTimeout(() => setM(''), 3500); };
    listeners.add(show); return () => { listeners.delete(show); clearTimeout(t); }; }, []);
  if (!m) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 90, alignItems: 'center' }}>
    <Text style={{ backgroundColor: '#20283a', color: '#fff', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 24, fontWeight: '700', overflow: 'hidden' }}>{m}</Text></View>;
}
