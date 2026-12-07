// 기기에 두는 값(퀘스트 도장·동네 조각·내 동네·내가 만든 장소)을 계정마다 따로 둔다.
// 같은 폰에서 다른 사람이 로그인해도 앞 사람의 보상이 보이지 않게 저장 키에 회원 id를 붙이고, 계정이 바뀌면 메모리 값을 비운다.
import { useSession } from '@/store';

export const userKey = (base: string) => `${base}.${useSession.getState().user?.id ?? 'guest'}`;

/** 로그인한 계정이 바뀌면 reset을 부른다 */
export function onAccountChange(reset: () => void) {
  useSession.subscribe((s, prev) => { if (s.user?.id !== prev.user?.id) reset(); });
}
