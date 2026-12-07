import React, {useState} from 'react';
import {Modal, Pressable, Text, View} from 'react-native';
import {AppIcon} from '../../components/AppIcon';
import {ActionButton, OutlinedField, SegmentedTabs} from '../../components/PdfControls';
import {StatusPill} from '../../components/PdfData';
import {StatePanel} from '../../components/PdfLayout';
import {palette, radius, spacing, stroke, typography} from '../../theme/palette';
import type {StaffOption} from '../issues/workspaceTypes';
import type {MonthlyPayroll, WorkforceRequestType} from './model';
import {
  attendanceLabel,
  allowedAttendanceTypes,
  requestStatus,
  requestTypeLabel,
  staffDisplayName,
  timeLabel,
  todayRecords,
} from './workforceUi';
import type {AttendanceRecord, WorkforceRequest} from './workforceUi';
import {workforceStyles as styles} from './workforceStyles';

type Props = {
  readonly memberId: number;
  readonly today: string;
  readonly records: readonly AttendanceRecord[];
  readonly requests: readonly WorkforceRequest[];
  readonly payroll: MonthlyPayroll;
  readonly actionError: string;
  readonly onClock: (type: AttendanceRecord['type']) => void;
  readonly onRequest: (input: {readonly type: WorkforceRequestType; readonly requestedDate: string; readonly details: string}) => Promise<boolean>;
};

const requestTypes = [
  {key: 'SHIFT_CHANGE', label: '근무 변경'},
  {key: 'TIME_OFF', label: '휴무'},
  {key: 'OTHER', label: '기타'},
] as const;

export function StaffAttendance({memberId, today, records, actionError, onClock}: Pick<Props, 'memberId' | 'today' | 'records' | 'actionError' | 'onClock'>) {
  const current = todayRecords(records, memberId, today);
  const actions = allowedAttendanceTypes(current);
  const next = actions[0];
  return (
    <>
      <View style={styles.summary}>
        <Text style={styles.eyebrow}>오늘의 근무</Text>
        <Text style={styles.title}>{current.at(-1)?.type === 'CLOCK_OUT' ? '근무 완료 · 추가 출근 가능' : next ? `${attendanceLabel(next)} 기록 대기` : '근무 기록'}</Text>
        <Text style={styles.body}>현재 상태에 맞는 다음 근태 기록만 선택할 수 있습니다.</Text>
      </View>
      <View style={styles.timeline}>
        <Text style={styles.sectionTitle}>오늘 타임라인</Text>
        {current.length === 0 ? <Text style={styles.meta}>오늘 기록이 없습니다.</Text> : current.map(record => (
          <View accessibilityLabel={`${timeLabel(record.recordedAt)} ${attendanceLabel(record.type)}`} key={record.attendanceId} style={styles.timelineRow}>
            <Text aria-hidden style={styles.eyebrow}>•</Text>
            <Text style={styles.timelineTime}>{timeLabel(record.recordedAt)}</Text>
            <Text style={styles.strong}>{attendanceLabel(record.type)}</Text>
          </View>
        ))}
      </View>
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
      {actions.map(type => <ActionButton key={type} label={`${attendanceLabel(type)} 기록`} onPress={() => onClock(type)} />)}
    </>
  );
}

