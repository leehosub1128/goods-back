import {describe, expect, it} from 'vitest';
import type {z} from 'zod';
import {sortByShift} from './IssueDetail';
import {analysisSummary, pastFixes, progressSteps, relatedIssues} from './IssueInsights';
import type {IssueResponse, issueTimelineSchema} from './model';
import type {Shift} from '../workforce/model';

type Timeline = z.output<typeof issueTimelineSchema>;

const issue = (patch: Partial<IssueResponse> = {}): IssueResponse => ({
  issueId: 1, storeId: 4, reporterId: 9, assigneeId: null, assigneeName: null, inventoryItemId: null, inventoryItemName: null,
  categoryId: null, categoryName: null, title: '냉장고 온도 이상', content: '온도가 높아요', issueType: 'FAILURE', location: '주방',
  status: 'OPEN', priority: 'NORMAL', processingResult: null, resolvedAt: null, closedAt: null, version: 0, attachments: [],
  createdAt: '2026-11-30T15:00:00', updatedAt: '2026-11-30T15:00:00', ...patch,
});

const history = (patch: Partial<Timeline>): Timeline => ({
  historyId: 1, action: 'CREATED', actorId: 9, actorName: '박지민', fromStatus: null, toStatus: 'OPEN', detail: null,
  createdAt: '2026-11-30T15:00:00', ...patch,
});

describe('relatedIssues and pastFixes', () => {
  const store = [
    issue(),
    issue({issueId: 2, createdAt: '2026-11-20T14:00:00', status: 'CLOSED', processingResult: '도어 패킹 교체\n30분 뒤 정상'}),
    issue({issueId: 3, createdAt: '2026-11-25T16:00:00', status: 'RESOLVED', processingResult: '도어 패킹 교체'}),
    issue({issueId: 4, createdAt: '2026-11-26T16:00:00', status: 'OPEN', processingResult: '진행 중 메모'}),
    issue({issueId: 5, issueType: 'OUT_OF_STOCK', status: 'CLOSED', processingResult: '발주'}),
  ];

  it('keeps only the same type, newest first, without the open issue', () => {
    expect(relatedIssues(store[0]!, store).map(item => item.issueId)).toEqual([4, 3, 2]);
  });

  it('lists each first-line fix once and skips unfinished issues', () => {
    expect(pastFixes(store[0]!, store)).toEqual(['도어 패킹 교체']);
  });

  it('summarises counts, time of day and place from real records', () => {
    expect(analysisSummary(store[0]!, store, new Date('2026-12-01T12:00:00'))).toBe('최근 3개월간 기기 고장 이슈가 4회 발생했어요. 주로 오후 시간대에 발생했어요. 주방에서 4회로 가장 많았어요.');
    expect(analysisSummary(store[4]!, store, new Date('2026-12-01T12:00:00'))).toContain('이번이 처음이에요');
  });
});

describe('progressSteps', () => {
  it('marks reached stages done and the latest one current, and files comments under the stage they were written in', () => {
    const steps = progressSteps(issue({assigneeId: 7, assigneeName: '김민지', status: 'IN_PROGRESS'}), [
      history({historyId: 1}),
      history({historyId: 2, action: 'ASSIGNED', actorName: '사장님', createdAt: '2026-11-30T15:10:00'}),
      history({historyId: 3, action: 'STATUS_CHANGED', actorName: '김민지', fromStatus: 'OPEN', toStatus: 'IN_PROGRESS', createdAt: '2026-11-30T15:20:00'}),
      history({historyId: 4, action: 'COMMENTED', actorName: '김민지', detail: '기사님 호출', createdAt: '2026-11-30T15:30:00'}),
    ]);
    expect(steps.map(step => step.state)).toEqual(['done', 'done', 'current', 'todo', 'todo']);
    expect(steps[2]!.notes.map(note => note.text)).toEqual(['기사님 호출']);
    expect(steps[1]!.result).toBe('김민지님이 담당해요');
  });

  it('completes the resolved stage with the processing result and opens prevention', () => {
    const steps = progressSteps(issue({assigneeId: 7, status: 'CLOSED', processingResult: '부품 교체'}), [
      history({historyId: 1}),
      history({historyId: 5, action: 'STATUS_CHANGED', fromStatus: 'IN_PROGRESS', toStatus: 'RESOLVED', createdAt: '2026-11-30T16:00:00'}),
    ]);
    expect(steps.map(step => step.state)).toEqual(['done', 'done', 'done', 'done', 'done']);
    expect(steps[3]!.result).toBe('부품 교체');
  });
});

describe('sortByShift', () => {
  const shift = (memberId: number, startTime: string, endTime: string): Shift => ({
    shiftId: memberId, storeId: 4, memberId, memberName: '', workDate: '2026-12-02', startTime, endTime, status: 'SCHEDULED',
    substituteMemberId: null, substituteMemberName: null, substituteNote: null, version: 0, attendanceStatus: null,
  });
  const staff = [{memberId: 1, name: '최민서'}, {memberId: 2, name: '박지민'}, {memberId: 3, name: '김민지'}, {memberId: 4, name: '정하늘'}];

  it('puts people working now first, then later starters, finished shifts and days off', () => {
    const rows = sortByShift(staff, [shift(1, '17:00:00', '22:00:00'), shift(2, '13:00:00', '22:00:00'), shift(4, '08:00:00', '12:00:00')], new Date('2026-12-02T14:30:00'));
    expect(rows.map(row => [row.member.name, row.shift?.label, row.shift?.detail])).toEqual([
      ['박지민', '근무 중', '오늘 13:00-22:00'],
      ['최민서', '근무 전', '17:00 출근 예정'],
      ['정하늘', '퇴근', '오늘 08:00-12:00'],
      ['김민지', '휴무', '오늘 근무 없음'],
    ]);
  });

  it('leaves the order alone without schedule data', () => {
    expect(sortByShift(staff, undefined).map(row => row.shift)).toEqual([null, null, null, null]);
  });
});
