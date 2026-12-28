import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import SignIn from '../components/SignIn';

export default function Root() {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session ? <Stack screenOptions={{ headerShown: false, headerStyle: { backgroundColor: '#161616' }, headerTintColor: '#fff' }} /> : <SignIn />;
}
