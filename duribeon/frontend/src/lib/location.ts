// 실제 현재 위치. 권한을 받으면 계속 따라가고(watch), 행정동 이름은 역지오코딩으로 얻는다.
// 권한이 없으면 위치를 지어내지 않고 denied로 둔다. 화면이 위치 켜기를 안내한다.
import * as Location from 'expo-location';
import { useEffect } from 'react';
import { create } from 'zustand';

export type Here = { lat: number; lng: number; dong: string; accuracy?: number };

type LocState = { here: Here | null; denied: boolean; trail: [number, number][]; set: (h: Partial<Here> & { lat: number; lng: number }) => void };

export const useLocation = create<LocState>((set, get) => ({
  here: null,
  denied: false,
  trail: [], // 걸은 길(탐험 기록). 10m 넘게 움직일 때마다 한 점.
  set: (h) => {
    const t = get().trail;
    const last = t[t.length - 1];
    const far = !last || Math.abs(last[0] - h.lng) + Math.abs(last[1] - h.lat) > 0.0001;
    set({ here: { dong: get().here?.dong ?? '내 동네', ...h }, denied: false, trail: far ? [...t, [h.lng, h.lat] as [number, number]].slice(-2000) : t });
  },
}));

export async function dongOf(lat: number, lng: number): Promise<string | undefined> {
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    // 한국 주소에서 동 이름은 district 또는 street 쪽에 오는 경우가 많다.
    const cand = [a?.district, a?.subregion, a?.city, a?.name].find((s) => s && /[동읍면리가]$/.test(s));
    return cand ?? a?.district ?? a?.city ?? undefined;
  } catch {
    return undefined;
  }
}

/** 좌표의 도로명·지번 주소(시·구·도로·번지 순). 못 찾으면 undefined. */
export async function addressOf(lat: number, lng: number): Promise<string | undefined> {
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (!a) return undefined;
    if (a.formattedAddress) return a.formattedAddress.replace(/^대한민국\s*/, '');
    const parts = [a.region, a.city, a.district, a.street, a.streetNumber].filter((x, i, arr) => x && arr.indexOf(x) === i);
    return parts.length ? parts.join(' ') : a.name ?? undefined;
  } catch {
    return undefined;
  }
}

let started = false;

/** 앱에서 한 번 시작하면 위치를 계속 갱신한다. 거절됐으면 다시 부를 때 권한을 다시 묻는다. */
export async function startLocation() {
  if (started) return;
  started = true;
  const st = useLocation.getState();
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') throw new Error('denied');
    // 권한은 있는데 아직 위치를 못 잡았을 수 있다(켜자마자·실내). 그건 거부가 아니니 지켜보기로 첫 위치를 기다린다.
    const first = await Location.getLastKnownPositionAsync().catch(() => null)
      ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
    const apply = async (p: Location.LocationObject, withDong: boolean) => {
      const { latitude: lat, longitude: lng, accuracy } = p.coords;
      st.set({ lat, lng, accuracy: accuracy ?? undefined });
      if (withDong) {
        const dong = await dongOf(lat, lng);
        if (dong) useLocation.setState((s) => (s.here ? { here: { ...s.here, dong } } : s));
      }
    };
    if (first) await apply(first, true);
    let last = first;
    await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 3000 }, (p) => {
      // 100m 넘게 움직이면 동 이름을 다시 확인한다.
      const moved = !last || Math.abs(p.coords.latitude - last.coords.latitude) + Math.abs(p.coords.longitude - last.coords.longitude) > 0.001;
      if (moved) last = p;
      apply(p, moved);
    });
  } catch {
    started = false;
    useLocation.setState({ denied: true });
  }
}


/** 지금 위치(없으면 받아 온다). 기록 저장 때 쓴다. 위치가 없으면 null. */
export async function currentSpot(): Promise<Here | null> {
  await startLocation();
  for (let i = 0; i < 50 && !useLocation.getState().here; i++) await new Promise((r) => setTimeout(r, 100));
  return useLocation.getState().here;
}

export function useHere() {
  useEffect(() => { startLocation(); }, []);
  return useLocation((s) => s.here);
}
