import { useEffect, useState } from 'react';
import { Image, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Ionicons } from '@expo/vector-icons';

function Video({ uri, active, style, edit }: { uri: string; active?: boolean; style: any; edit?: any }) {
  const player = useVideoPlayer(uri, p => { p.loop = true; p.muted = true; });
  const [muted, setMuted] = useState(true), [paused, setPaused] = useState(false);
  useEffect(() => { if (active && !paused) player.play(); else player.pause(); }, [active, paused]);
  useEffect(() => { player.muted = muted || !!edit?.mute; }, [muted, edit?.mute]);
  useEffect(() => { player.playbackRate = edit?.speed ?? 1; }, [edit?.speed]);
  // trim: keep playback between the chosen start and end
  useEffect(() => { const start = edit?.start ?? 0, end = edit?.end; if (!start && !end) return;
    const t = setInterval(() => { if (player.currentTime < start - 0.3 || (end && end > start && player.currentTime >= end)) player.currentTime = start; }, 150);
    return () => clearInterval(t); }, [edit?.start, edit?.end]);
  // our own simple controls: tap to pause, speaker for sound
  return <Pressable onPress={() => setPaused(active ? !paused : false)} style={style}>
    <View pointerEvents="none" style={{ flex: 1 }}><VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls={false} /></View>
    {!!edit?.text && <Text pointerEvents="none" style={{ position: 'absolute', bottom: 52, alignSelf: 'center', color: '#fff', backgroundColor: '#000a', padding: 8, fontSize: 17, fontWeight: '800' }}>{edit.text}</Text>}
    {(paused || !active) && <View pointerEvents="none" style={{ position: 'absolute', top: '42%', alignSelf: 'center' }}><Ionicons name="play-circle" size={64} color="#fff" /></View>}
    <Pressable onPress={() => setMuted(!muted)} accessibilityLabel="Sound" style={{ position: 'absolute', right: 10, bottom: 10, backgroundColor: '#0009', borderRadius: 20, padding: 8 }}><Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={20} color="#fff" /></Pressable>
  </Pressable>;
}
export default function Media({ uri, active, edit }: { uri: string; active?: boolean; edit?: any }) {
  const { width } = useWindowDimensions();
  const style = { width: '100%', height: Math.min(460, Math.round(width * 1.1)), backgroundColor: '#000' } as const;
  return /\.(mp4|webm|mov)$/i.test(uri) ? <Video uri={uri} active={active} style={style} edit={edit} /> : <Image source={{ uri }} style={style} resizeMode="contain" />;
}
