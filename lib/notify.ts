import { Alert, Platform } from 'react-native';
// Alert.alert does nothing on web, so the PWA needs window.alert
export const notify = (m: string) => (Platform.OS === 'web' ? window.alert(m) : Alert.alert(m));
export const myId = async () => (await supabase.auth.getSession()).data.session!.user.id;
import { supabase } from './supabase';
