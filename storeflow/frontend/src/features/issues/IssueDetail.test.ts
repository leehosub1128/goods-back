import {describe, expect, it} from 'vitest';
import type {z} from 'zod';
import {timelineLabel} from './IssueDetail';
import type {issueTimelineSchema} from './model';

type Timeline = z.output<typeof issueTimelineSchema>;

function item(overrides: Partial<Timeline>): Timeline {
  return {
    historyId: 1,
    action: 'STATUS_CHANGED',
    actorId: 1,
    actorName: '담당자',
    fromStatus: null,
    toStatus: null,
    detail: null,
    createdAt: '2026-08-17T13:00:00',
    ...overrides,
  };
}

describe('timelineLabel', () => {
  it('shows the from and to status for a status change without a processing result', () => {
    const label = timelineLabel(item({fromStatus: 'OPEN', toStatus: 'IN_PROGRESS'}));
    expect(label).toBe('상태 변경 · 대기 → 처리 중');
  });

  it('appends the processing result after the status transition', () => {
    const label = timelineLabel(item({fromStatus: 'IN_PROGRESS', toStatus: 'RESOLVED', detail: '나사를 조였습니다.'}));
    expect(label).toBe('상태 변경 · 처리 중 → 검토 요청 · 나사를 조였습니다.');
  });

  it('falls back to a plain label when status data is missing', () => {
    const label = timelineLabel(item({fromStatus: null, toStatus: null}));
    expect(label).toBe('상태 변경');
  });
});
