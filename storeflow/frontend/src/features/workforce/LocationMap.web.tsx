import React, {useEffect, useMemo, useRef} from 'react';
import {locationMapHtml, parseMapPoint, type MapPoint} from './locationMapHtml';
export function LocationMap({center, onSelect}: {center: MapPoint; onSelect: (p: MapPoint) => void}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => locationMapHtml(center), [center]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return;
      const point = parseMapPoint(event.data);
      if (point) onSelect(point);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [onSelect]);
  return <iframe ref={frame} title="매장 위치 선택 지도" srcDoc={html} style={{width:'100%', height:360, border:0, borderRadius:12}} />;
}
