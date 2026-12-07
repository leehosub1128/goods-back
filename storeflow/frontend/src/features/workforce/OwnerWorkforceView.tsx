import React, {useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import type {AppIconName} from '../../components/AppIcon';
import {BottomSheet, Reveal} from '../../components/motion';
import {ActionButton, OutlinedField} from '../../components/PdfControls';
import {ChartBars, StatusPill} from '../../components/PdfData';
import {StatePanel} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {MonthlyPayroll, Shift, WorkforceRequestStatus} from './model';
import {attendanceLabel, requestStatus, requestTypeLabel, staffDisplayName, toMinutePrecision, workdays, workedMinutes} from './workforceUi';
import type {AttendanceRecord, WorkforceRequest} from './workforceUi';
import type {StaffOption} from '../issues/workspaceTypes';
import {workforceStyles as styles} from './workforceStyles';

type WageProps = {
  readonly staff: readonly StaffOption[];
  readonly staffLoading: boolean;
  readonly onWage: (staffId: number, hourlyWage: number) => void;
};

export function WageCard({staff, staffLoading, onWage}: WageProps) {
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [staffPickerOpen, setStaffPickerOpen] = useState(false);
  const [wage, setWage] = useState('');
  const selectedStaff = staff.find(member => member.memberId === selectedStaffId);
  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>시급 설정</Text>
      <Pressable accessibilityLabel={selectedStaff ? `${selectedStaff.name}, 직원 번호 ${selectedStaff.memberId} 선택` : '시급 설정 직원 선택'} accessibilityRole="button" onPress={() => setStaffPickerOpen(true)} style={styles.staffPickerButton}>
        <View style={styles.staffPickerOptionCopy}>
          <Text style={[styles.body, !selectedStaff && styles.staffPickerPlaceholder]}>{staffLoading ? '직원 목록을 불러오는 중입니다.' : selectedStaff?.name ?? '직원을 선택해 주세요'}</Text>
        </View>
        <AppIcon color={palette.royalBlue} name="chevron-down-outline" size={18} />
      </Pressable>
      <OutlinedField label="시급" keyboardType="number-pad" value={wage} onChangeText={setWage} />
      <ActionButton label="시급 저장" disabled={selectedStaffId === null || !Number(wage)} disabledReason="직원과 시급을 입력해 주세요." onPress={() => { if (selectedStaffId !== null) onWage(selectedStaffId, Number(wage)); }} />
      <BottomSheet closeLabel="직원 선택 창 닫기" onClose={() => setStaffPickerOpen(false)} visible={staffPickerOpen}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>직원 선택</Text>
        {staffLoading ? <StatePanel kind="loading" message="직원 목록을 불러오는 중입니다." /> : staff.length === 0 ? <StatePanel kind="empty" message="선택할 수 있는 직원이 없습니다." /> : staff.map(member => (
          <Pressable accessibilityLabel={`${member.name}, 직원 번호 ${member.memberId} 선택`} accessibilityRole="button" key={member.memberId} onPress={() => { setSelectedStaffId(member.memberId); setStaffPickerOpen(false); }} style={styles.staffPickerOption}>
            <View style={styles.staffPickerOptionCopy}><Text style={styles.strong}>{member.name}</Text></View>
            {selectedStaffId === member.memberId ? <AppIcon color={palette.royalBlue} name="checkmark-outline" size={20} /> : null}
          </Pressable>
        ))}
      </BottomSheet>
    </View>
  );
}

type AttendanceProps = {
  readonly records: readonly AttendanceRecord[];
  readonly staff: readonly StaffOption[];
  readonly shifts: readonly Shift[];
  readonly payroll: MonthlyPayroll;
  readonly month: string;
  readonly today: string;
  readonly selectedDate: string;
  readonly monthControl: React.ReactNode;
  readonly actionError: string;
  readonly onSelectDate: (date: string) => void;
  readonly onApprove: (staffId: number, date: string) => void;
  readonly onCorrect: (record: AttendanceRecord, recordedAt: string) => void;
};

