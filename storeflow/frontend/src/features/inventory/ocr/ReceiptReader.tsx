import React, {useEffect, useRef, useState} from 'react';
import {Asset} from 'expo-asset';
import {View} from 'react-native';
import {WebView} from 'react-native-webview';

export type ReaderProps = {image: string; onResult: (text?: string) => void};

export function ReceiptReader({image, onResult}: ReaderProps) {
  const view = useRef<WebView<unknown>>(null);
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    let active = true;
    Asset.fromModule(require('../../../../assets/receipt-reader.html')).downloadAsync().then(asset => {
      if (active) setUri(asset.localUri ?? asset.uri);
    }).catch(() => { if (active) onResult(); });
    return () => { active = false; };
  }, [onResult]);
  if (!uri) return null;
  return <View pointerEvents="none" accessible={false} style={{position: 'absolute', width: 1, height: 1, opacity: 0}}>
    <WebView<unknown> ref={view} source={{uri}} originWhitelist={['file://*', 'http://*', 'https://*']}
      allowFileAccess allowingReadAccessToURL={uri} onShouldStartLoadWithRequest={request => request.url === uri}
      onError={() => onResult()} onRenderProcessGone={() => onResult()} onContentProcessDidTerminate={() => onResult()}
      onMessage={({nativeEvent}) => {
        try {
          const message = JSON.parse(nativeEvent.data);
          if (message.type === 'ready') view.current?.injectJavaScript('window.recognizeReceipt(' + JSON.stringify(image) + '); true;');
          else onResult(message.type === 'result' && typeof message.text === 'string' ? message.text : undefined);
        } catch { onResult(); }
      }}/>
  </View>;
}
