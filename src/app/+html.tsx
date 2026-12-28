import { ScrollViewStyleReset } from 'expo-router/html';
export default function Html({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head><meta charSet="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <link rel="manifest" href="/manifest.json" /><ScrollViewStyleReset /></head><body>{children}</body></html>;
}
