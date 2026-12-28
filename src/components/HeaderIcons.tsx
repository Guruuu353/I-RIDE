import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';

export default function HeaderIcons() {
  const [unread, setUnread] = useState(0), [mail, setMail] = useState(0);
  const path = usePathname();
  useEffect(() => { supabase.auth.getSession().then(s => supabase.from('messages').select('*', { count: 'exact', head: true }).eq('recipient', s.data.session!.user.id).is('read_at', null)).then(r => setMail(r.count ?? 0)); }, [path]);
  useEffect(() => { supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('read', false).then(r => setUnread(r.count ?? 0)); }, [path]);
  const icon = (name: any, path: '/create' | '/messages' | '/notifications' | '/search', label: string, badge = 0) =>
    <Pressable accessibilityLabel={label} onPress={() => router.push(path)} style={{ padding: 7 }}><Ionicons name={name} size={24} color="#fff" />
      {!!badge && <View style={{ position: 'absolute', top: 0, right: 0, backgroundColor: '#ff3b5c', borderRadius: 9, minWidth: 18, paddingHorizontal: 4 }}><Text style={{ color: '#fff', fontSize: 11, textAlign: 'center' }}>{badge > 99 ? '99+' : badge}</Text></View>}</Pressable>;
  return <View style={{ flexDirection: 'row', paddingRight: 8 }}>{icon('add-circle-outline', '/create', 'Create')}{icon('chatbubbles-outline', '/messages', 'Messages', mail)}{icon('notifications-outline', '/notifications', 'Alerts', unread)}{icon('search-outline', '/search', 'Search')}</View>;
}
