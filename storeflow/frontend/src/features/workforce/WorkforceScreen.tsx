import {StoreLocationPicker} from './StoreLocationPicker';
import {currentLocation} from './currentLocation';
import {confirmDestructive} from '../../utils/alert';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, Text, View} from 'react-native';
import {attendancesApi} from '../../api/attendancesApi';
import {storesApi} from '../../api/storesApi';
import {isPdfExportAvailable, workforceApi} from '../../api/workforceApi';
import {AppIcon} from '../../components/AppIcon';
import {Header, SegmentedTabs} from '../../components/PdfControls';
import {StatePanel} from '../../components/PdfLayout';
import {palette} from '../../theme/palette';
import type {MemberRole} from '../../types/models';
import {OwnerAttendance, OwnerRequests, WageCard} from './OwnerWorkforceView';
import {ScheduleView} from './ScheduleView';
import {PayrollView, StaffAttendance, StaffRequests} from './StaffWorkforceView';
import type {MonthlyPayroll, Shift, WorkforceRequestStatus, WorkforceRequestType} from './model';
import type {StaffOption} from '../issues/workspaceTypes';
import {dateRange, errorMessage, shiftMonth, staffDisplayName} from './workforceUi';
import type {AttendanceRecord, WorkforceRequest} from './workforceUi';
import {workforceStyles as styles} from './workforceStyles';

type Tab = 'attendance' | 'schedule' | 'requests' | 'payroll';

type Props = {
  readonly token: string;
  readonly storeId: number;
  readonly memberId: number;
  readonly role: MemberRole;
  readonly today?: string;
  readonly month?: string;
  readonly initialTab?: Tab;
  readonly refreshToken?: number;
  readonly onBack?: () => void;
};

const emptyPayroll = (month: string): MonthlyPayroll => ({
  month,
  approvedMinutes: 0,
  estimatedPreTaxKrw: 0,
  approvals: [],
});

