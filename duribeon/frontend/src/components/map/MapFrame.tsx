import { forwardRef, useImperativeHandle, useRef, type ComponentType, type Ref } from 'react';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { MapFrameHandle, MapFrameProps } from './MapFrame.types';

export type { MapFrameHandle } from './MapFrame.types';
// react-native-webview's prop types collapse to never against this RN version's types; the props used here are standard.
const WV = WebView as unknown as ComponentType<{ ref?: Ref<WebView>; source: { html: string; baseUrl?: string }; originWhitelist: string[];
  onMessage: (e: WebViewMessageEvent) => void; style: object; javaScriptEnabled: boolean; domStorageEnabled: boolean; scrollEnabled: boolean }>;

export const MapFrame = forwardRef<MapFrameHandle, MapFrameProps>(function MapFrame({ source, onMessage }, ref) {
  const web = useRef<WebView>(null);
  useImperativeHandle(ref, () => ({
    // postMessage로 보낸다(에뮬레이터에서 injectJavaScript보다 확실히 전달됨). 페이지가 문자열 메시지를 받아 window.cmd로 넘긴다.
    send: (command) => web.current?.postMessage(JSON.stringify(command)),
  }));
  return <WV ref={web} source={source} originWhitelist={['*']} onMessage={(e) => onMessage(e.nativeEvent.data)}
    style={{ flex: 1, backgroundColor: 'transparent' }} javaScriptEnabled domStorageEnabled scrollEnabled={false} />;
});
