import {describe, expect, it} from 'vitest';
import type {Shift} from './model';
import {attendanceStatusLabel, blockBounds, dateRange, koreanDayLabel, shiftDate, shiftsPdfHtml, workingMemberId} from './workforceUi';

const shift = (overrides: Partial<Shift> = {}): Shift => ({
  shiftId: 1,
  storeId: 2,
  memberId: 7,
  memberName: '김알바',
  workDate: '2026-08-20',
  startTime: '09:00:00',
  endTime: '18:00:00',
  status: 'SCHEDULED',
  substituteMemberId: null,
  substituteMemberName: null,
  substituteNote: null,
  version: 0,
  attendanceStatus: null,
  ...overrides,
});

describe('schedule time blocking', () => {
  it('places a shift proportionally inside the 06:00-24:00 track', () => {
    // 09:00 is 3h into an 18h track; 09:00-18:00 spans 9h of it.
    expect(blockBounds('09:00:00', '18:00:00')).toEqual({left: (3 / 18) * 100, width: (9 / 18) * 100});
  });

  it('clamps a shift that starts before the track opens so it never overflows the row', () => {
    const bounds = blockBounds('04:00:00', '08:00:00');
    expect(bounds.left).toBe(0);
    expect(bounds.width).toBeCloseTo((2 / 18) * 100);
  });

  it('keeps a zero-length shift wide enough to stay tappable', () => {
    expect(blockBounds('09:00:00', '09:00:00').width).toBe(4);
  });

  it('moves the schedule anchor across a month boundary', () => {
    expect(shiftDate('2026-08-31', 1)).toBe('2026-09-01');
    expect(shiftDate('2026-09-01', -1)).toBe('2026-08-31');
  });

  it('builds the visible day range for the 3-day view', () => {
    expect(dateRange('2026-08-30', 3)).toEqual(['2026-08-30', '2026-08-31', '2026-09-01']);
  });

  it('attributes an assigned shift to the substitute rather than the original member', () => {
    expect(workingMemberId(shift())).toBe(7);
    expect(workingMemberId(shift({status: 'SUBSTITUTE_NEEDED'}))).toBe(7);
    expect(workingMemberId(shift({status: 'SUBSTITUTE_ASSIGNED', substituteMemberId: 9}))).toBe(9);
  });

  it('labels each attendance status in Korean', () => {
    expect(attendanceStatusLabel('ON_TIME')).toBe('정상');
    expect(attendanceStatusLabel('LATE')).toBe('지각');
    expect(attendanceStatusLabel('NO_SHOW')).toBe('노쇼');
  });

  it('labels the day of week for an ISO date', () => {
    expect(koreanDayLabel('2026-08-20')).toBe('목');
    expect(koreanDayLabel('2026-08-23')).toBe('일');
  });

  it('builds a PDF-ready HTML table and escapes member names', () => {
    const html = shiftsPdfHtml('2026-08', [shift({memberName: '<script>alert(1)</script>'})]);
    expect(html).toContain('근무표 · 2026-08');
    expect(html).toContain('2026-08-20');
    expect(html).toContain('09:00~18:00');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
