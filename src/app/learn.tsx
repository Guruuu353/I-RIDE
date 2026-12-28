import { useState } from 'react';
import { Linking, ScrollView, Pressable, View } from 'react-native';
import { Stack } from 'expo-router';
import { card } from '../lib/ui';
import { Text } from '../components/Themed';
import Button from '../components/Button';

const topics = [
  ['Kenya rider rules', 'Wear a helmet and a reflective jacket or vest. So must your passenger, and you provide theirs.\nCarry only one passenger.\nHold a valid driving licence for your motorcycle class.\nThe motorcycle needs third-party insurance.\nFull text: Traffic Rules r.25A and the NTSA (Operation of Motorcycles) Regulations, 2015, on new.kenyalaw.org. Check for newer changes.'],
  ['Types of motorcycle', 'Commuter: light, cheap to run, common for daily work.\nDual-sport: handles tarmac and rough roads.\nSport: fast and aggressive, needs experience.\nCruiser: low seat, relaxed riding.\nTouring and adventure: comfort and luggage for long trips.\nScooter: automatic and easy in town.'],
  ['Check before you ride', 'Tyres: pressure, tread and cuts.\nBrakes: firm lever and pedal.\nChain: tension and lubrication.\nLights, indicators and horn.\nOil and fuel level.\nStands fold up fully.'],
  ['Stay safe', 'Wear a proper helmet, strapped, and give your passenger one.\nUse jacket, gloves, boots and something reflective.\nSet your route before moving; never hold the phone while riding.\nKeep your distance, especially in rain.\nStop and rest when tired.'],
  ['Terms and privacy (draft)', 'Ride lawfully. Post only what you have the right to share.\nNo abuse, stolen goods or unsafe listings; accounts can be removed.\nYour location is shared only when you switch sharing on.\nSOS does not replace emergency services.\nYou may ask for your data to be exported or deleted.\nThis draft must be reviewed by a lawyer before launch.'],
];
export default function Learn() {
  const [open, setOpen] = useState(0);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 8 }}>
      <Stack.Screen options={{ headerShown: true, title: 'Learn and terms' }} />
      {topics.map(([t, body], i) => <Pressable key={t} onPress={() => setOpen(open === i ? -1 : i)} style={card}>
        <Text style={{ fontWeight: '900', fontSize: 17 }}>{t} {open === i ? '▴' : '▾'}</Text>
        {open === i && <Text style={{ lineHeight: 22 }}>{body}</Text>}</Pressable>)}
      <View style={card}><Button title="Official road rules: NTSA" color="#161616" onPress={() => Linking.openURL('https://ntsa.go.ke')} /></View>
    </ScrollView>
  );
}
