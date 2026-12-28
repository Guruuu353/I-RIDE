import { C } from '../../lib/theme';
import HeaderIcons from '../../components/HeaderIcons';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
const tab = (title: string, icon: keyof typeof Ionicons.glyphMap) => ({
  title, tabBarIcon: ({ color, size }: { color: any; size: number }) => <Ionicons name={icon} color={color} size={size} />,
});
export default function Layout() {
  return (
    <Tabs screenOptions={{ headerRight: () => <HeaderIcons />, tabBarActiveTintColor: '#ff6a13', tabBarInactiveTintColor: C.muted, sceneStyle: { backgroundColor: C.bg }, tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, height: 66, paddingBottom: 8 }, headerStyle: { backgroundColor: '#161616' }, headerTintColor: '#fff' }}>
      <Tabs.Screen name="index" options={{ ...tab('Home', 'home'), headerTitle: '🏍️ I RIDE' }} />
      <Tabs.Screen name="map" options={tab('Ride map', 'map')} />
      <Tabs.Screen name="trips" options={tab('Trips', 'calendar')} />
      <Tabs.Screen name="market" options={tab('Market', 'pricetag')} />
      <Tabs.Screen name="profile" options={tab('Menu', 'grid')} />
    </Tabs>
  );
}
