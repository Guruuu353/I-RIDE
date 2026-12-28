import { C, dark } from '../lib/theme';
import { Text, TextInput } from './Themed';
import { useState } from 'react';
import { Pressable, View, KeyboardTypeOptions } from 'react-native';
import Button from './Button';

export type F = { key: string; label: string; number?: boolean; phone?: boolean; optional?: boolean; multiline?: boolean; options?: string[]; multi?: boolean; pattern?: RegExp; hint?: string };
const check = (f: F, v: string) => {
  if (!v) return f.optional ? '' : `${f.label} is required.`;
  if (f.number && !(Number(v) >= 0)) return 'Enter a number.';
  if (f.phone && !/^\+?\d{9,15}$/.test(v.replace(/\s/g, ''))) return 'Enter a valid phone number.';
  if (f.pattern && !f.pattern.test(v)) return f.hint ?? 'Check this field.';
  return '';
};
// Shows each mistake under its own field. onSubmit returns an error message, or nothing on success.
export default function Form({ fields, submit, onSubmit, initial }: { initial?: Record<string, string>; fields: F[]; submit: string; onSubmit: (v: Record<string, string>) => Promise<string | void> }) {
  const [v, setV] = useState<Record<string, string>>(initial ?? {}), [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState(''), [busy, setBusy] = useState(false);
  const send = async () => {
    const clean = Object.fromEntries(fields.map(f => [f.key, (v[f.key] ?? '').trim()]));
    const found = Object.fromEntries(fields.map(f => [f.key, check(f, clean[f.key])]));
    setErrors(found); setResult('');
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    const failed = await onSubmit(clean);
    setBusy(false); setResult(failed || 'Saved.'); if (!failed && !initial) setV({});
  };
  return (
    <View style={{ gap: 10 }}>
      {fields.map(f => <View key={f.key} style={{ gap: 3 }}>
        <Text style={{ fontWeight: '600' }}>{f.label}</Text>
        {f.options ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{f.options.map(o => <Pressable key={o} onPress={() => { const has = (v[f.key] ?? '').split(', ').filter(Boolean); setV({ ...v, [f.key]: f.multi ? (has.includes(o) ? has.filter(x => x !== o) : [...has, o]).join(', ') : o }); setErrors({ ...errors, [f.key]: '' }); }}
          style={{ padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: errors[f.key] ? '#c0001a' : 'transparent', backgroundColor: (v[f.key] ?? '').split(', ').includes(o) ? '#e85d04' : C.chip }}><Text style={{ fontWeight: '700', color: (v[f.key] ?? '').split(', ').includes(o) ? '#fff' : C.text }}>{o}</Text></Pressable>)}</View> :
        <TextInput multiline={f.multiline} accessibilityLabel={f.label} value={v[f.key] ?? ''} onChangeText={t => { setV({ ...v, [f.key]: t }); setErrors({ ...errors, [f.key]: '' }); }}
          keyboardType={(f.phone ? 'phone-pad' : f.number ? 'numeric' : 'default') as KeyboardTypeOptions}
          style={{ borderWidth: 1.5, borderColor: errors[f.key] ? '#c0001a' : C.line, backgroundColor: errors[f.key] ? (dark ? '#3a161b' : '#fff0f1') : C.card, borderRadius: 10, padding: 12 }} />}
        {!!errors[f.key] && <Text style={{ color: '#c0001a', fontSize: 12 }}>{errors[f.key]}</Text>}
      </View>)}
      {!!result && <Text style={{ fontWeight: '700', color: result === 'Saved.' ? '#1b7f3b' : '#c0001a' }}>{result}</Text>}
      <Button title={busy ? 'Saving…' : submit} disabled={busy} onPress={send} />
    </View>
  );
}
