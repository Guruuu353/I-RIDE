import { Alert, Platform } from 'react-native';
import { supabase } from './supabase';
// Messages show as a short banner. Dialogs are only for confirming.
type Listener = (m: string) => void;
export const listeners = new Set<Listener>();
export const notify = (m: string) => { const text = /fetch failed|failed to fetch|UnknownHost|network request/i.test(m) ? 'No internet connection. Check your data or Wi-Fi.' : m; listeners.forEach(l => l(text)); };
export const myId = async () => (await supabase.auth.getSession()).data.session!.user.id;
export const ask = (m: string, yes: () => void) => (Platform.OS === 'web' ? window.confirm(m) && yes()
  : Alert.alert('Please confirm', m, [{ text: 'Cancel', style: 'cancel' }, { text: 'Yes', style: 'destructive', onPress: yes }]));
