// 작은 지도용 격자 클러스터링: 가까운 장소를 한 칸(cellM 미터)씩 묶는다. 기록이 있는 장소는 따로 세어 강조할 수 있게 한다.
export type Cluster<T> = { id: string; lat: number; lng: number; items: T[] };

export function cluster<T extends { id: string; lat: number; lng: number }>(items: T[], cellM: number): Cluster<T>[] {
  if (!items.length) return [];
  const lat0 = items[0].lat;
  const dLat = cellM / 111320, dLng = cellM / (111320 * Math.cos((lat0 * Math.PI) / 180));
  const cells = new Map<string, T[]>();
  for (const it of items) {
    const k = `${Math.floor(it.lat / dLat)}:${Math.floor(it.lng / dLng)}`;
    cells.set(k, [...(cells.get(k) ?? []), it]);
  }
  return [...cells.entries()].map(([k, xs]) => ({
    id: xs.length === 1 ? xs[0].id : `c-${k}`,
    lat: xs.reduce((s, x) => s + x.lat, 0) / xs.length,
    lng: xs.reduce((s, x) => s + x.lng, 0) / xs.length,
    items: xs,
  }));
}