export function StaffRequests({requests, actionError, onRequest}: Pick<Props, 'requests' | 'actionError' | 'onRequest'>) {
  const [type, setType] = useState<WorkforceRequestType>('TIME_OFF');
  const [date, setDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()));
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const monthDays = daysInMonth(visibleMonth);
  const leadingDays = visibleMonth.getDay();
  const selectedDate = date ? parseDateOnly(date) : null;
  const today = formatDateOnly(new Date());

  function openCalendar() {
    setVisibleMonth(startOfMonth(selectedDate ?? new Date()));
    setCalendarOpen(true);
  }

  async function submit() {
    if (submitting || !date || !details.trim()) return;
    setSubmitting(true);
    try {
      const saved = await onRequest({type, requestedDate: date, details: details.trim()});
      if (saved) {
        setDate('');
        setDetails('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Text style={styles.sectionTitle}>내 요청</Text>
      <SegmentedTabs accessibilityLabel="요청 유형" activeKey={type} options={requestTypes} onChange={key => setType(key === 'SHIFT_CHANGE' || key === 'OTHER' ? key : 'TIME_OFF')} />
      <View style={styles.fieldWrap}>
        <Text style={styles.fieldLabel}>요청일</Text>
        <Pressable accessibilityLabel={date ? `요청일 ${date} 선택` : '요청일 선택'} accessibilityRole="button" onPress={openCalendar} style={styles.datePickerButton}>
          <Text style={[styles.datePickerText, !date && styles.datePickerPlaceholder]}>{date || '날짜를 선택해 주세요'}</Text>
          <AppIcon color={palette.royalBlue} name="calendar-outline" size={22} />
        </Pressable>
      </View>
      <OutlinedField label="요청 내용" value={details} multiline maxLength={300} onChangeText={setDetails} />
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}
      <ActionButton label={submitting ? '요청 보내는 중…' : '요청 보내기'} disabled={submitting || !date || !details.trim()} disabledReason={!submitting && (!date || !details.trim()) ? '요청일과 내용을 입력해 주세요.' : undefined} onPress={() => void submit()} />
      <Text style={styles.sectionTitle}>요청 내역</Text>
      {requests.length === 0 ? <StatePanel kind="empty" message="등록된 요청이 없습니다." /> : requests.map(request => {
        const status = requestStatus(request.status);
        return (
          <View key={request.requestId} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.strong}>{requestTypeLabel(request.type)}</Text>
              <StatusPill label={status.label} tone={status.tone} />
            </View>
            <Text style={styles.body}>{request.requestedDate} · {request.details}</Text>
          </View>
        );
      })}
      <Modal animationType="slide" onRequestClose={() => setCalendarOpen(false)} transparent visible={calendarOpen}>
        <View style={styles.calendarScrim}>
          <View accessibilityLabel="요청일 달력" style={styles.calendarPanel}>
            <View style={styles.calendarHeader}>
              <Pressable accessibilityLabel="이전 달" accessibilityRole="button" onPress={() => setVisibleMonth(month => shiftMonth(month, -1))} style={styles.calendarArrow}>
                <AppIcon color={palette.royalBlue} name="chevron-back-outline" size={22} />
              </Pressable>
              <Text accessibilityRole="header" style={styles.calendarMonth}>{new Intl.DateTimeFormat('ko-KR', {year: 'numeric', month: 'long'}).format(visibleMonth)}</Text>
              <Pressable accessibilityLabel="다음 달" accessibilityRole="button" onPress={() => setVisibleMonth(month => shiftMonth(month, 1))} style={styles.calendarArrow}>
                <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={22} />
              </Pressable>
            </View>
            <View style={styles.calendarGrid}>
              {['일', '월', '화', '수', '목', '금', '토'].map((weekday, index) => (
                <Text key={weekday} style={[styles.calendarWeekday, index === 0 && styles.calendarSunday, index === 6 && styles.calendarSaturday]}>{weekday}</Text>
              ))}
              {Array.from({length: leadingDays}, (_, index) => <View key={`blank-${index}`} style={styles.calendarDay} />)}
              {monthDays.map(day => {
                const dayDate = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
                const dayValue = formatDateOnly(dayDate);
                const isSelected = dayValue === date;
                const isToday = dayValue === today;
                return (
                  <Pressable
                    accessibilityLabel={`${visibleMonth.getFullYear()}년 ${visibleMonth.getMonth() + 1}월 ${day}일`}
                    accessibilityRole="button"
                    accessibilityState={{selected: isSelected}}
                    key={dayValue}
                    onPress={() => { setDate(dayValue); setCalendarOpen(false); }}
                    style={[styles.calendarDay, isSelected && styles.calendarDaySelected, isToday && !isSelected && styles.calendarDayToday]}>
                    <Text style={[styles.calendarDayText, isSelected && styles.calendarDayTextSelected]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.calendarFooter}>
              <Pressable accessibilityRole="button" onPress={() => setCalendarOpen(false)} style={styles.calendarCancel}>
                <Text style={styles.calendarCancelText}>닫기</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => { setDate(today); setVisibleMonth(startOfMonth(new Date())); setCalendarOpen(false); }} style={styles.calendarToday}>
                <Text style={styles.calendarTodayText}>오늘</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function formatDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return formatDateOnly(parsed) === value ? parsed : null;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function shiftMonth(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function daysInMonth(date: Date): number[] {
  return Array.from({length: new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()}, (_, index) => index + 1);
}

export function PayrollView({payroll, staff}: Pick<Props, 'payroll'> & {readonly staff: readonly StaffOption[]}) {
  return (
    <>
      <View style={styles.metrics}>
        <View style={styles.card}><Text style={styles.strong}>승인 {payroll.approvedMinutes.toLocaleString('ko-KR')}분</Text></View>
        <View style={styles.card}><Text style={styles.strong}>세전 예상액 {new Intl.NumberFormat('ko-KR', {style: 'currency', currency: 'KRW', maximumFractionDigits: 0}).format(payroll.estimatedPreTaxKrw)}</Text></View>
      </View>
      <Text style={styles.limitation}>승인된 근무와 승인 당시 시급만 반영한 세전 예상액입니다. 세금, 주휴·연장·야간수당 등 법정 계산과 실제 지급액은 포함하지 않습니다.</Text>
      {payroll.approvals.length === 0 ? <StatePanel kind="empty" message="승인된 근무 시간이 없습니다." /> : payroll.approvals.map(approval => (
        <View key={approval.approvalId} style={styles.card}>
          <Text style={styles.strong}>{approval.workDate} · {staffDisplayName(approval.memberId, staff)}</Text>
          <Text style={styles.body}>승인 {approval.approvedMinutes.toLocaleString('ko-KR')}분</Text>
          <Text style={styles.meta}>시급 스냅샷 {new Intl.NumberFormat('ko-KR', {style: 'currency', currency: 'KRW', maximumFractionDigits: 0}).format(approval.wageSnapshot)}</Text>
        </View>
      ))}
    </>
  );
}
