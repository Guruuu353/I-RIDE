import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { uploadPhoto, put, isVideo } from '../lib/upload';
import { box, card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';
import Media from '../components/Media';
import VideoEditor from '../components/VideoEditor';

const tags = ['#ride', '#bodaboda', '#touring', '#sportbike', '#maintenance', '#safety', '#grouprides'];
const filters: [string, string][] = [['Vivid', 'saturate(1.5) contrast(1.1)'], ['Mono', 'grayscale(1)'], ['Vintage', 'sepia(0.6) contrast(1.05)'], ['Bright', 'brightness(1.2)'], ['Night', 'brightness(0.8) contrast(1.3)']];
export default function Create() {
  const [body, setBody] = useState(''), [list, setList] = useState<string[]>([]), [sel, setSel] = useState(0), [originals, setOriginals] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, any>>({});
  const media = list[sel] ?? '', original = originals[sel] ?? '';
  const setMedia = (u: string) => setList(l => l.map((x, i) => (i === sel ? u : x)));
  const [story, setStory] = useState(false), [busy, setBusy] = useState(''), [drafts, setDrafts] = useState<any[]>([]), [key, setKey] = useState('');
  useEffect(() => { (async () => { const k = 'drafts:' + (await myId()); setKey(k); setDrafts(JSON.parse((await AsyncStorage.getItem(k)) ?? '[]')); })(); }, []);
  const keep = async (list: any[]) => { setDrafts(list); await AsyncStorage.setItem(key, JSON.stringify(list)); };
  const add = async (camera: boolean, film = false) => { setBusy('Uploading…'); const u = await uploadPhoto(!camera || film, camera, film); if (u) { setSel(list.length); setList(l => [...l, u]); setOriginals(o => [...o, u]); } setBusy(''); };
  const edit = async (kind: 'rotate' | 'square') => {
    setBusy('Editing…');
    try {
      const info = await manipulateAsync(media, []);
      const side = Math.min(info.width, info.height);
      const out = await manipulateAsync(info.uri, [kind === 'rotate' ? { rotate: 90 } : { crop: { originX: (info.width - side) / 2, originY: (info.height - side) / 2, width: side, height: side } }], { compress: 0.8, format: SaveFormat.JPEG });
      const u = await put(out.uri, 'image/jpeg'); if (u) setMedia(u);
    } catch { notify('Could not edit this photo.'); }
    setBusy('');
  };
  // browser only: draws the photo on a canvas with the chosen filter
  const filter = (css: string) => {
    setBusy('Applying filter…');
    const img = new window.Image(); img.crossOrigin = 'anonymous';
    img.onload = async () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d')!; x.filter = css; x.drawImage(img, 0, 0);
      const u = await put(c.toDataURL('image/jpeg', 0.85), 'image/jpeg'); if (u) setMedia(u); setBusy(''); };
    img.onerror = () => { setBusy(''); notify('Could not load the photo.'); };
    img.src = media;
  };
  const reset = () => { setBody(''); setList([]); setOriginals([]); setSel(0); setStory(false); setEdits({}); };
  const save = async () => { if (!body.trim() && !media) return notify('Nothing to save yet.'); await keep([{ id: Date.now(), body, media, list, edits }, ...drafts]); reset(); };
  const post = async () => {
    if (!body.trim() && !media) return notify('Write something or add a photo or video.');
    setBusy('Posting…');
    const { error } = await supabase.from('posts').insert({ body: body.trim(), media: list, edits });
    if (!error && story) for (const m of list.filter(x => !isVideo(x))) await supabase.from('stories').insert({ media: m });
    setBusy(''); if (error) return notify(error.message);
    reset(); router.replace('/');
  };
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Create' }} />
      <View style={card}>
        <Text style={{ fontSize: 22, fontWeight: '900' }}>Share your ride</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>{([['camera', 'Photo', '#ff6a13', () => add(true)], ['videocam', 'Video', '#e5202e', () => add(true, true)], ['images', 'Gallery', '#3b82f6', () => add(false)]] as const).map(([icon, label, color, press]) =>
          <Pressable key={label} disabled={list.length >= 6 || !!busy} onPress={press} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 18, borderRadius: 18, backgroundColor: color + '22', opacity: list.length >= 6 ? 0.4 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <Ionicons name={icon} size={30} color={color} /><Text style={{ fontWeight: '800' }}>{label}</Text></Pressable>)}</View>
        <Text style={{ color: C.muted }}>Up to 6 photos or videos. Camera videos are 20 seconds.</Text>
        {list.length > 1 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{list.map((u, i) => <Button key={u} title={`${isVideo(u) ? '🎥' : '🖼'} ${i + 1}`} color={i === sel ? '#e85d04' : '#555'} onPress={() => setSel(i)} />)}</View>}
        {!!media && <Media uri={media} edit={edits[media]} active />}
        {!!media && isVideo(media) && <VideoEditor edit={edits[media] ?? {}} set={e => setEdits(o => ({ ...o, [media]: e }))} />}
        {!!media && <Text style={{ color: '#e5484d' }} onPress={() => { setList(l => l.filter((_, i) => i !== sel)); setOriginals(o => o.filter((_, i) => i !== sel)); setSel(0); }}>Remove this one ({list.length}/6)</Text>}
        {!!busy && <Text style={{ fontWeight: '800' }}>{busy}</Text>}
        {!!media && !isVideo(media) && <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Button title="⟳ Rotate" color="#555" onPress={() => edit('rotate')} /><Button title="◻ Square" color="#555" onPress={() => edit('square')} />
          {Platform.OS === 'web' && filters.map(([n, css]) => <Button key={n} title={n} color="#555" onPress={() => filter(css)} />)}
          {media !== original && <Button title="Undo edits" color="#c00" onPress={() => setMedia(original)} />}
        </ScrollView>}
        <TextInput style={box} multiline maxLength={3000} placeholder="Tell the story. How did you do it?" value={body} onChangeText={setBody} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tags.map(t => <Pressable key={t} onPress={() => !body.includes(t) && setBody(`${body} ${t}`.trim())}
          style={{ backgroundColor: C.chip, borderRadius: 14, padding: 8 }}><Text>{t}</Text></Pressable>)}</View>
        {!!media && !isVideo(media) && <Text onPress={() => setStory(!story)}>{story ? '☑' : '☐'} Also add to my story</Text>}
        <Button title="Post" disabled={!!busy} onPress={post} />
        <Button title="Save as draft" color="#555" onPress={save} />
      </View>
      {!!drafts.length && <Text style={{ fontWeight: '900', padding: 12 }}>Drafts on this device</Text>}
      {drafts.map(d => <View key={d.id} style={card}><Text numberOfLines={2}>{d.body || (isVideo(d.media) ? 'Video' : 'Photo')}</Text>
        <Button title="Continue editing" color="#555" onPress={() => { const l: string[] = d.list ?? (d.media ? [d.media] : []); setBody(d.body); setList(l); setOriginals(l); setSel(0); setEdits(d.edits ?? {}); keep(drafts.filter(x => x.id !== d.id)); }} />
        <Text style={{ color: '#e5484d' }} onPress={() => keep(drafts.filter(x => x.id !== d.id))}>Delete draft</Text></View>)}
    </ScrollView>
  );
}
