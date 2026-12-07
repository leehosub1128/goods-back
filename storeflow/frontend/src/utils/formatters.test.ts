import {describe, expect, it} from 'vitest';
import {statusText} from './formatters';

describe('화면 표시 문구', () => {
  it.each([
    ['OPEN', '대기'],
    ['IN_PROGRESS', '진행'],
    ['RESOLVED', '완료'],
    ['CLOSED', '종료'],
  ] as const)('이슈 상태 %s를 %s로 표시한다', (status, label) => {
    expect(statusText(status)).toBe(label);
  });
});
