import React, {useEffect, useRef} from 'react';
import {Asset} from 'expo-asset';
import type {ReaderProps} from './ReceiptReader';

export function ReceiptReader({image, onResult}: ReaderProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      if (event.data?.type === 'ready') frame.current.contentWindow?.postMessage({type: 'scan', image}, '*');
      else onResult(event.data?.type === 'result' && typeof event.data.text === 'string' ? event.data.text : undefined);
    };
    window.addEventListener('message', receive);
    if (frame.current) frame.current.src = Asset.fromModule(require('../../../../assets/receipt-reader.html')).uri;
    return () => window.removeEventListener('message', receive);
  }, [image, onResult]);
  return <iframe ref={frame} title="점표 문자 인식" hidden sandbox="allow-scripts" onError={() => onResult()}/>;
}
