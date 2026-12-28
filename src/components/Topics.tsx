import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { uploadPhoto } from '../lib/upload';
import { box, card } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from './Themed';
import Button from './Button';
import Media from './Media';

export const cats = ['How I did it', 'Maintenance', 'Safety', 'Touring', 'Gear', 'Roads', 'General'];
export const Chip = ({ label, on, press }: { label: string; on: boolean; press: () => void }) =>
  <Pressable onPress={press} style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20, backgroundColor: on ? '#e85d04' : C.chip }}><Text style={{ fontWeight: '800', color: on ? '#fff' : C.text }}>{label}</Text></Pressable>;

export function Composer({ club, onDone }: { club?: string; onDone: () => void }) {
  const [open, setOpen] = useState(false), [cat, setCat] = useState(cats[0]), [title, setTitle] = useState(''), [body, setBody] = useState(''), [media, setMedia] = useState(''), [busy, setBusy] = useState(false);
  if (!open) return <View style={{ padding: 12 }}><Button title="+ Share how you did it, or ask" onPress={() => setOpen(true)} /></View>;
  const post = async () => {
    if (!title.trim() || !body.trim()) return notify('Add a title and tell the story.');
    setBusy(true);
    const { error } = await supabase.from('topics').insert({ club_id: club ?? null, category: cat, title: title.trim(), body: body.trim(), media: media || null });
    setBusy(false); if (error) return notify(error.message);
    setTitle(''); setBody(''); setMedia(''); setOpen(false); onDone();
  };
  return (
    <View style={card}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{cats.map(c => <Chip key={c} label={c} on={c === cat} press={() => setCat(c)} />)}</View>
      <TextInput style={box} placeholder="Title" maxLength={150} value={title} onChangeText={setTitle} />
      <TextInput style={box} placeholder="Steps, tips or your question" multiline maxLength={3000} value={body} onChangeText={setBody} />
      {!!media && <Media uri={media} />}
      <Button title="📷 Add photo or video" color="#555" onPress={async () => { const u = await uploadPhoto(true); if (u) setMedia(u); }} />
      <Button title="Publish" disabled={busy} onPress={post} />
      <Button title="Cancel" color="#888" onPress={() => setOpen(false)} />
    </View>
  );
}
export const TopicCard = ({ t }: { t: any }) => (
  <Pressable onPress={() => router.push(`/topic/${t.id}`)} style={card}>
    <Text style={{ color: '#ff6a13', fontWeight: '800' }}>{t.category.toUpperCase()}</Text>
    <Text style={{ fontWeight: '900', fontSize: 20 }}>{t.title}</Text>
    {!!t.media && <View pointerEvents="none"><Media uri={t.media} /></View>}
    <Text numberOfLines={3} style={{ fontSize: 15 }}>{t.body}</Text>
    <Text style={{ color: C.muted }}>{t.profiles?.username ?? 'Rider'} · 💬 {t.replies[0]?.count ?? 0}</Text>
  </Pressable>
);
export const topicFields = 'id,title,body,media,category,profiles!topics_author_fkey(username),replies(count)';
