import { Linking } from 'react-native';
export const box = { borderWidth: 1, borderColor: '#ddd', borderRadius: 12, padding: 14, backgroundColor: '#fff' } as const;
export const card = { padding: 16, marginHorizontal: 12, marginVertical: 6, borderRadius: 16, backgroundColor: '#fff', gap: 8, elevation: 2 } as const;
export const call = (phone: string) => Linking.openURL(`tel:${phone}`);
export const navigate = (lat: number, lng: number) =>
  Linking.openURL(`https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination=${lat},${lng}`);
