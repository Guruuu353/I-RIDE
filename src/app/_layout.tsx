import { useEffect, useState } from 'react';
import { C, applyTheme } from '../lib/theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useColorScheme } from 'react-native';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase, recovering } from '../lib/supabase';
import BusinessHome from '../components/BusinessHome';
import Onboarding from '../components/Onboarding';
import Toast from '../components/Toast';
import SignIn from '../components/SignIn';

function Main() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [reset, setReset] = useState(recovering);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session && reset) return <SignIn start="reset" onDone={() => setReset(false)} />;
  const [me, setMe] = useState<any>(), [again, setAgain] = useState(0);
  const type = me?.account_type;
  const uid = session?.user.id;
  useEffect(() => { setMe(undefined); if (uid) supabase.from('profiles').select('account_type,username,full_name,town').eq('id', uid).maybeSingle().then(async r => {
    if (r.data) { AsyncStorage.setItem('me:' + uid, JSON.stringify(r.data)); return setMe(r.data); }
    const kept = await AsyncStorage.getItem('me:' + uid); setMe(kept ? JSON.parse(kept) : r.error ? { account_type: 'rider', username: '-', full_name: '-', town: '-' } : { account_type: 'rider' }); }); }, [uid, again]);
  if (session === undefined || (session && !type)) return null;
  if (session && type === 'business') return <BusinessHome />;
  if (session && (!me.username || !me.full_name || !me.town)) return <Onboarding id={uid!} initial={me} onDone={() => setAgain(again + 1)} />;
  return session ? (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: '#161616' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', backgroundColor: C.bg }}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, headerStyle: { backgroundColor: '#161616' }, headerTintColor: '#fff' }} /></View>
    </KeyboardAvoidingView>
  ) : <SignIn />;
}
export default function Root() {
  const scheme = useColorScheme(); applyTheme(scheme);
  return <View key={scheme ?? 'light'} style={{ flex: 1, backgroundColor: C.bg }}><Main /><Toast /></View>;
}