const weekdayLabels = ['월', '화', '수', '목', '금', '토', '일'];

function addDays(date: string, days: number): string {
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

function weekOf(date: string): readonly string[] {
  const [year = 1970, month = 1, day = 1] = date.split('-').map(Number);
  const offset = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  return Array.from({length: 7}, (_, index) => addDays(date, index - offset));
}

function hours(minutes: number): string {
  if (minutes < 60) return `${minutes}분`;
  const whole = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${whole}시간 ${rest}분` : `${whole}시간`;
}

function dayStatus(shift: Shift | undefined, clockedIn: boolean, clockedOut: boolean, date: string, today: string): {readonly label: string; readonly tone: 'done' | 'error' | 'open' | 'pending'} {
  if (shift?.attendanceStatus === 'LATE') return {label: '지각', tone: 'error'};
  if (shift?.attendanceStatus === 'NO_SHOW') return {label: '결근', tone: 'error'};
  if (clockedIn && !clockedOut) return {label: '근무 중', tone: 'open'};
  if (clockedIn || shift?.attendanceStatus === 'ON_TIME') return {label: '정상 근무', tone: 'done'};
  return date > today ? {label: '근무 예정', tone: 'open'} : {label: '기록 없음', tone: 'pending'};
}

function Kpi({icon, tint, color, label, value, note}: {readonly icon: AppIconName; readonly tint: string; readonly color: string; readonly label: string; readonly value: string; readonly note: string}) {
  return (
    <View accessibilityLabel={`${label} ${value}`} style={styles.kpi}>
      <View style={[styles.kpiIcon, {backgroundColor: tint}]}><AppIcon color={color} name={icon} size={14} /></View>
      <Text numberOfLines={1} style={styles.kpiLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.kpiValue}>{value}</Text>
      <Text numberOfLines={1} style={styles.kpiNote}>{note}</Text>
    </View>
  );
}

function TimeCell({label, value, alert}: {readonly label: string; readonly value: string; readonly alert?: boolean}) {
  return (
    <View style={styles.timeCell}>
      <Text style={styles.timeCellLabel}>{label}</Text>
      <Text numberOfLines={1} style={[styles.timeCellValue, alert && styles.timeCellAlert]}>{value}</Text>
    </View>
  );
}

export function OwnerAttendance({records, staff, shifts, payroll, month, today, selectedDate, monthControl, actionError, onSelectDate, onApprove, onCorrect}: AttendanceProps) {
  const [editing, setEditing] = useState<AttendanceRecord | null>(null);
  const [recordedAt, setRecordedAt] = useState('');
  const days = workdays(records, month);
  const approvedKeys = new Set(payroll.approvals.map(approval => `${approval.memberId}:${approval.workDate}`));
  const week = weekOf(selectedDate);
  const recordedDays = new Set(records.map(record => record.recordedAt.slice(0, 10)));
  const dayShifts = shifts.filter(shift => shift.workDate === selectedDate);
  const dayRecords = records.filter(record => record.recordedAt.startsWith(selectedDate));
  const memberIds = [...new Set([...dayShifts.map(shift => shift.memberId), ...dayRecords.map(record => record.memberId)])];
  const rows = memberIds.map(memberId => {
    const own = dayRecords.filter(record => record.memberId === memberId).sort((left, right) => left.recordedAt.localeCompare(right.recordedAt));
    const clockIn = own.find(record => record.type === 'CLOCK_IN');
    const clockOut = [...own].reverse().find(record => record.type === 'CLOCK_OUT');
    const shift = dayShifts.find(item => item.memberId === memberId);
    return {memberId, clockIn, clockOut, minutes: workedMinutes(own), status: dayStatus(shift, Boolean(clockIn), Boolean(clockOut), selectedDate, today)};
  });
  const totalMinutes = rows.reduce((sum, row) => sum + row.minutes, 0);
  const late = rows.filter(row => row.status.label === '지각').length;
  const absent = rows.filter(row => row.status.label === '결근').length;
  const clockedIn = rows.filter(row => row.clockIn).length;
  const weekBars = week.map(date => ({label: date.slice(5).replace('-', '/'), value: new Set(records.filter(record => record.type === 'CLOCK_IN' && record.recordedAt.startsWith(date)).map(record => record.memberId)).size}));
  return (
    <>
      <View style={styles.weekStrip}>
        <Pressable accessibilityLabel="이전 주" accessibilityRole="button" hitSlop={6} onPress={() => onSelectDate(addDays(selectedDate, -7))} style={styles.weekArrow}><AppIcon color={palette.text} name="chevron-back-outline" size={14} /></Pressable>
        {week.map((date, index) => {
          const active = date === selectedDate;
          return (
            <Pressable accessibilityLabel={`${date} 근태 보기`} accessibilityRole="button" accessibilityState={{selected: active}} key={date} onPress={() => onSelectDate(date)} style={[styles.weekDay, active && styles.weekDayActive]}>
              <Text style={[styles.weekDayName, active && styles.weekDayTextActive]}>{weekdayLabels[index]}</Text>
              <Text style={[styles.weekDayNumber, active && styles.weekDayTextActive]}>{Number(date.slice(8))}</Text>
              <View aria-hidden style={[styles.weekDot, recordedDays.has(date) && styles.weekDotOn, recordedDays.has(date) && active && styles.weekDotActive]} />
            </Pressable>
          );
        })}
        <Pressable accessibilityLabel="다음 주" accessibilityRole="button" hitSlop={6} onPress={() => onSelectDate(addDays(selectedDate, 7))} style={styles.weekArrow}><AppIcon color={palette.text} name="chevron-forward-outline" size={14} /></Pressable>
      </View>
      <View style={styles.kpiRow}>
        <Kpi color={palette.royalBlue} icon="person-outline" label="출근 인원" note={`예정 ${dayShifts.length}명`} tint={palette.paleBlue} value={`${clockedIn}명`} />
        <Kpi color={palette.royalBlue} icon="time-outline" label="총 근무 시간" note="완료 근무 기준" tint={palette.paleBlue} value={totalMinutes < 60 ? `${totalMinutes}분` : `${Math.round(totalMinutes / 6) / 10}시간`} />
        <Kpi color={palette.statusPending} icon="time-outline" label="지각" note="선택한 날짜" tint={palette.paleOrange} value={`${late}명`} />
        <Kpi color={palette.danger} icon="alert" label="결근" note="선택한 날짜" tint={palette.paleRed} value={`${absent}명`} />
      </View>
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>직원별 근태 현황</Text>
        {rows.length === 0 ? <Text style={styles.meta}>이 날짜의 근무 일정과 근태 기록이 없습니다.</Text> : rows.map((row, index) => {
          const name = staff.find(member => member.memberId === row.memberId)?.name ?? `직원 ${row.memberId}`;
          return (
            <Reveal delay={Math.min(index, 8) * 60} distance={20} from="right" key={row.memberId}>
            <View accessibilityLabel={`${name} ${row.status.label}`} style={[styles.dayRow, index > 0 && styles.dayRowDivider]}>
              <View style={styles.dayAvatar}><Text style={styles.dayAvatarText}>{name.slice(0, 1)}</Text></View>
              <Text numberOfLines={1} style={styles.dayName}>{name}</Text>
              <TimeCell alert={row.status.label === '지각'} label="출근" value={row.clockIn ? row.clockIn.recordedAt.slice(11, 16) : '-'} />
              <TimeCell label="퇴근" value={row.clockOut ? row.clockOut.recordedAt.slice(11, 16) : '-'} />
              <TimeCell label="근무시간" value={row.minutes > 0 ? hours(row.minutes) : '-'} />
              <StatusPill label={row.status.label} tone={row.status.tone} />
            </View>
            </Reveal>
          );
        })}
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>근태 통계</Text>
        <Text style={styles.meta}>일별 근무 인원</Text>
        <ChartBars accessibilityLabel="일별 근무 인원" bars={weekBars} unit="명" />
      </View>
      {editing ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{staffDisplayName(editing.memberId, staff)} 근태 수정</Text>
          <Text style={styles.body}>{attendanceLabel(editing.type)}</Text>
          <OutlinedField label="기록 시각" placeholder="YYYY-MM-DDTHH:mm" value={recordedAt} onChangeText={setRecordedAt} />
          <View style={styles.actions}>
            <View style={styles.actionCell}><ActionButton label="취소" variant="outline" onPress={() => setEditing(null)} /></View>
            <View style={styles.actionCell}><ActionButton label="근태 수정 저장" onPress={() => onCorrect(editing, recordedAt)} /></View>
          </View>
        </View>
      ) : null}
      <Text accessibilityRole="header" style={styles.sectionTitle}>일별 근무 승인</Text>
      {monthControl}
      {days.length === 0 ? <StatePanel kind="empty" message="이번 달 근태 기록이 없습니다." /> : days.map(day => (
        <View key={`${day.memberId}:${day.date}`} style={styles.card}>
          <View style={styles.approvalHead}>
            <Text style={styles.strong}>{staff.find(member => member.memberId === day.memberId)?.name ?? `직원 ${day.memberId}`}</Text>
            <Text style={styles.meta}>{day.date.slice(5).replace('-', '/')}</Text>
          </View>
          <Text style={styles.meta}>{day.isComplete ? `기록 ${hours(day.minutes)}` : '완료되지 않은 근무'}</Text>
          <View style={styles.row}>
            {day.records.map(record => (
              <Pressable
                accessibilityLabel={`근태 ${record.attendanceId} 수정`}
                accessibilityRole="button"
                key={record.attendanceId}
                onPress={() => { setEditing(record); setRecordedAt(toMinutePrecision(record.recordedAt)); }}
                style={styles.recordChip}>
                <Text style={styles.recordChipText}>{attendanceLabel(record.type)} {record.recordedAt.slice(11, 16)}</Text>
                <AppIcon color={palette.royalBlue} name="create-outline" size={12} />
              </Pressable>
            ))}
          </View>
          {day.minutes > 0 && !approvedKeys.has(`${day.memberId}:${day.date}`) ? (
            <ActionButton label={`${staffDisplayName(day.memberId, staff)} ${day.date} 근무 승인`} onPress={() => onApprove(day.memberId, day.date)} />
          ) : null}
        </View>
      ))}
    </>
  );
}

type RequestProps = {
  readonly requests: readonly WorkforceRequest[];
  readonly staff: readonly StaffOption[];
  readonly actionError: string;
  readonly onDecision: (requestId: number, status: WorkforceRequestStatus) => void;
};

export function OwnerRequests({requests, staff, actionError, onDecision}: RequestProps) {
  return (
    <>
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
      {requests.length === 0 ? <StatePanel kind="empty" message="처리할 직원 요청이 없습니다." /> : requests.map(request => {
        const status = requestStatus(request.status);
        return (
          <View key={request.requestId} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.strong}>{staffDisplayName(request.memberId, staff)} · {requestTypeLabel(request.type)}</Text>
              <StatusPill label={status.label} tone={status.tone} />
            </View>
            <Text style={styles.body}>{request.requestedDate} · {request.details}</Text>
            {request.status === 'PENDING' ? (
              <View style={styles.actions}>
                <View style={styles.actionCell}><ActionButton label={`요청 ${request.requestId} 반려`} variant="outline" onPress={() => onDecision(request.requestId, 'REJECTED')} /></View>
                <View style={styles.actionCell}><ActionButton label={`요청 ${request.requestId} 승인`} onPress={() => onDecision(request.requestId, 'APPROVED')} /></View>
              </View>
            ) : null}
          </View>
        );
      })}
    </>
  );
}
