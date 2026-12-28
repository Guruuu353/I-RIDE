import { onTheme } from './theme';
import { C } from './theme';
import { Linking } from 'react-native';
import { router } from 'expo-router';
export const box = { borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14, backgroundColor: C.card };
export const card = { padding: 16, marginHorizontal: 12, marginVertical: 6, borderRadius: 16, backgroundColor: C.card, gap: 8, elevation: 2 };
export const call = (phone: string) => Linking.openURL(`tel:${phone}`);
export const navigate = (lat: number, lng: number) => router.push(`/map?to=${lat},${lng}`);
onTheme(() => { Object.assign(box, { borderColor: C.line, backgroundColor: C.card }); Object.assign(card, { backgroundColor: C.card }); });
