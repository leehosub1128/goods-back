import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { MapFrameHandle, MapFrameProps } from './MapFrame.types';

export type { MapFrameHandle } from './MapFrame.types';

export const MapFrame = forwardRef<MapFrameHandle, MapFrameProps>(function MapFrame({ source, onMessage }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  useImperativeHandle(ref, () => ({
    send: (command) => frame.current?.contentWindow?.postMessage(command, '*'),
  }));
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source === frame.current?.contentWindow && typeof event.data === 'string') onMessage(event.data);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [onMessage]);
  return <iframe ref={frame} title="두리번 동네 지도" srcDoc={source.html} sandbox="allow-scripts"
    style={{ width: '100%', height: '100%', border: 0 }} />;
});
