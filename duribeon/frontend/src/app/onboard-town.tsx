// 처음 온 사람의 2장: 내 동네 정하기. 고른 동네는 기기에 잠깐 두고, 3장(탐험가 등록)이 끝나면 그 계정의 내 동네가 된다.
import { router } from 'expo-router';
import { useEffect } from 'react';

import { HomePicker } from '@/app/neighborhood';
import { startLocation, useHere } from '@/lib/location';
import { savePendingHome } from '@/lib/pendingHome';

export default function OnboardTown() {
  const here = useHere();
  useEffect(() => { startLocation(); }, []);
  return <HomePicker here={here} chapter onPicked={async (h) => { await savePendingHome(h); router.push({ pathname: '/signup', params: { dong: h.dong } }); }} />;
}
