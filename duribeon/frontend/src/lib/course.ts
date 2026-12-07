import { create } from 'zustand';

import { request } from '@/lib/api';
import { onAccountChange } from '@/lib/userKey';

export type Origin = { lat: number; lng: number; label: string };
export type CourseStop = {
  spotId: number;
  name: string;
  latitude: number;
  longitude: number;
  matchedKeywords: string[];
  legDistanceM: number;
};
export type CourseRecommendation = {
  keywords: { keyword: string; count: number }[];
  recordCount: number;
  stops: CourseStop[];
  distanceM: number;
  estimatedMinutes: number;
  source: 'AI' | 'RULE';
  reason: string;
};

export function recommendCourse(origin: Origin, minutes: number, useAi: boolean, signal: AbortSignal) {
  return request<CourseRecommendation>('/me/routes/recommend', {
    method: 'POST',
    body: JSON.stringify({ lat: origin.lat, lng: origin.lng, minutes, useAi }),
    signal,
  });
}

type ActiveCourse = { origin: Origin; stops: CourseStop[] };
export const useCourse = create<{ active: ActiveCourse | null; start: (course: ActiveCourse) => void; stop: () => void }>((set) => ({
  active: null,
  start: (course) => set({ active: course }),
  stop: () => set({ active: null }),
}));

onAccountChange(() => useCourse.getState().stop());
