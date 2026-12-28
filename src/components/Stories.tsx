import Toast from './Toast';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { notify, myId, ask } from '../lib/notify';
import { uploadPhoto } from '../lib/upload';
import { C } from '../lib/theme';
import Button from './Button';
import { Text, TextInput } from './Themed';

type Group = { user: string; name: string; items: any[] };
const ring = { width: 68, height: 68, borderRadius: 34, borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } as const;
function Ring({ items, seen }: { items: any[]; seen: string[] }) {
  const length = 2 * Math.PI * 32, part = length / items.length, gap = items.length > 1 ? 5 : 0;
  return <Svg width={68} height={68} style={{ position: 'absolute' }}>{items.map((s, i) => <Circle key={s.id} cx={34} cy={34} r={32} fill="none" strokeWidth={3}
    stroke={seen.includes(s.id) ? '#8d97aa' : '#ff6a13'} strokeDasharray={`${part - gap} ${length - part + gap}`} strokeDashoffset={-i * part} rotation={-90} origin="34, 34" />)}</Svg>;
}
export default function Stories() {
  const inset = useSafeAreaInsets();
  const [groups, setGroups] = useState<Group[]>([]), [seen, setSeen] = useState<string[]>([]);
  const [at, setAt] = useState<{ g: number; i: number } | null>(null), bar = useRef(new Animated.Value(0)).current;
  const [paused, setPaused] = useState(false), done = useRef(0), held = useRef(0);
  const press = { onPressIn: () => { held.current = Date.now(); setPaused(true); } };
  const lift = (by: number) => () => { setPaused(false); if (Date.now() - held.current < 250) move(by); };
  const load = useCallback(async () => {
    setSeen(JSON.parse((await AsyncStorage.getItem('seen:' + (await myId()))) ?? '[]'));
    const { data } = await supabase.from('stories').select('*,profiles!stories_user_id_fkey(username)').gt('created_at', new Date(Date.now() - 86400000).toISOString()).order('created_at').limit(100);
    const by = new Map<string, Group>();
    (data ?? []).forEach((s: any) => { if (!by.has(s.user_id)) by.set(s.user_id, { user: s.user_id, name: s.profiles?.username ?? 'Rider', items: [] }); by.get(s.user_id)!.items.push(s); });
    setGroups([...by.values()]);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const open = (g: number) => { const i = groups[g].items.findIndex(s => !seen.includes(s.id)); setAt({ g, i: Math.max(0, i) }); };
  // forward: next story, then the next rider, then close
  const move = (by: number) => setAt(a => { if (!a) return a; const i = a.i + by;
    if (i >= 0 && i < groups[a.g].items.length) return { g: a.g, i };
    const g = a.g + by; return g >= 0 && g < groups.length ? { g, i: 0 } : null; });
  const current = at ? groups[at.g]?.items[at.i] : null;
  useEffect(() => {
    if (!current) return;
    setSeen(old => { const next = old.includes(current.id) ? old : [...old, current.id].slice(-300); myId().then(u => AsyncStorage.setItem('seen:' + u, JSON.stringify(next))); return next; });
    bar.setValue(0); done.current = 0;
  }, [current?.id]);
  useEffect(() => {
    if (!current || paused) return;
    const run = Animated.timing(bar, { toValue: 1, duration: 5000 * (1 - done.current), useNativeDriver: false });
    run.start(({ finished }) => { if (finished) move(1); });
    return () => { bar.stopAnimation(v => { done.current = v; }); };
  }, [current?.id, paused]);
  const [draft, setDraft] = useState(''), [caption, setCaption] = useState(''), [reply, setReply] = useState(''), [me, setMe] = useState('');
  useEffect(() => { myId().then(setMe); }, []);
  const add = async () => { const u = await uploadPhoto(); if (u) setDraft(u); };
  const publish = async () => { const { error } = await supabase.from('stories').insert({ media: draft, caption: caption.trim() || null }); if (error) return notify(error.message); setDraft(''); setCaption(''); load(); };
  const send = async (text: string) => { if (!text.trim() || !current) return;
    const { error } = await supabase.from('messages').insert({ recipient: current.user_id, body: `Replied to your story: ${text.trim()}` });
    setReply(''); setPaused(false); notify(error ? error.message : 'Reply sent.'); };
  const remove = () => ask('Delete this story?', async () => { await supabase.from('stories').delete().eq('id', current!.id); setAt(null); load(); });
  return (
    <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, padding: 12 }}>
      <Pressable onPress={add} style={{ alignItems: 'center' }}><View style={[ring, { borderColor: C.line, backgroundColor: C.card }]}><Text style={{ fontSize: 30 }}>+</Text></View><Text>Your story</Text></Pressable>
      {groups.map((g, n) => <Pressable key={g.user} onPress={() => open(n)} style={{ alignItems: 'center' }}>
        <View style={{ width: 68, height: 68, alignItems: 'center', justifyContent: 'center' }}><Image source={{ uri: g.items[g.items.length - 1].media }} style={{ width: 56, height: 56, borderRadius: 28 }} /><Ring items={g.items} seen={seen} /></View>
        <Text numberOfLines={1} style={{ maxWidth: 72 }}>{g.name}</Text></Pressable>)}
      <Modal visible={!!draft} transparent onRequestClose={() => setDraft('')}>
        <View style={{ flex: 1, backgroundColor: '#000', padding: 16, gap: 10, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <View style={{ flex: 1 }}><Image source={{ uri: draft }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
            {!!caption && <Text style={{ position: 'absolute', bottom: 16, alignSelf: 'center', color: '#fff', backgroundColor: '#000a', padding: 8, fontSize: 18 }}>{caption}</Text>}</View>
          <TextInput placeholder="Add text to your story" maxLength={200} value={caption} onChangeText={setCaption} style={{ color: '#fff', borderWidth: 1, borderColor: '#555', borderRadius: 12, padding: 12 }} />
          <Button title="Share story" onPress={publish} /><Button title="Cancel" color="#555" onPress={() => setDraft('')} />
        </View>
      </Modal>
      <Modal visible={!!current} transparent animationType="fade" onRequestClose={() => setAt(null)}>
        {current && <View style={{ flex: 1, backgroundColor: '#000', paddingTop: 8 + inset.top, paddingBottom: inset.bottom, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 8 }}>{groups[at!.g].items.map((s, i) => <View key={s.id} style={{ flex: 1, height: 3, backgroundColor: '#fff4', overflow: 'hidden' }}>
            <Animated.View style={{ height: 3, backgroundColor: '#fff', width: i < at!.i ? '100%' : i > at!.i ? '0%' : bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /></View>)}</View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 12 }}><Text style={{ color: '#fff', fontWeight: '800' }}>{groups[at!.g].name}</Text>
            <Text style={{ color: '#fff', fontSize: 20 }} onPress={() => setAt(null)}>✕</Text></View>
          <View style={{ flex: 1 }}><Image source={{ uri: current.media }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
            <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' }}><Pressable style={{ flex: 1 }} {...press} onPressOut={lift(-1)} accessibilityLabel="Previous story" /><Pressable style={{ flex: 2 }} {...press} onPressOut={lift(1)} accessibilityLabel="Next story" /></View>
            {!!current.caption && <Text pointerEvents="none" style={{ position: 'absolute', bottom: 16, alignSelf: 'center', color: '#fff', backgroundColor: '#000a', padding: 8, fontSize: 18 }}>{current.caption}</Text>}
          </View>
          {current.user_id === me ? <Text onPress={remove} style={{ color: '#ff6b6b', padding: 16, textAlign: 'center' }}>Delete story</Text> : <View style={{ padding: 10, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>{['❤️', '🔥', '👏', '😂', '🏍️'].map(e => <Text key={e} style={{ fontSize: 28 }} onPress={() => send(e)}>{e}</Text>)}</View>
            <TextInput placeholder="Reply…" value={reply} onChangeText={setReply} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onSubmitEditing={() => send(reply)} returnKeyType="send"
              style={{ color: '#fff', borderWidth: 1, borderColor: '#555', borderRadius: 20, padding: 12 }} /></View>}
        </View>}
        <Toast />
      </Modal>
    </ScrollView>
  );
}
