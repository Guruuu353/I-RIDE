import { useEffect, useRef, useState } from 'react';
import { WebView as NativeWebView } from 'react-native-webview';
const WebView = NativeWebView as any;
import { tripHtml, MapProps } from '../lib/tripHtml';

export default function TripMap({ data, onPick }: MapProps) {
  const ref = useRef<any>(null), [ready, setReady] = useState(false);
  useEffect(() => { if (ready) ref.current?.injectJavaScript(`setData(${JSON.stringify(data)});true;`); }, [ready, data]);
  return <WebView ref={ref} originWhitelist={['*']} source={{ html: tripHtml, baseUrl: 'https://iride.app' }}
    onMessage={(e: any) => { const m = JSON.parse(e.nativeEvent.data); if (m.ready) setReady(true); else onPick?.(m.lat, m.lng); }} />;
}
