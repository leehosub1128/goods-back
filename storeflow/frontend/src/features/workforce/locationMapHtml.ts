export type MapPoint = {latitude: number; longitude: number};
export function parseMapPoint(value: string): MapPoint | null {
  try {
    const p: unknown = JSON.parse(value);
    if (!p || typeof p !== 'object' || !('latitude' in p) || !('longitude' in p)) return null;
    const {latitude, longitude} = p;
    return typeof latitude === 'number' && typeof longitude === 'number' && Number.isFinite(latitude)
      && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
      ? {latitude, longitude} : null;
  } catch { return null; }
}
export function locationMapHtml(point: MapPoint) {
  const safe = parseMapPoint(JSON.stringify(point));
  if (!safe) throw new Error('위치 좌표가 올바르지 않습니다.');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0}#error{position:absolute;top:10px;left:45px;z-index:999;background:white;padding:8px;font:14px sans-serif}</style></head><body><div id="map"></div><div id="error">지도를 불러오는 중…</div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" onerror="document.getElementById('error').textContent='지도를 불러오지 못했습니다. 닫고 다시 열어 주세요.'"></script><script>
if(window.L){
const map=L.map('map').setView([${safe.latitude},${safe.longitude}],17);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'}).addTo(map).on('tileerror',()=>{document.getElementById('error').textContent='지도 연결이 불안정합니다. 잠시 후 다시 열어 주세요.'});
document.getElementById('error').textContent='지도를 눌러 매장 위치를 선택하세요';
let marker,circle;
map.on('click',e=>{const p=e.latlng;if(marker)map.removeLayer(marker);if(circle)map.removeLayer(circle);marker=L.marker(p).addTo(map);circle=L.circle(p,{radius:100,color:'#3fb6ee',fillOpacity:.15}).addTo(map);const data=JSON.stringify({latitude:p.lat,longitude:p.lng});if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(data);else window.parent.postMessage(data,'*');document.getElementById('error').textContent='선택한 위치 기준 반경 100m';});
}
</script></body></html>`;
}
