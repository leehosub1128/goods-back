import type {z} from 'zod';
import type {
  approvalSchema,
  attendanceResponseSchema,
  workforceRequestSchema,
} from './model';
import type {AttendanceType, Shift, ShiftAttendanceStatus, ShiftStatus, WorkforceRequestStatus, WorkforceRequestType} from './model';
import type {StaffOption} from '../issues/workspaceTypes';

export type AttendanceRecord = z.output<typeof attendanceResponseSchema>;
export type WorkforceRequest = z.output<typeof workforceRequestSchema>;
export type Approval = z.output<typeof approvalSchema>;

export function staffDisplayName(memberId: number, staff: readonly StaffOption[]): string {
  const member = staff.find(option => option.memberId === memberId);
  return member ? `${member.name} · 직원 ${member.memberId}` : `직원 ${memberId}`;
}


export function todayRecords(records: readonly AttendanceRecord[], memberId: number, today: string) {
  return records
    .filter(record => record.memberId === memberId && record.recordedAt.slice(0, 10) === today)
    .sort((left, right) => left.recordedAt.localeCompare(right.recordedAt));
}

export function allowedAttendanceTypes(records: readonly AttendanceRecord[]): readonly AttendanceType[] {
  let allowed: readonly AttendanceType[] = ['CLOCK_IN'];
  for (const record of records) {
    if (!allowed.includes(record.type)) return [];
    allowed = record.type === 'CLOCK_OUT' ? ['CLOCK_IN']
      : record.type === 'BREAK_START' ? ['BREAK_END'] : ['BREAK_START', 'CLOCK_OUT'];
  }
  return allowed;
}

export function nextAttendanceType(records: readonly AttendanceRecord[]): AttendanceType | null {
  return allowedAttendanceTypes(records)[0] ?? null;
}

function isCompleteShift(records: readonly AttendanceRecord[]): boolean {
  return allowedAttendanceTypes(records).length > 0 && records.at(-1)?.type === 'CLOCK_OUT';
}

export function workedMinutes(records: readonly AttendanceRecord[]): number {
  if (!isCompleteShift(records)) return 0;
  let milliseconds = 0;
  for (let index = 1; index < records.length; index++) {
    const previous = records[index - 1];
    const duration = new Date(records[index].recordedAt).getTime() - new Date(previous.recordedAt).getTime();
    if (!Number.isFinite(duration) || duration <= 0) return 0;
    if (previous.type === 'CLOCK_IN' || previous.type === 'BREAK_END') milliseconds += duration;
  }
  return Math.floor(milliseconds / 60000);
}

export type Workday = {
  readonly memberId: number;
  readonly date: string;
  readonly records: readonly AttendanceRecord[];
  readonly minutes: number;
  readonly isComplete: boolean;
};

export function workdays(records: readonly AttendanceRecord[], month: string): readonly Workday[] {
  const grouped = new Map<string, AttendanceRecord[]>();
  records.filter(record => record.recordedAt.startsWith(month)).forEach(record => {
    const date = record.recordedAt.slice(0, 10);
    const key = `${record.memberId}:${date}`;
    grouped.set(key, [...(grouped.get(key) ?? []), record]);
  });
  return [...grouped.values()].map(day => {
    const ordered = [...day].sort((left, right) => left.recordedAt.localeCompare(right.recordedAt));
    return {memberId: ordered[0]?.memberId ?? 0, date: ordered[0]?.recordedAt.slice(0, 10) ?? '', records: ordered, minutes: workedMinutes(ordered), isComplete: isCompleteShift(ordered)};
  }).sort((left, right) => `${right.date}:${right.memberId}`.localeCompare(`${left.date}:${left.memberId}`));
}

export function attendanceLabel(type: AttendanceType): string {
  switch (type) {
    case 'CLOCK_IN': return '출근';
    case 'BREAK_START': return '휴게 시작';
    case 'BREAK_END': return '휴게 종료';
    case 'CLOCK_OUT': return '퇴근';
  }
}

export function requestTypeLabel(type: WorkforceRequestType): string {
  switch (type) {
    case 'SHIFT_CHANGE': return '근무 변경';
    case 'TIME_OFF': return '휴무';
    case 'OTHER': return '기타';
  }
}

