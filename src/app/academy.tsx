import { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { notify, myId } from '../lib/notify';
import { uploadPhoto } from '../lib/upload';
import { box, card, call } from '../lib/ui';
import { C } from '../lib/theme';
import { Text, TextInput } from '../components/Themed';
import Button from '../components/Button';
import Form from '../components/Form';
import { Chip } from '../components/Topics';

const slots = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() + (i + 1) * 86400000); return d.toDateString(); });
export default function Academy() {
  const [me, setMe] = useState(''), [trainers, setTrainers] = useState<any[]>([]), [reqs, setReqs] = useState<any[]>([]);
  const [q, setQ] = useState(''), [tab, setTab] = useState('Find a trainer'), [paid, setPaid] = useState(false), [open, setOpen] = useState(''), [day, setDay] = useState(slots[0]), [hour, setHour] = useState(9), [photo, setPhoto] = useState('');
  const load = useCallback(async () => {
    const uid = await myId(); setMe(uid);
    const s = await supabase.from('subscriptions').select('plan,expires_at').eq('user_id', uid).single(); setPaid(!!s.data && s.data.plan !== 'free' && new Date(s.data.expires_at) > new Date());
    const [t, r] = await Promise.all([supabase.from('trainers').select('*,trainer_reviews(stars)'), supabase.from('lesson_requests').select('*').order('created_at', { ascending: false })]);
    if (t.error) notify(t.error.message); setTrainers(t.data ?? []); setReqs(r.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const mine = trainers.find(t => t.user_id === me);
  const run = async (p: PromiseLike<{ error: any }>, done?: string) => { const { error } = await p; notify(error ? error.message : done ?? 'Saved.'); load(); };
  const pay = async (r: any) => { const { error } = await supabase.functions.invoke('mpesa-pay', { body: { lesson_id: r.id, phone: r.phone } });
    notify(error ? (await error.context?.json?.().catch(() => null))?.error ?? error.message : 'Enter your M-Pesa PIN, then tap Check payment.'); };
  return (
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Ride academy' }} />
      <View style={card}><Button title="🛡 Kenya rider rules" color="#161616" onPress={() => router.push('/learn')} /><TextInput style={box} placeholder="Find a trainer by name or area" value={q} onChangeText={setQ} />
        <View style={{ flexDirection: 'row', gap: 6 }}>{['Find a trainer', `My lessons ${reqs.length || ''}`.trim(), 'Teach'].map(t => <Chip key={t} label={t} on={tab.split(' ')[0] === t.split(' ')[0]} press={() => setTab(t)} />)}</View></View>
      {tab.startsWith('My') && !reqs.length && <Text style={card}>No lessons yet. Book one under Find a trainer.</Text>}
      {tab.startsWith('My') && reqs.map(r => { const t = trainers.find(x => x.user_id === r.trainer), teaching = r.trainer === me; return <View key={r.id} style={card}>
        <Text style={{ fontWeight: '900' }}>{teaching ? 'Booking for you' : `Lesson with ${t?.name ?? 'trainer'}`} · {r.status}{r.paid ? ' · PAID ✓' : ''}</Text>
        <Text>{r.lesson_at ? new Date(r.lesson_at).toLocaleString() : ''}{'\n'}{r.note}</Text>
        {teaching && <><Button title={`Call ${r.phone}`} color="#555" onPress={() => call(r.phone)} />
          {r.status === 'pending' && <><Button title="Accept" color="#1b7f3b" onPress={() => run(supabase.from('lesson_requests').update({ status: 'accepted' }).eq('id', r.id))} />
            <Button title="Decline" color="#888" onPress={() => run(supabase.from('lesson_requests').update({ status: 'declined' }).eq('id', r.id))} /></>}</>}
        {!teaching && r.status === 'accepted' && !r.paid && <><Button title={`Pay KES ${t?.price} with M-Pesa`} onPress={() => pay(r)} />
          <Button title="Check payment" color="#555" onPress={async () => { await supabase.functions.invoke('mpesa-recheck'); load(); }} /></>}
        {!teaching && r.status === 'accepted' && Date.parse(r.lesson_at) < Date.now() && <Text>Rate this trainer: {[1, 2, 3, 4, 5].map(n => <Text key={n} style={{ fontSize: 28 }} onPress={() => run(supabase.from('trainer_reviews').insert({ trainer: r.trainer, stars: n }), 'Thanks for rating.')}> ☆</Text>)}</Text>}
      </View>; })}
      {tab.startsWith('Find') && trainers.filter(t => t.verified && t.user_id !== me && `${t.name} ${t.area}`.toLowerCase().includes(q.toLowerCase())).map(t => {
        const n = t.trainer_reviews.length, avg = n ? (t.trainer_reviews.reduce((s: number, x: any) => s + x.stars, 0) / n).toFixed(1) : null;
        return <View key={t.user_id} style={card}>
          {!!t.photo && <Image source={{ uri: t.photo }} style={{ width: '100%', height: 180, borderRadius: 12 }} />}
          <Text style={{ fontWeight: '900', fontSize: 19 }}>{t.name} {avg ? `★ ${avg} (${n})` : '· new'}</Text>
          <Text style={{ color: C.muted }}>{[t.area, `${t.years} years`, t.classes, t.languages].filter(Boolean).join(' · ')}</Text><Text>{t.about}</Text>
          <Text style={{ fontWeight: '800' }}>KES {t.price} per lesson</Text>
          {open !== t.user_id ? <Button title="Book a lesson" onPress={() => setOpen(t.user_id)} /> : <>
            <ScrollView showsVerticalScrollIndicator={false} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{slots.map(s => <Chip key={s} label={s.slice(0, 10)} on={s === day} press={() => setDay(s)} />)}</ScrollView>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[7, 9, 11, 14, 16].map(h => <Chip key={h} label={`${h}:00`} on={h === hour} press={() => setHour(h)} />)}</View>
            <Form submit="Send booking" fields={[{ key: 'phone', label: 'Your M-Pesa phone', phone: true }, { key: 'note', label: 'What do you want to learn?', multiline: true }]}
              onSubmit={async v => { const at = new Date(day); at.setHours(hour); const { error } = await supabase.from('lesson_requests').insert({ trainer: t.user_id, phone: v.phone, note: v.note, lesson_at: at.toISOString() }); if (error) return error.message; load(); }} /></>}
        </View>; })}
      {tab === 'Teach' && !mine && !paid && <View style={card}><Text style={{ fontWeight: '900', fontSize: 18 }}>🔒 Teach riders and earn</Text><Text>Trainer applications are part of the Gold and Platinum plans. An admin still checks every trainer.</Text><Button title="See plans" onPress={() => router.push('/plans')} /></View>}
      {tab === 'Teach' && (mine || paid) && <View style={card}>{mine ? <Text>{mine.verified ? 'You are listed as a trainer.' : 'Your application is waiting for admin approval.'}</Text> : <>
        <Text style={{ fontWeight: '900' }}>Apply to teach riders</Text>
        <Button title={photo ? 'Change your photo' : 'Add your photo'} color="#555" onPress={async () => { const u = await uploadPhoto(); if (u) setPhoto(u); }} />
        <Form submit="Apply" fields={[{ key: 'name', label: 'Full name' }, { key: 'phone', label: 'Phone', phone: true }, { key: 'area', label: 'Where you teach' }, { key: 'years', label: 'Years riding', number: true },
          { key: 'price', label: 'Price per lesson (KES)', number: true }, { key: 'classes', label: 'What you teach', options: ['Beginners', 'Advanced', 'Defensive riding', 'Maintenance'] }, { key: 'languages', label: 'Languages' }, { key: 'about', label: 'About you and your experience', multiline: true }]}
          onSubmit={async v => { if (!photo) return 'Add your photo first.'; const { error } = await supabase.from('trainers').insert({ ...v, years: Math.round(Number(v.years)), price: Number(v.price), photo }); if (error) return error.message; load(); }} /></>}</View>}
    </ScrollView>
  );
}
