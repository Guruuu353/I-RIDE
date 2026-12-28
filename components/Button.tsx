import { Pressable, Text } from 'react-native';
type Props = { title: string; onPress?: () => void; color?: string; disabled?: boolean };
export default function Button({ title, onPress, color = '#e85d04', disabled }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={({ pressed }) => ({ backgroundColor: color, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 12,
        alignItems: 'center', opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}>
      <Text style={{ color: '#fff', fontWeight: '700' }}>{title}</Text>
    </Pressable>
  );
}