export function WorkforceScreen({token, storeId, memberId, role, today, month, initialTab, refreshToken, onBack}: Props) {
  const currentToday = today ?? new Date().toLocaleDateString('sv-SE', {timeZone: 'Asia/Seoul'});
  const [monthOffset, setMonthOffset] = useState(0);
  const currentMonth = shiftMonth(month ?? currentToday.slice(0, 7), monthOffset);
  const [tab, setTab] = useState<Tab>(() => initialTab === 'requests' || initialTab === 'schedule' || (initialTab === 'payroll' && role === 'OWNER') ? initialTab : 'attendance');
  const [records, setRecords] = useState<readonly AttendanceRecord[]>([]);
  const [requests, setRequests] = useState<readonly WorkforceRequest[]>([]);
  const [payroll, setPayroll] = useState<MonthlyPayroll>(() => emptyPayroll(currentMonth));
  const [shifts, setShifts] = useState<readonly Shift[]>([]);
  const [staff, setStaff] = useState<readonly StaffOption[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [anchorDate, setAnchorDate] = useState(currentToday);
  const [span, setSpan] = useState<1 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [pdfSupported, setPdfSupported] = useState(false);
  const loadedScope = useRef<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    isPdfExportAvailable().then(available => { if (!cancelled) setPdfSupported(available); });
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(async (showLoading: boolean) => {
    if (showLoading) setLoading(true);
    setPageError('');
    try {
      const payrollRequest = role === 'OWNER'
        ? workforceApi.getMonthlyPayroll(token, storeId, currentMonth)
        : Promise.resolve(emptyPayroll(currentMonth));
      const [nextRecords, nextRequests, nextPayroll] = await Promise.all([
        attendancesApi.getAttendanceRecords(token, storeId),
        workforceApi.getWorkforceRequests(token, storeId),
        payrollRequest,
      ]);
      setRecords(nextRecords);
      setRequests(nextRequests);
      setPayroll(nextPayroll);
    } catch (error) {
      setPageError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [currentMonth, role, storeId, token]);

  const scopeKey = `${token}\u0000${storeId}\u0000${memberId}\u0000${role}\u0000${currentMonth}`;
  useEffect(() => {
    const scopeChanged = loadedScope.current !== scopeKey;
    loadedScope.current = scopeKey;
    void load(scopeChanged);
  }, [load, refreshToken, scopeKey]);

  const days = dateRange(anchorDate, span);
  const rangeFrom = days[0];
  const rangeTo = days[days.length - 1];
  useEffect(() => {
    if (!token) return;
    let current = true;
    setStaffLoading(true);
    void Promise.all([
      workforceApi.getShifts(token, storeId, rangeFrom, rangeTo),
      storesApi.getStaff(token, storeId),
    ]).then(([nextShifts, nextStaff]) => {
      if (!current) return;
      setShifts(nextShifts);
      setStaff(nextStaff);
    }).catch(error => { if (current) setActionError(errorMessage(error)); })
      .finally(() => { if (current) setStaffLoading(false); });
    return () => { current = false; };
  }, [rangeFrom, rangeTo, refreshToken, storeId, token]);

  const run = async (operation: () => Promise<void>) => {
    setActionError('');
    setNotice('');
    try {
      await operation();
    } catch (error) {
      setActionError(errorMessage(error));
    }
  };

  const clock = (type: AttendanceRecord['type']) => void run(async () => {
    const location = type === 'CLOCK_IN' || type === 'CLOCK_OUT' ? await currentLocation() : {};
    const created = await attendancesApi.createAttendanceRecord(token, storeId, {type, ...location});
    setRecords(current => [...current, created].sort((left, right) => left.recordedAt.localeCompare(right.recordedAt)));
  });

  const createRequest = async (input: {readonly type: WorkforceRequestType; readonly requestedDate: string; readonly details: string}): Promise<boolean> => {
    setActionError('');
    setNotice('');
    try {
      const created = await workforceApi.createWorkforceRequest(token, storeId, input);
      setRequests(current => [created, ...current]);
      setNotice('요청을 보냈습니다.');
      return true;
    } catch (error) {
      setActionError(errorMessage(error));
      return false;
    }
  };

  const decide = (requestId: number, status: WorkforceRequestStatus) => void run(async () => {
    const decided = await workforceApi.decideWorkforceRequest(token, storeId, requestId, status);
    setRequests(current => current.map(request => request.requestId === requestId ? decided : request));
  });

  const approve = (staffId: number, date: string) => void run(async () => {
    await workforceApi.approveWorkday(token, storeId, staffId, date);
    setPayroll(await workforceApi.getMonthlyPayroll(token, storeId, currentMonth));
    setNotice(`${date} 근무를 승인했습니다.`);
  });

  const correct = (record: AttendanceRecord, recordedAt: string) => void run(async () => {
    const updated = await attendancesApi.updateAttendanceRecord(token, storeId, record.attendanceId, {
      type: record.type,
      recordedAt,
      memo: record.memo ?? '',
    });
    setRecords(current => current.map(item => item.attendanceId === record.attendanceId ? updated : item));
    setNotice('근태 기록을 수정했습니다.');
  });

  const createShift = (input: {readonly memberId: number; readonly workDate: string; readonly startTime: string; readonly endTime: string}) => void run(async () => {
    const created = await workforceApi.createShift(token, storeId, input);
    setShifts(current => [...current, created]);
    setNotice('근무를 추가했습니다.');
  });

  const removeShift = (shift: Shift) => void run(async () => {
    await workforceApi.deleteShift(token, storeId, shift.shiftId);
    setShifts(current => current.filter(item => item.shiftId !== shift.shiftId));
    setNotice('근무를 삭제했습니다.');
  });

  const requestSubstitute = (shift: Shift, requested: boolean) => void run(async () => {
    const updated = await workforceApi.requestSubstitute(token, storeId, shift.shiftId, {requested, version: shift.version});
    setShifts(current => current.map(item => item.shiftId === shift.shiftId ? updated : item));
    setNotice(requested ? '대타를 요청했습니다.' : '대타 요청을 취소했습니다.');
  });

  const assignSubstitute = (shift: Shift, substituteMemberId: number | null) => void run(async () => {
    const updated = await workforceApi.assignSubstitute(token, storeId, shift.shiftId, substituteMemberId, shift.version);
    setShifts(current => current.map(item => item.shiftId === shift.shiftId ? updated : item));
    setNotice(substituteMemberId === null ? '대타 배정을 해제했습니다.' : '대타를 배정했습니다.');
  });

  const claimSubstitute = (shift: Shift) => void run(async () => {
    const updated = await workforceApi.claimSubstitute(token, storeId, shift.shiftId, shift.version);
    setShifts(current => current.map(item => item.shiftId === shift.shiftId ? updated : item));
    setNotice('대타로 지원했습니다.');
  });

  const downloadShiftsExcel = () => void (async () => {
    setActionError('');
    setNotice('');
    try {
      await workforceApi.downloadShiftsExcel(token, storeId, anchorDate.slice(0, 7));
      setNotice('근무표를 저장했습니다.');
    } catch {
      setActionError('이 기기에서는 근무표를 공유할 수 없습니다.');
    }
  })();

  const printShiftsPdf = () => void (async () => {
    setActionError('');
    setNotice('');
    try {
      await workforceApi.printShiftsPdf(token, storeId, anchorDate.slice(0, 7));
      setNotice('근무표 PDF를 준비했습니다.');
    } catch {
      setActionError('이 기기에서는 근무표 PDF를 만들 수 없습니다.');
    }
  })();

  const wage = (staffId: number, hourlyWage: number) => void run(async () => {
    await workforceApi.setHourlyWage(token, storeId, staffId, hourlyWage);
    setNotice(`${staffDisplayName(staffId, staff)}의 시급을 저장했습니다.`);
  });

  if (loading) return <View style={styles.page}><Header title="근태 · 요청" onBack={onBack} /><View style={styles.content}><StatePanel kind="loading" message="근태 정보를 불러오는 중입니다." /></View></View>;
  if (pageError) return <View style={styles.page}><Header title="근태 · 요청" onBack={onBack} /><View style={styles.content}><StatePanel kind="error" message={pageError} actionLabel="다시 시도" onAction={() => void load(true)} /></View></View>;

  const options = role === 'OWNER' ? [
    {key: 'attendance', label: '근태 현황'},
    {key: 'schedule', label: '근무 일정'},
    {key: 'requests', label: '요청', count: requests.length},
    {key: 'payroll', label: '시급 관리'},
  ] : [
    {key: 'attendance', label: '근무', count: records.length},
    {key: 'schedule', label: '스케줄', count: shifts.length},
    {key: 'requests', label: '요청', count: requests.length},
  ];
  const monthControl = (
    <View style={styles.monthRow}>
      <Pressable accessibilityLabel="이전 달" accessibilityRole="button" onPress={() => setMonthOffset(current => current - 1)} style={styles.monthArrow}>
        <AppIcon color={palette.royalBlue} name="chevron-back-outline" size={18} />
      </Pressable>
      <Text accessibilityLabel={`조회 월 ${currentMonth}`} style={styles.monthText}>{currentMonth}</Text>
      <Pressable accessibilityLabel="다음 달" accessibilityRole="button" onPress={() => setMonthOffset(current => current + 1)} style={styles.monthArrow}>
        <AppIcon color={palette.royalBlue} name="chevron-forward-outline" size={18} />
      </Pressable>
    </View>
  );
  const activeTab = role === 'STAFF' && tab === 'payroll' ? 'attendance' : tab;
  return (
    <View style={styles.page}>
      <Header title={role === 'OWNER' ? '직원 근태 관리' : '내 근태'} onBack={onBack} />
      <View style={styles.content}>
        {activeTab === 'attendance' && role === 'OWNER' ? <StoreLocationPicker key={storeId} token={token} storeId={storeId} /> : null}
        <SegmentedTabs accessibilityLabel="근태 화면" activeKey={activeTab} options={options} onChange={key => setTab(key === 'requests' || key === 'schedule' ? key : key === 'payroll' && role === 'OWNER' ? key : 'attendance')} />
        {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
        {activeTab === 'attendance' && role === 'STAFF' ? <StaffAttendance memberId={memberId} today={currentToday} records={records} actionError={actionError} onClock={clock} /> : null}
        {activeTab === 'attendance' && role === 'OWNER' ? <OwnerAttendance records={records} staff={staff} shifts={shifts} payroll={payroll} month={currentMonth} today={currentToday} selectedDate={anchorDate} monthControl={monthControl} actionError={actionError} onSelectDate={setAnchorDate} onApprove={approve} onCorrect={correct} /> : null}
        {activeTab === 'schedule' ? (
          <ScheduleView
            role={role}
            memberId={memberId}
            staff={staff}
            shifts={shifts}
            anchorDate={anchorDate}
            span={span}
            actionError={actionError}
            onAnchorDate={setAnchorDate}
            onSpan={setSpan}
            onCopyWeek={() => confirmDestructive('지난주 근무표 복사', anchorDate + '부터 7일 동안 지난주 일정을 복사합니다. 시간이 겹치면 전체 복사를 취소합니다.', '복사', () => { void run(async () => {
              await workforceApi.copyWeek(token, storeId, anchorDate);
              setShifts(await workforceApi.getShifts(token, storeId, rangeFrom, rangeTo));
              setNotice('지난주 근무표를 복사했습니다.');
            }); })}
            onCreate={createShift}
            onDelete={removeShift}
            onRequestSubstitute={requestSubstitute}
            onAssignSubstitute={assignSubstitute}
            onClaimSubstitute={claimSubstitute}
            onDownloadExcel={downloadShiftsExcel}
            onPrintPdf={printShiftsPdf}
            pdfSupported={pdfSupported}
          />
        ) : null}
        {activeTab === 'requests' && role === 'STAFF' ? <StaffRequests requests={requests} actionError={actionError} onRequest={createRequest} /> : null}
        {activeTab === 'requests' && role === 'OWNER' ? <OwnerRequests requests={requests} staff={staff} actionError={actionError} onDecision={decide} /> : null}
        {activeTab === 'payroll' && role === 'OWNER' ? <><WageCard staff={staff} staffLoading={staffLoading} onWage={wage} />{monthControl}<PayrollView payroll={payroll} staff={staff} /></> : null}
      </View>
    </View>
  );
}
