import { notify } from '../lib/notify';
import { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import Button from './Button';
import { supabase, configured } from '../lib/supabase';

export default function SignIn() {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const go = async (signUp: boolean) => {
    const c = { email: email.trim(), password };
    const { error } = signUp ? await supabase.auth.signUp(c) : await supabase.auth.signInWithPassword(c);
    if (error) notify(error.message); else if (signUp) notify('Check your email to confirm.');
  };
  const box = { borderWidth: 1, borderColor: '#999', borderRadius: 10, padding: 14 };
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
      <Text style={{ fontSize: 34, fontWeight: '800' }}>🏍️ I RIDE</Text>
      {!configured && <Text style={{ color: '#c00' }}>Not connected yet: add your Supabase URL and key.</Text>}
      <TextInput style={box} placeholder="Email" autoCapitalize="none" keyboardType="email-address" onChangeText={setEmail} />
      <TextInput style={box} placeholder="Password" secureTextEntry onChangeText={setPassword} />
      <Button title="Sign in" color="#e85d04" onPress={() => go(false)} />
      <Button title="Create account" color="#444" onPress={() => go(true)} />
    </View>
  );
}
