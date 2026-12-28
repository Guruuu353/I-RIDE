import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { C } from '../lib/theme';
import { Text } from './Themed';

const groups = [
  ['Ride', '#ff6a13', [['map', 'Ride map', '/map'], ['time', 'My rides', '/rides'], ['radio', 'Live riders', '/live'], ['videocam', 'Live video', '/stream'], ['bicycle', 'Garage', '/garage'], ['warning', 'SOS', '/sos']]],
  ['Connect', '#3b82f6', [['person-add', 'Find riders', '/riders'], ['chatbubbles', 'Messages', '/messages'], ['people', 'Community', '/community'], ['flag', 'Clubs', '/clubs'], ['notifications', 'Alerts', '/notifications']]],
  ['Discover', '#10b981', [['storefront', 'Shops', '/places'], ['cube', 'Orders', '/orders'], ['star', 'Reviews', '/reviews'], ['school', 'Academy', '/academy']]],
  ['Account', '#8b5cf6', [['add-circle', 'Create', '/create'], ['diamond', 'Plans', '/plans'], ['help-buoy', 'Help', '/support'], ['settings', 'Settings', '/settings']]],
] as const;
export default function Menu() {
  return (
    <View style={{ gap: 14 }}>
      {groups.map(([title, color, items]) => <View key={title} style={{ backgroundColor: C.card, borderRadius: 22, paddingVertical: 14, paddingHorizontal: 6 }}>
        <Text style={{ fontWeight: '900', fontSize: 16, paddingHorizontal: 10, paddingBottom: 10 }}>{title}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>{items.map(([icon, label, path]) => <Pressable key={path} accessibilityRole="button" onPress={() => router.push(path)}
          style={({ pressed }) => ({ width: '25%', alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
          <View style={{ width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: path === '/sos' ? '#e5202e' : color + '26' }}><Ionicons name={icon} size={26} color={path === '/sos' ? '#fff' : color} /></View>
          <Text style={{ fontSize: 12, fontWeight: '700', textAlign: 'center' }}>{label}</Text></Pressable>)}</View>
      </View>)}
      <Text style={{ textAlign: 'center', color: C.muted }}>I RIDE build 42</Text>
    </View>
  );
}