export function requestStatus(status: WorkforceRequestStatus): {readonly label: string; readonly tone: 'pending' | 'done' | 'error'} {
  switch (status) {
    case 'PENDING': return {label: '대기', tone: 'pending'};
    case 'APPROVED': return {label: '승인', tone: 'done'};
    case 'REJECTED': return {label: '반려', tone: 'error'};
  }
}

export function timeLabel(value: string): string {
  return value.slice(11, 16);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number);
  const shifted = new Date(year, mon - 1 + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
}

// Backend LocalDateTime values carry microsecond precision (e.g. "...T13:23:02.603504"),
// which is unreadable and error-prone to hand-edit. Minute precision round-trips fine —
// Jackson's default LocalDateTime parsing accepts seconds/fraction as optional.
export function toMinutePrecision(value: string): string {
  return value.slice(0, 16);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '요청을 처리하지 못했습니다.';
}

export const trackStartHour = 6;
export const trackEndHour = 24;

export function shiftDate(date: string, delta: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(year, month - 1, day + delta);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}-${String(shifted.getDate()).padStart(2, '0')}`;
}

export function dateRange(start: string, days: number): readonly string[] {
  return Array.from({length: days}, (_, index) => shiftDate(start, index));
}

export function shiftTimeLabel(value: string): string {
  return value.slice(0, 5);
}

function minutesOfDay(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

export function blockBounds(startTime: string, endTime: string): {readonly left: number; readonly width: number} {
  const trackStart = trackStartHour * 60;
  const trackWidth = (trackEndHour - trackStartHour) * 60;
  const start = Math.max(trackStart, Math.min(minutesOfDay(startTime), trackStart + trackWidth));
  const end = Math.max(start, Math.min(minutesOfDay(endTime), trackStart + trackWidth));
  return {
    left: ((start - trackStart) / trackWidth) * 100,
    width: Math.max(((end - start) / trackWidth) * 100, 4),
  };
}

export function shiftStatusLabel(status: ShiftStatus): {readonly label: string; readonly tone: 'open' | 'pending' | 'done'} {
  switch (status) {
    case 'SCHEDULED': return {label: '근무', tone: 'open'};
    case 'SUBSTITUTE_NEEDED': return {label: '대타 구함', tone: 'pending'};
    case 'SUBSTITUTE_ASSIGNED': return {label: '대타 배정', tone: 'done'};
  }
}

export function attendanceStatusLabel(status: ShiftAttendanceStatus): string {
  switch (status) {
    case 'ON_TIME': return '정상';
    case 'LATE': return '지각';
    case 'NO_SHOW': return '노쇼';
  }
}

export function koreanDayLabel(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  return ['일', '월', '화', '수', '목', '금', '토'][new Date(year, month - 1, day).getDay()];
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function shiftsPdfHtml(month: string, shifts: readonly Shift[]): string {
  const rows = shifts.map(shift => `<tr>
    <td>${shift.workDate}</td>
    <td>${koreanDayLabel(shift.workDate)}</td>
    <td>${escapeHtml(shift.memberName)}</td>
    <td>${shiftTimeLabel(shift.startTime)}~${shiftTimeLabel(shift.endTime)}</td>
    <td>${shiftStatusLabel(shift.status).label}</td>
    <td>${shift.substituteMemberName ? escapeHtml(shift.substituteMemberName) : ''}</td>
  </tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8" />
    <style>
      body { font-family: -apple-system, Roboto, sans-serif; padding: 16px; color: #1a2233; }
      h1 { font-size: 18px; margin-bottom: 12px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #d7dde6; padding: 6px 8px; text-align: left; }
      th { background: #f2f4f7; }
    </style>
  </head><body>
    <h1>근무표 · ${escapeHtml(month)}</h1>
    <table>
      <thead><tr><th>날짜</th><th>요일</th><th>직원</th><th>시간</th><th>상태</th><th>대타</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </body></html>`;
}

export function workingMemberId(shift: Shift): number {
  return shift.status === 'SUBSTITUTE_ASSIGNED' && shift.substituteMemberId !== null
    ? shift.substituteMemberId
    : shift.memberId;
}
