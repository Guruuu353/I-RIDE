import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

// A night ride seen from above: three riders follow one route and arrive together.
const P = [[20, 135], [130, 10], [240, 190], [380, 45]];
const at = (t: number) => [0, 1].map(i => { const u = 1 - t;
  return u * u * u * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t * t * t * P[3][i]; });
const ROUTE = `M${P[0]} C${P[1]} ${P[2]} ${P[3]}`;
const riders = [{ c: '#ff6a13', lag: 0 }, { c: '#4cc9f0', lag: 0.09 }, { c: '#ffd166', lag: 0.2 }];

export default function RideHeader() {
  const inset = useSafeAreaInsets();
  const [t, setT] = useState(0);
  useEffect(() => {
    let id = 0, start = 0, stopped = false;
    const frame = (now: number) => { start ||= now; setT(((now - start) / 7000) % 1); id = requestAnimationFrame(frame); };
    AccessibilityInfo.isReduceMotionEnabled().then(r => { if (stopped) return; if (r) setT(0.9); else id = requestAnimationFrame(frame); });
    return () => { stopped = true; cancelAnimationFrame(id); };
  }, []);
  const lead = Math.min(1, t * 1.4);
  const arrived = t > 0.87;
  const stage = t < 0.2 ? 'Plan the route' : arrived ? 'Arrive together' : 'Ride as one group';
  const speed = arrived || t < 0.01 ? 0 : Math.round(20 + 40 * Math.sin(Math.min(1, t / 0.87) * Math.PI));
  return (
    <View style={{ backgroundColor: '#0f1420', paddingTop: 16 + inset.top, paddingBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 }}>
        <Image source={require('../assets/logo.png')} style={{ width: 52, height: 52, borderRadius: 14 }} />
        <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900', fontStyle: 'italic' }}>I RIDE</Text>
      </View>
      <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center' }} accessibilityLabel="Animation of three riders following a route to the same destination">
        <Svg width="100%" height={170} viewBox="0 0 400 170">
          <Path d={ROUTE} stroke="#2b3347" strokeWidth={18} fill="none" strokeLinecap="round" />
          <Path d={ROUTE} stroke="#ff6a13" strokeOpacity={0.35} strokeWidth={4} fill="none" strokeLinecap="round"
            strokeDasharray="600" strokeDashoffset={600 * (1 - Math.min(1, t * 4))} />
          <Circle cx={P[3][0]} cy={P[3][1]} r={arrived ? 10 + (t - 0.87) * 220 : 0} fill="#ff6a13" opacity={arrived ? Math.max(0, 1 - (t - 0.87) * 8) : 0} />
          <Circle cx={P[3][0]} cy={P[3][1]} r={9} fill="#fff" />
          {riders.map(r => {
            // followers close the gap as the ride goes on
            const [x, y] = at(Math.max(0, Math.min(1, lead - r.lag * Math.max(0, 1 - t * 1.15))));
            return <G key={r.c} transform={`translate(${x} ${y})`}><Circle r={17} fill={r.c} opacity={0.35} /><G transform="scale(-1 1)"><SvgText fontSize={24} textAnchor="middle" y={8}>🏍️</SvgText></G></G>;
          })}
        </Svg>
      </View>
      <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', textAlign: 'center' }}>{stage}</Text>
      <Text style={{ color: '#9aa4b8', textAlign: 'center' }}>Preview · {speed} km/h · ETA {arrived ? 'arrived' : `${Math.ceil((0.87 - t) * 14)} min`}</Text>
    </View>
  );
}
