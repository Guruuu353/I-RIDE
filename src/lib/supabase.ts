import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
// website: edit config.js after building. APK: set the EXPO_PUBLIC_ variables.
const cfg = (globalThis as any).IRIDE_CONFIG;
const url = cfg?.url || process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = cfg?.key || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
// read the email-link details before Supabase clears them from the address bar
const hash = Platform.OS === 'web' ? window.location.hash : '';
export const recovering = hash.includes('type=recovery');
export const linkError = new URLSearchParams(hash.slice(1)).get('error_description');
export const configured = !!(url && key);
export const supabase = createClient(url || 'https://not-configured.invalid', key || 'none',
  { auth: { storage: typeof window === 'undefined' ? undefined : AsyncStorage, persistSession: true, detectSessionInUrl: Platform.OS === 'web' } });
