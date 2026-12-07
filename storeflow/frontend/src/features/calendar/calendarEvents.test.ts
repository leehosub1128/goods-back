import {describe, expect, it} from 'vitest';
import type {IssueResponse} from '../issues/model';
import type {NoticeResponse} from '../notices/types';
import type {Shift} from '../workforce/model';
import type {ChecklistAssignment} from '../insights/model';
import {buildCalendar, emptyDay, monthGrid, monthLastDay, shiftMonthKey} from './calendarEvents';

const issue = (patch: Partial<IssueResponse>) => ({issueId: 1, createdAt: '2026-11-03T10:00:00', resolvedAt: null, closedAt: null, ...patch}) as IssueResponse;

describe('buildCalendar', () => {
  it('files an issue under the day it was registered and the day it was processed', () => {
    const days = buildCalendar({
      issues: [issue({resolvedAt: '2026-11-05T15:00:00', closedAt: '2026-11-06T09:00:00'})],
      shifts: [], notices: [], checklists: [],
    });
    expect(days.get('2026-11-03')?.registered).toHaveLength(1);
    expect(days.get('2026-11-03')?.processed).toHaveLength(0);
    expect(days.get('2026-11-05')?.processed).toHaveLength(1);
    // Closing after review is not a second processing day.
    expect(days.get('2026-11-06')).toBeUndefined();
  });

  it('counts an issue closed without a review on its closing day, and leaves open issues unprocessed', () => {
    const days = buildCalendar({
      issues: [issue({issueId: 1, closedAt: '2026-11-04T09:00:00'}), issue({issueId: 2})],
      shifts: [], notices: [], checklists: [],
    });
    expect(days.get('2026-11-04')?.processed.map(item => item.issueId)).toEqual([1]);
    expect(days.get('2026-11-03')?.processed).toHaveLength(0);
    expect(days.get('2026-11-03')?.registered).toHaveLength(2);
  });

  it('adds shifts, notices, and checklist progress per completion day', () => {
    const checklist = {assignmentId: 9, templateTitle: '마감 점검', tasks: [
      {taskId: 1, completedAt: new Date(2026, 10, 3, 9).toISOString()},
      {taskId: 2, completedAt: new Date(2026, 10, 3, 10).toISOString()},
      {taskId: 3, completedAt: new Date(2026, 10, 4, 10).toISOString()},
      {taskId: 4, completedAt: null},
    ], completions: []} as unknown as ChecklistAssignment;
    const days = buildCalendar({
      issues: [],
      shifts: [{shiftId: 1, workDate: '2026-11-03'} as Shift],
      notices: [{noticeId: 1, createdAt: '2026-11-03T08:00:00'} as NoticeResponse],
      checklists: [checklist],
    });
    expect(days.get('2026-11-03')?.shifts).toHaveLength(1);
    expect(days.get('2026-11-03')?.notices).toHaveLength(1);
    expect(days.get('2026-11-03')?.checklists).toEqual([{assignmentId: 9, title: '마감 점검', done: 2, total: 4}]);
    expect(days.get('2026-11-04')?.checklists[0]?.done).toBe(1);
    expect(days.get('2026-11-05') ?? emptyDay).toBe(emptyDay);
  });

  it('keeps every past day of a daily checklist, not just today', () => {
    const at = (day: number) => new Date(2026, 10, day, 9).toISOString();
    const daily = {assignmentId: 4, templateTitle: '오픈 점검', repeat: 'DAILY',
      tasks: [{taskId: 1, completedAt: null}, {taskId: 2, completedAt: null}],
      completions: [
        {taskId: 1, completedAt: at(6), completedOn: '2026-11-06'},
        {taskId: 1, completedAt: at(5), completedOn: '2026-11-05'},
        {taskId: 2, completedAt: at(5), completedOn: '2026-11-05'},
      ]} as unknown as ChecklistAssignment;
    const days = buildCalendar({issues: [], shifts: [], notices: [], checklists: [daily]});
    expect(days.get('2026-11-05')?.checklists).toEqual([{assignmentId: 4, title: '오픈 점검', done: 2, total: 2}]);
    expect(days.get('2026-11-06')?.checklists[0]?.done).toBe(1);
  });
});

describe('month helpers', () => {
  it('lays a month out in whole Sunday-first weeks', () => {
    const weeks = monthGrid('2026-11');
    expect(weeks[0]?.[0]).toBe('2026-11-01');
    expect(weeks.every(week => week.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
    const february = monthGrid('2026-02');
    expect(february[0]?.[0]).toBe('2026-02-01');
    expect(monthGrid('2026-08')[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
  });

  it('crosses year boundaries and finds the last day', () => {
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
    expect(monthLastDay('2028-02')).toBe('2028-02-29');
  });
});
