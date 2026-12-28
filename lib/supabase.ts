import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
// website: edit config.js after building. APK: set the EXPO_PUBLIC_ variables.
const cfg = (globalThis as any).IRIDE_CONFIG;
const url = cfg?.url || process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = cfg?.key || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const configured = !!(url && key);
export const supabase = createClient(url || 'https://not-configured.invalid', key || 'none',
  { auth: { storage: typeof window === 'undefined' ? undefined : AsyncStorage, persistSession: true, detectSessionInUrl: false } });
