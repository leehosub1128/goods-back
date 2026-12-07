import {alert} from './alert';

export function showError(error: unknown) {
  alert('요청 실패', error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.');
}
