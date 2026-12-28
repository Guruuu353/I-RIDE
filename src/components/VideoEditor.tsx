import { View } from 'react-native';
import { box } from '../lib/ui';
import { Text, TextInput } from './Themed';
import { Chip } from './Topics';

export type Edit = { start?: number; end?: number; speed?: number; mute?: boolean; text?: string };
// Edits are saved with the post and applied during playback; the file itself is not changed.
export default function VideoEditor({ edit, set }: { edit: Edit; set: (e: Edit) => void }) {
  const step = (label: string, key: 'start' | 'end', value: number | undefined) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Text style={{ flex: 1, fontWeight: '700' }}>{label}: {value === undefined ? 'full' : `${value}s`}</Text>
    <Chip label="−1s" on={false} press={() => set({ ...edit, [key]: Math.max(0, (value ?? 0) - 1) })} /><Chip label="+1s" on={false} press={() => set({ ...edit, [key]: (value ?? 0) + 1 })} /></View>;
  return <View style={{ gap: 8 }}>
    <Text style={{ fontWeight: '900' }}>✂ Edit video</Text>{step('Start at', 'start', edit.start ?? 0)}{step('Stop at', 'end', edit.end)}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{[0.5, 1, 1.5, 2].map(s => <Chip key={s} label={`${s}×`} on={(edit.speed ?? 1) === s} press={() => set({ ...edit, speed: s })} />)}
      <Chip label="🔇 No sound" on={!!edit.mute} press={() => set({ ...edit, mute: !edit.mute })} /><Chip label="Reset" on={false} press={() => set({})} /></View>
    <TextInput style={box} maxLength={100} placeholder="Subtitle or title on the video" value={edit.text ?? ''} onChangeText={text => set({ ...edit, text })} />
  </View>;
}
