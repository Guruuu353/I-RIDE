import InlineComments from './InlineComments';
import { useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Share, Image, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { notify, ask } from '../lib/notify';
import { C } from '../lib/theme';
import { box } from '../lib/ui';
import { Text, TextInput } from './Themed';
import Media from './Media';
import Button from './Button';

const native = Platform.OS !== 'web';
const ago = (d: string) => { const m = Math.max(0, (Date.now() - Date.parse(d)) / 60000);
  return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`; };

export default function PostCard({ p, me, following, onFollow, onGone, active, pending }: { pending?: boolean; active?: boolean; p: any; me: string; following: boolean; onFollow: () => void; onGone: () => void }) {
  const [mine, setMine] = useState<string>(p.likes.find((l: any) => l.user_id === me)?.emoji ?? '');
  const [talk, setTalk] = useState(false), [body, setBody] = useState<string>(p.body ?? ''), [editing, setEditing] = useState<string | null>(null);
  const [width, setWidth] = useState(0), [page, setPage] = useState(0);
  const pop = useRef(new Animated.Value(1)).current, tapped = useRef(0);
  const others = p.likes.filter((l: any) => l.user_id !== me);
  const name = p.profiles?.username ?? 'Rider', media: string[] = p.media ?? [];
  const react = async (emoji: string) => {
    const before = mine; setMine(emoji);
    pop.setValue(1.6); Animated.spring(pop, { toValue: 1, friction: 3, useNativeDriver: native }).start();
    const q = supabase.from('likes');
    const { error } = await (!emoji ? q.delete().match({ post_id: p.id, user_id: me }) : before ? q.update({ emoji }).match({ post_id: p.id, user_id: me }) : q.insert({ post_id: p.id, emoji }));
    if (error) { setMine(before); notify(error.message); }
  };
  const timer = useRef<any>(null);
  const tap = () => { clearTimeout(timer.current); if (Date.now() - tapped.current < 300) { if (!mine) react('❤️'); } else timer.current = setTimeout(() => router.push(`/view/${p.id}`), 300); tapped.current = Date.now(); };
  const share = async () => {
    const message = `${name} on I RIDE: ${body}`;
    if (native) return Share.share({ message });
    if (navigator.share) return navigator.share({ text: message }).catch(() => {});
    await navigator.clipboard.writeText(message); notify('Copied. Paste it anywhere.');
  };
  const save = async () => { const { error } = await supabase.from('posts').update({ body: editing!.trim() }).eq('id', p.id); if (error) return notify(error.message); setBody(editing!.trim()); setEditing(null); };
  const remove = () => ask('Delete this post?', async () => { const { error } = await supabase.from('posts').delete().eq('id', p.id); if (error) notify(error.message); else onGone(); });
  const report = () => ask('Report this post?', async () => { const { error } = await supabase.from('reports').insert({ target_type: 'post', target_id: p.id, reason: `Post: ${(body || 'media').slice(0, 80)}` }); notify(error ? error.message : 'Reported.'); });
  const icon = (n: any, label: string, press: () => void, color = C.text) => <Pressable onPress={press} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', padding: 6 }}><Ionicons name={n} size={26} color={color} />{!!label && <Text style={{ fontWeight: '700' }}>{label}</Text>}</Pressable>;
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ backgroundColor: C.card, marginVertical: 6, borderRadius: 20, overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 }}>
        <Pressable onPress={() => router.push(`/rider/${p.author}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#e85d04', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {p.profiles?.avatar_url ? <Image source={{ uri: p.profiles.avatar_url }} style={{ width: 42, height: 42 }} /> : <Text style={{ fontWeight: '900' }}>{name[0].toUpperCase()}</Text>}</View>
          <View><Text style={{ fontWeight: '900', fontSize: 17 }}>{name}</Text><Text style={{ color: C.muted }}>{ago(p.created_at)}</Text></View></Pressable>
        {p.author === me ? <View style={{ flexDirection: 'row' }}>{icon('create-outline', '', () => setEditing(body), C.muted)}{icon('trash-outline', '', remove, '#e5484d')}</View>
          : <Pressable onPress={onFollow} style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, backgroundColor: following ? C.chip : '#e85d04' }}><Text style={{ fontWeight: '800', color: following ? C.text : '#fff' }}>{pending ? 'Requested' : following ? 'Following' : 'Follow'}</Text></Pressable>}
      </View>
      {!!media.length && width > 0 && <ScrollView showsVerticalScrollIndicator={false} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={100} onScroll={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {media.map((u, i) => <Pressable key={u} onPress={tap} style={{ width }}><Media uri={u} edit={p.edits?.[u]} active={active && i === page} /></Pressable>)}
        {p.author !== me && <View style={{ width, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          {!!p.profiles?.avatar_url && <Image source={{ uri: p.profiles.avatar_url }} style={{ width: 96, height: 96, borderRadius: 48 }} />}<Text style={{ fontSize: 22, fontWeight: '900' }}>{name}</Text>
          <Button title={following ? 'Following' : 'Follow'} onPress={onFollow} /><Button title="View profile" color="#555" onPress={() => router.push(`/rider/${p.author}`)} /></View>}</ScrollView>}
      {media.length > 1 && <Text style={{ textAlign: 'center', color: C.muted, paddingTop: 6 }}>{media.map((_, i) => (i === page ? '●' : '○')).join(' ')}  swipe for more</Text>}
      {editing !== null ? <View style={{ padding: 14, gap: 8 }}><TextInput style={box} multiline value={editing} onChangeText={setEditing} /><Button title="Save changes" onPress={save} /><Button title="Cancel" color="#888" onPress={() => setEditing(null)} /></View>
        : !!body && <Text style={{ fontSize: media.length ? 16 : 21, lineHeight: media.length ? 23 : 29, paddingHorizontal: 14, paddingTop: 10 }}>{body.replace(/route:[0-9a-f-]{36}/g, '').split(/(#\w+|https?:\/\/\S+)/).map((x, i) =>
          x.startsWith('#') ? <Text key={i} style={{ color: '#ff6a13', fontWeight: '800' }} onPress={() => router.push(`/?tag=${x.slice(1)}`)}>{x}</Text> : x)}</Text>}
      {/route:[0-9a-f-]{36}/.test(body) && <View style={{ padding: 12 }}><Button title="🗺 View this route" color="#161616" onPress={() => router.push(`/rides?shared=${body.match(/route:([0-9a-f-]{36})/)![1]}`)} /></View>}
      <View style={{ flexDirection: 'row', gap: 16, padding: 10, alignItems: 'center' }}>
        <Animated.View style={{ transform: [{ scale: pop }] }}><Pressable onPress={() => react(mine ? '' : '❤️')} accessibilityLabel="Like" style={{ padding: 6 }}>
          <Ionicons name={mine ? 'heart' : 'heart-outline'} size={28} color={mine ? '#ff3b5c' : C.text} /></Pressable></Animated.View>
        <Text style={{ fontWeight: '700' }}>{others.length + (mine ? 1 : 0)}</Text>
        {icon(talk ? 'chatbubble' : 'chatbubble-outline', String(p.comments[0]?.count ?? 0), () => setTalk(!talk))}
        {icon('paper-plane-outline', '', share)}
        <View style={{ flex: 1 }} /><Text style={{ color: C.muted }}>👁 {p.post_views?.[0]?.count ?? 0}</Text>
        {p.author !== me && icon('flag-outline', '', report, C.muted)}
      </View>
      <Modal visible={talk} transparent animationType="slide" onRequestClose={() => setTalk(false)}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={() => setTalk(false)} accessibilityLabel="Close comments" />
          <View style={{ maxHeight: '65%', backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 16 }}>
            <Text style={{ textAlign: 'center', fontWeight: '900', padding: 12 }}>Comments</Text>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><InlineComments post={p.id} /></ScrollView></View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
