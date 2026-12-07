import {expect, it} from 'vitest';
import {allowedAttendanceTypes, workedMinutes, type AttendanceRecord} from './workforceUi';
const event = (type: AttendanceRecord['type'], hour: number): AttendanceRecord => ({
  attendanceId: hour, storeId: 1, memberId: 2, type,
  recordedAt: `2026-10-01T${String(hour).padStart(2, '0')}:00:00`, memo: null, createdAt: '2026-10-01T00:00:00',
});

it('allows optional and repeated breaks and a second completed shift', () => {
  const records = [event('CLOCK_IN', 8), event('BREAK_START', 10), event('BREAK_END', 11),
    event('BREAK_START', 12), event('BREAK_END', 13), event('CLOCK_OUT', 14), event('CLOCK_IN', 16), event('CLOCK_OUT', 18)];
  expect(workedMinutes(records)).toBe(360);
  expect(allowedAttendanceTypes(records)).toEqual(['CLOCK_IN']);
  expect(allowedAttendanceTypes([event('CLOCK_IN', 8)])).toContain('CLOCK_OUT');
  expect(workedMinutes([event('CLOCK_IN', 8), event('CLOCK_OUT', 12)])).toBe(240);
});

it('rejects malformed and incomplete timelines', () => {
  expect(allowedAttendanceTypes([event('BREAK_START', 9)])).toEqual([]);
  expect(workedMinutes([event('CLOCK_IN', 9), event('BREAK_START', 12)])).toBe(0);
  expect(workedMinutes([event('CLOCK_IN', 12), event('CLOCK_OUT', 9)])).toBe(0);
});
