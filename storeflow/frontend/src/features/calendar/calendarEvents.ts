import {formatDate} from '../insights/periodRange';
import type {IssueResponse} from '../issues/model';
import type {NoticeResponse} from '../notices/types';
import type {Shift} from '../workforce/model';
import type {ChecklistAssignment} from '../insights/model';

export type CompletedChecklist = {readonly assignmentId: number; readonly title: string; readonly done: number; readonly total: number};

export type CalendarDay = {
  readonly processed: readonly IssueResponse[];
  readonly registered: readonly IssueResponse[];
  readonly shifts: readonly Shift[];
  readonly notices: readonly NoticeResponse[];
  readonly checklists: readonly CompletedChecklist[];
};

export const emptyDay: CalendarDay = {processed: [], registered: [], shifts: [], notices: [], checklists: []};

export function dayKey(value: string): string {
  return formatDate(new Date(value));
}

/** The moment an issue was first handled. A review-approved issue counts on the day work finished. */
export function processedAt(issue: IssueResponse): string | null {
  return issue.resolvedAt ?? issue.closedAt;
}

export function buildCalendar(input: {
  readonly issues: readonly IssueResponse[];
  readonly shifts: readonly Shift[];
  readonly notices: readonly NoticeResponse[];
  readonly checklists: readonly ChecklistAssignment[];
}): ReadonlyMap<string, CalendarDay> {
  const days = new Map<string, CalendarDay>();
  const add = (date: string, change: (day: CalendarDay) => CalendarDay) => days.set(date, change(days.get(date) ?? emptyDay));
  for (const issue of input.issues) {
    add(dayKey(issue.createdAt), day => ({...day, registered: [...day.registered, issue]}));
    const handled = processedAt(issue);
    if (handled) add(dayKey(handled), day => ({...day, processed: [...day.processed, issue]}));
  }
  for (const shift of input.shifts) add(shift.workDate, day => ({...day, shifts: [...day.shifts, shift]}));
  for (const notice of input.notices) add(dayKey(notice.createdAt), day => ({...day, notices: [...day.notices, notice]}));
  for (const assignment of input.checklists) {
    // Daily checklists repeat, so history comes from every completion, not today's task state.
    const stamps = assignment.completions.length > 0
      ? assignment.completions.map(item => item.completedAt)
      : assignment.tasks.flatMap(task => task.completedAt ? [task.completedAt] : []);
    const perDay = new Map<string, number>();
    for (const stamp of stamps) {
      const date = dayKey(stamp);
      perDay.set(date, (perDay.get(date) ?? 0) + 1);
    }
    for (const [date, done] of perDay) {
      add(date, day => ({...day, checklists: [...day.checklists, {assignmentId: assignment.assignmentId, title: assignment.templateTitle, done, total: assignment.tasks.length}]}));
    }
  }
  return days;
}

/** Whole weeks covering a month, Sunday first. Days outside the month are null. */
export function monthGrid(month: string): readonly (readonly (string | null)[])[] {
  const [year = 1970, monthNumber = 1] = month.split('-').map(Number);
  const leading = new Date(year, monthNumber - 1, 1).getDay();
  const length = new Date(year, monthNumber, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({length: leading}, () => null),
    ...Array.from({length}, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({length: cells.length / 7}, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

export function shiftMonthKey(month: string, offset: number): string {
  const [year = 1970, monthNumber = 1] = month.split('-').map(Number);
  const next = new Date(year, monthNumber - 1 + offset, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLastDay(month: string): string {
  const [year = 1970, monthNumber = 1] = month.split('-').map(Number);
  return `${month}-${String(new Date(year, monthNumber, 0).getDate()).padStart(2, '0')}`;
}
