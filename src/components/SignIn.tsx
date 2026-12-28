import * as Crypto from 'expo-crypto';
import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput } from './Themed';
import { C } from '../lib/theme';
import { useState } from 'react';
import { Platform, View, Pressable, ScrollView, ActivityIndicator, TextInputProps } from 'react-native';
import RideHeader from './RideHeader';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase, configured, linkError } from '../lib/supabase';

type Mode = 'login' | 'signup' | 'forgot' | 'reset';
const titles = { login: 'Log in', signup: 'Create account', forgot: 'Email me a reset link', reset: 'Set new password' };
const orange = '#e85d04', road = C.text;

function Field({ label, eye, ...p }: TextInputProps & { label: string; eye?: () => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: '600', color: road }}>{label}</Text>
      <TextInput accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} {...p}
        style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 10, padding: 14, fontSize: 16, backgroundColor: C.card }} />
      {eye && <Pressable onPress={eye} accessibilityLabel="Show or hide password" style={{ position: 'absolute', right: 12, bottom: 14 }}><Ionicons name={p.secureTextEntry ? 'eye-outline' : 'eye-off-outline'} size={22} color={C.muted} /></Pressable>}
    </View>
  );
}
const Action = ({ text, onPress }: { text: string; onPress: () => void }) =>
  <Pressable accessibilityRole="button" onPress={onPress}><Text style={{ color: orange, fontWeight: '700', textAlign: 'center', padding: 6 }}>{text}</Text></Pressable>;

const home = () => (Platform.OS === 'web' ? window.location.origin : Linking.createURL('/'));
const reasons = [
  ['Solution', 'Fuel, repair shops and your group on one map.'],
  ['Experience', 'Share rides, follow riders, plan trips together.'],
  ['Convenience', 'Service records and a riders’ marketplace in one place.'],
];

