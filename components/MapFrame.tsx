import { WebView as NativeWebView } from 'react-native-webview';
const WebView = NativeWebView as any;
import { Linking } from 'react-native';
export default function MapFrame({ html }: { html: string }) {
  return <WebView originWhitelist={['*']} source={{ html, baseUrl: 'https://iride.app' }} setSupportMultipleWindows={false}
    onShouldStartLoadWithRequest={(r: any) => r.url.includes('google.com/maps') ? (Linking.openURL(r.url), false) : true} />;
}
