import {z} from 'zod';

export const attendanceTypeSchema = z.enum(['CLOCK_IN', 'CLOCK_OUT', 'BREAK_START', 'BREAK_END']);
export const workforceRequestTypeSchema = z.enum(['SHIFT_CHANGE', 'TIME_OFF', 'OTHER']);
export const workforceRequestStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);
export const shiftStatusSchema = z.enum(['SCHEDULED', 'SUBSTITUTE_NEEDED', 'SUBSTITUTE_ASSIGNED']);
export const shiftAttendanceStatusSchema = z.enum(['ON_TIME', 'LATE', 'NO_SHOW']);
const dateSchema = z.iso.date();
const dateTimeSchema = z.iso.datetime({local: true, offset: true});
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const timeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);

export const attendanceResponseSchema = z.object({
  attendanceId: z.number().int().positive(), storeId: z.number().int().positive(),
  memberId: z.number().int().positive(), type: attendanceTypeSchema,
  recordedAt: dateTimeSchema, memo: z.string().nullable(), createdAt: dateTimeSchema,
}).readonly();

export const workforceProfileSchema = z.object({
  storeId: z.number().int().positive(), memberId: z.number().int().positive(),
  hourlyWage: z.number().int().positive(),
}).readonly();

export const workforceRequestSchema = z.object({
  requestId: z.number().int().positive(), storeId: z.number().int().positive(),
  memberId: z.number().int().positive(), type: workforceRequestTypeSchema,
  requestedDate: dateSchema, details: z.string(), status: workforceRequestStatusSchema,
  decidedBy: z.number().int().positive().nullable(), decidedAt: dateTimeSchema.nullable(),
  createdAt: dateTimeSchema,
}).readonly();

export const approvalSchema = z.object({
  approvalId: z.number().int().positive(), memberId: z.number().int().positive(),
  workDate: dateSchema, approvedMinutes: z.number().int().nonnegative(),
  wageSnapshot: z.number().int().nonnegative(),
}).readonly();

export const monthlyPayrollSchema = z.object({
  month: monthSchema, approvedMinutes: z.number().int().nonnegative(),
  estimatedPreTaxKrw: z.number().int().nonnegative(), approvals: z.array(approvalSchema).readonly(),
}).readonly();

export const shiftSchema = z.object({
  shiftId: z.number().int().positive(), storeId: z.number().int().positive(),
  memberId: z.number().int().positive(), memberName: z.string(),
  workDate: dateSchema, startTime: timeSchema, endTime: timeSchema,
  status: shiftStatusSchema,
  substituteMemberId: z.number().int().positive().nullable(),
  substituteMemberName: z.string().nullable(),
  substituteNote: z.string().nullable(),
  version: z.number().int().nonnegative(),
  attendanceStatus: shiftAttendanceStatusSchema.nullable(),
}).readonly();

export type AttendanceType = z.output<typeof attendanceTypeSchema>;
export type WorkforceRequestType = z.output<typeof workforceRequestTypeSchema>;
export type WorkforceRequestStatus = z.output<typeof workforceRequestStatusSchema>;
export type MonthlyPayroll = z.output<typeof monthlyPayrollSchema>;
export type ShiftStatus = z.output<typeof shiftStatusSchema>;
export type ShiftAttendanceStatus = z.output<typeof shiftAttendanceStatusSchema>;
export type Shift = z.output<typeof shiftSchema>;

export function formatAttendanceType(type: AttendanceType): string {
  switch (type) {
    case 'CLOCK_IN': return '출근';
    case 'CLOCK_OUT': return '퇴근';
    case 'BREAK_START': return '휴게 시작';
    case 'BREAK_END': return '휴게 종료';
    default: return assertNever(type);
  }
}

export function formatPayroll(payroll: MonthlyPayroll): string {
  return `${payroll.approvedMinutes.toLocaleString('ko-KR')}분 · ${formatKrw(payroll.estimatedPreTaxKrw)}`;
}

export function formatKrw(value: number): string {
  return new Intl.NumberFormat('ko-KR', {style: 'currency', currency: 'KRW', maximumFractionDigits: 0}).format(value);
}

export function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${year}.${month}.${day}`;
}

function assertNever(value: never): never {
  throw new TypeError(`Unexpected attendance type: ${String(value)}`);
}
