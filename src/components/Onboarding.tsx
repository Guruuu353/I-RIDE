import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';
import { Text } from './Themed';
import Form from './Form';

export default function Onboarding({ id, initial, onDone }: { id: string; initial: any; onDone: () => void }) {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView showsVerticalScrollIndicator={false} style={{ backgroundColor: C.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: 24 + inset.top, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center', paddingBottom: 80 }}>
      <Text style={{ fontSize: 30, fontWeight: '900' }}>🏍️ Set up your rider profile</Text>
      <Text style={{ color: C.muted }}>Riders find and recognise you by these details.</Text>
      <Form submit="Start riding" initial={{ username: initial.username ?? '', full_name: initial.full_name ?? '', town: initial.town ?? '' }}
        fields={[{ key: 'username', label: 'Username shown to riders', pattern: /^[A-Za-z0-9_]{3,20}$/, hint: 'Use 3 to 20 letters, numbers or _.' },
          { key: 'full_name', label: 'Full name' }, { key: 'town', label: 'Town or area' },
          { key: 'style', label: 'How do you ride? Choose all that fit', multi: true, options: ['Boda', 'Daily commute', 'Touring', 'Sport', 'Off-road', 'Hobby'] }]}
        onSubmit={async v => { const { error } = await supabase.from('profiles').update({ ...v, username: v.username.toLowerCase() }).eq('id', id);
          if (error) return error.code === '23505' ? 'That username is taken.' : error.message; onDone(); }} />
      <Text onPress={() => supabase.auth.signOut()} style={{ color: C.muted, textAlign: 'center' }}>Sign out</Text>
    </ScrollView>
  );
}