export default function SignIn({ start = 'login', onDone }: { start?: Mode; onDone?: () => void }) {
  const [mode, setMode] = useState<Mode>(start);
  const [f, setF] = useState({ username: '', email: '', password: '', confirm: '', code: '' });
  const [kind, setKind] = useState<'rider' | 'business'>('rider');
  const [terms, setTerms] = useState(false);
  const [show, setShow] = useState(false), [agree, setAgree] = useState(false), [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(linkError ? { text: linkError } : null);
  const set = (k: keyof typeof f) => (v: string) => setF(o => ({ ...o, [k]: v }));
  const go = (m: Mode) => { setMode(m); setMsg(null); };
  const fail = (text: string) => setMsg({ text });
  const newPassword = mode === 'signup' || mode === 'reset';

  const strength = [f.password.length >= 8, /[A-Z]/.test(f.password) && /[a-z]/.test(f.password), /\d/.test(f.password), /[^A-Za-z0-9]/.test(f.password)].filter(Boolean).length;
  const suggest = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    const p = Array.from(Crypto.getRandomValues(new Uint32Array(14)), n => a[n % a.length]).join('');
    setF(o => ({ ...o, password: p, confirm: p })); setShow(true); };
  const submit = async () => {
    const email = f.email.trim().toLowerCase(), username = f.username.trim().toLowerCase();
    if (mode !== 'reset' && !/^\S+@\S+\.\S+$/.test(email)) return fail('Enter your email address.');
    if (mode !== 'forgot' && !f.password) return fail('Enter your password.');
    if (newPassword && f.password.length < 8) return fail('Use a password of at least 8 characters.');
    if (newPassword && f.password !== f.confirm) return fail('The two passwords do not match.');
    if (mode === 'signup' && !/^[a-z0-9_]{3,20}$/.test(username)) return fail('Username: 3 to 20 letters, numbers or _.');
    if (mode === 'signup' && !agree) return fail('Accept the terms to continue.');
    setBusy(true); setMsg(null);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: f.password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const free = await supabase.rpc('username_free', { u: username });
        if (free.error) throw free.error;
        if (!free.data) return fail('That username is taken.');
        const { data, error } = await supabase.auth.signUp({ email, password: f.password, options: { data: { username, account_type: kind }, emailRedirectTo: home() } });
        if (error) throw error;
        if (data.user && !data.user.identities?.length) return fail('This email already has an account. Log in, or use Forgot password.');
        if (!data.session) { setMode('login'); setMsg({ ok: true, text: `Check ${email} and confirm your account, then log in.` }); }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: home() });
        if (error) throw error;
        setMsg({ ok: true, text: 'If that account exists, we have emailed you a reset link.' });
      } else {
        const { error } = await supabase.auth.updateUser({ password: f.password });
        if (error) throw error;
        onDone?.();
      }
    } catch (e: any) {
      fail(/rate limit/i.test(e.message) ? 'Too many emails have been sent for now. Please try again later.'
        : /not confirmed/i.test(e.message) ? 'Confirm your email first, using the link we sent you.' : e.message);
    } finally { setBusy(false); }
  };

  const google = async () => {
    const redirectTo = home();
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' } });
    if (error) return fail(error.message);
    if (Platform.OS === 'web') return;
    const r = await WebBrowser.openAuthSessionAsync(data.url!, redirectTo);
    if (r.type !== 'success') return;
    const p = new URLSearchParams(r.url.split('#')[1] ?? '');
    const s = await supabase.auth.setSession({ access_token: p.get('access_token') ?? '', refresh_token: p.get('refresh_token') ?? '' });
    if (s.error) fail('Google sign-in did not finish. Try again.');
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} style={{ backgroundColor: C.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <RideHeader />
      <View style={{ padding: 20, gap: 14, width: '100%', maxWidth: 440, alignSelf: 'center' }}>
        {(mode === 'login' || mode === 'signup') && <View style={{ flexDirection: 'row' }}>
          {(['login', 'signup'] as const).map(m => <Pressable key={m} accessibilityRole="tab" onPress={() => go(m)}
            style={{ flex: 1, padding: 12, borderBottomWidth: 3, borderColor: mode === m ? orange : 'transparent' }}>
            <Text style={{ textAlign: 'center', fontWeight: '800', color: mode === m ? road : '#777' }}>{titles[m]}</Text></Pressable>)}
        </View>}
        {!configured && <Text style={{ color: '#b00020' }}>Not connected yet: add your Supabase URL and key.</Text>}
        {mode === 'signup' && <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['rider', 'business'] as const).map(k => <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: kind === k }} onPress={() => setKind(k)}
            style={{ flex: 1, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: kind === k ? orange : '#ddd', backgroundColor: C.card }}>
            <Text style={{ textAlign: 'center', fontWeight: '800' }}>{k === 'rider' ? '🏍️ I ride' : '🔧 I run a business'}</Text></Pressable>)}
        </View>}
        {mode === 'signup' && <Field label="Username" value={f.username} onChangeText={set('username')} />}
        {mode !== 'reset' && <Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoComplete="email" />}
        {mode !== 'forgot' && <Field label={mode === 'reset' ? 'New password' : 'Password'} value={f.password} onChangeText={set('password')} secureTextEntry={!show} eye={() => setShow(!show)} />}
        {newPassword && <Field label="Confirm password" value={f.confirm} onChangeText={set('confirm')} secureTextEntry={!show} />}
        {newPassword && <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 4 }}>{[1, 2, 3, 4].map(i => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= strength ? ['#c0001a', '#e67e22', '#d4ac0d', '#1b7f3b'][strength - 1] : C.line }} />)}</View>
          <Text style={{ color: C.muted }}>{f.password ? ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][strength] : 'Use 8 or more, with capitals, numbers and symbols.'}</Text>
          <Action text="Suggest a safe password" onPress={suggest} /></View>}
        {mode === 'signup' && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: agree }} onPress={() => setAgree(!agree)}>
          <Text>{agree ? '☑' : '☐'} I accept the terms: ride lawfully, do not use the phone while moving, and I choose when my location is shared.</Text></Pressable>}
        {mode === 'signup' && <Action text={terms ? 'Hide terms' : 'Read the terms and how to use'} onPress={() => setTerms(!terms)} />}
        {mode === 'signup' && terms && <Text style={{ lineHeight: 20 }}>Ride lawfully and never hold the phone while moving. Post only what you may share; abuse, stolen goods and unsafe listings are removed. Your location is shared only when you switch sharing on. SOS does not replace emergency services. To start: create an account, set up your profile, follow riders, then plan or record a ride. These draft terms still need legal review.</Text>}
        {msg && <Text accessibilityLiveRegion="polite" style={{ color: msg.ok ? '#1b7f3b' : '#b00020', fontWeight: '600' }}>{msg.text}</Text>}
        <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={{ backgroundColor: orange, borderRadius: 12, padding: 16, alignItems: 'center' }}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{titles[mode]}</Text>}
        </Pressable>
        {mode === 'login' && <Action text="Forgot password?" onPress={() => go('forgot')} />}
        {(mode === 'login' || mode === 'signup') && <>
          <Pressable accessibilityRole="button" onPress={google} style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 12, padding: 14, alignItems: 'center', backgroundColor: C.card }}>
            <Text style={{ fontWeight: '700', color: road }}>Continue with Google</Text></Pressable>
          <Text style={{ color: '#666', fontSize: 12, textAlign: 'center' }}>Continuing with Google means you accept the riding and location terms.</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>{reasons.map(([k], i) => <View key={k} style={{ flex: 1, alignItems: 'center', gap: 6, padding: 12, borderRadius: 14, backgroundColor: C.card }}>
            <Ionicons name={(['map', 'people', 'construct'] as const)[i]} size={26} color={orange} /><Text style={{ fontWeight: '800', fontSize: 12, color: road }}>{['One map', 'Your crew', 'Your bike'][i]}</Text></View>)}</View>
        </>}
        {(mode === 'forgot' || mode === 'reset') && <Action text="Back to log in" onPress={() => go('login')} />}
      </View>
    </ScrollView>
  );
}
