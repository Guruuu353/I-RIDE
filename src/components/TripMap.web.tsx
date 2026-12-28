import { useEffect, useRef, useState } from 'react';
import { tripHtml, MapProps } from '../lib/tripHtml';

export default function TripMap({ data, onPick }: MapProps) {
  const ref = useRef<HTMLIFrameElement>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      const m = JSON.parse(e.data);
      if (m.ready) setReady(true); else onPick?.(m.lat, m.lng);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [onPick]);
  useEffect(() => { if (ready) ref.current?.contentWindow?.postMessage(data, '*'); }, [ready, data]);
  return <iframe ref={ref} srcDoc={tripHtml} style={{ flex: 1, border: 0, width: '100%', minHeight: 280 }} />;
}
