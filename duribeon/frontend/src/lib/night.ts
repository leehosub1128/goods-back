// 밤 산책 모드: 저녁 7시~아침 6시에는 자동으로 켜지고, 지도에서 직접 바꿀 수도 있다.
import { create } from 'zustand';

const isNightHour = (d = new Date()) => d.getHours() >= 19 || d.getHours() < 6;

export const useNight = create<{ override: boolean | null; toggle: () => void }>((set, get) => ({
  override: null,
  toggle: () => set({ override: !(get().override ?? isNightHour()) }),
}));

export const useIsNight = () => useNight((s) => s.override ?? isNightHour());

/** 걸은 길 길이(m) */
export function trailMeters(trail: [number, number][]) {
  let m = 0;
  for (let i = 1; i < trail.length; i++) {
    const [x1, y1] = trail[i - 1], [x2, y2] = trail[i];
    const dy = (y2 - y1) * 111320, dx = (x2 - x1) * 111320 * Math.cos((y1 * Math.PI) / 180);
    m += Math.hypot(dx, dy);
  }
  return m;
}
