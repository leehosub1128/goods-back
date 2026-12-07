import React, {useMemo} from 'react';
import {WebView} from 'react-native-webview';
import {locationMapHtml, parseMapPoint, type MapPoint} from './locationMapHtml';
export function LocationMap({center, onSelect}: {center: MapPoint; onSelect: (p: MapPoint) => void}) {
  const html = useMemo(() => locationMapHtml(center), [center]);
  return <WebView style={{height:360, flex:0}} originWhitelist={['about:*']} source={{html}}
    applicationNameForUserAgent="StoreFlow/1.0" onMessage={event => {
      const point = parseMapPoint(event.nativeEvent.data); if (point) onSelect(point);
    }} onShouldStartLoadWithRequest={request => request.url === 'about:blank'} />;
}
