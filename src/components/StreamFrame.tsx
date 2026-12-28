import { WebView } from 'react-native-webview';
const Web = WebView as any;
export default function StreamFrame({ html }: { html: string }) {
  return <Web originWhitelist={['*']} source={{ html, baseUrl: 'https://iride.app' }} javaScriptEnabled allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} mediaCapturePermissionGrantType="grant" />;
}
