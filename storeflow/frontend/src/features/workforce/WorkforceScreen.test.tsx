vi.mock('./LocationMap', () => ({LocationMap: () => null}));
vi.mock('./currentLocation', () => ({currentLocation: vi.fn().mockResolvedValue({latitude: 37.5, longitude: 127, accuracy: 10})}));
import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {attendancesApi} from '../../api/attendancesApi';
import {workforceApi} from '../../api/workforceApi';
import {WorkforceScreen} from './WorkforceScreen';

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Modal: 'Modal',
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

function byRole(root: ReactTestInstance, role: string, name?: string): ReactTestInstance[] {
  return root.findAll(node => node.props?.accessibilityRole === role
    && (name === undefined || node.props?.accessibilityLabel === name));
}

function byText(root: ReactTestInstance, value: string): ReactTestInstance[] {
  return root.findAll(node => node.type === Text && node.children.join('') === value);
}

function buildScreen(renderer: ReactTestRenderer) {
  const find = async (lookup: () => ReactTestInstance[]) => {
    for (let index = 0; index < 30; index += 1) {
      const match = lookup()[0];
      if (match) return match;
      await act(async () => Promise.resolve());
    }
    throw new Error('Rendered element was not found.');
  };
  return {
    findByRole: (role: string, options?: {readonly name?: string}) => find(() => byRole(renderer.root, role, options?.name)),
    findByText: (value: string) => find(() => byText(renderer.root, value)),
    getByRole: (role: string, options?: {readonly name?: string}) => {
      const match = byRole(renderer.root, role, options?.name)[0];
      if (!match) throw new Error(`Role not found: ${role} ${options?.name ?? ''}`);
      return match;
    },
    queryByRole: (role: string, options?: {readonly name?: string}) => byRole(renderer.root, role, options?.name)[0] ?? null,
    getByText: (value: string) => {
      const match = byText(renderer.root, value)[0];
      if (!match) throw new Error(`Text not found: ${value}`);
      return match;
    },
    getByLabelText: (value: string) => renderer.root.find(node => node.props?.accessibilityLabel === value),
    unmount: () => act(() => renderer.unmount()),
  };
}

function render(element: React.ReactElement) {
  let renderer: ReactTestRenderer | undefined;
  act(() => { renderer = create(element); });
  if (!renderer) throw new Error('Component renderer was not created.');
  return buildScreen(renderer);
}

const fireEvent = {
  press(node: ReactTestInstance) { act(() => node.props.onPress?.()); },
  changeText(node: ReactTestInstance, value: string) { act(() => node.props.onChangeText?.(value)); },
};

async function waitFor(assertion: () => void): Promise<void> {
  for (let index = 0; index < 30; index += 1) {
    try {
      assertion();
      return;
    } catch (error) {
      if (index === 29) throw error;
      await act(async () => Promise.resolve());
    }
  }
}

vi.mock('../../api/attendancesApi', () => ({
  attendancesApi: {
    getAttendanceRecords: vi.fn(),
    createAttendanceRecord: vi.fn(),
    updateAttendanceRecord: vi.fn(),
  },
}));

vi.mock('../../api/storesApi', () => ({
  storesApi: {getStaff: vi.fn(async () => [])},
}));

vi.mock('../../api/workforceApi', () => ({
  isPdfExportAvailable: vi.fn(async () => true),
  workforceApi: {
    setHourlyWage: vi.fn(),
    createWorkforceRequest: vi.fn(),
    getWorkforceRequests: vi.fn(),
    decideWorkforceRequest: vi.fn(),
    approveWorkday: vi.fn(),
    getMonthlyPayroll: vi.fn(),
    getShifts: vi.fn(async () => []),
    createShift: vi.fn(),
    deleteShift: vi.fn(),
    requestSubstitute: vi.fn(),
    assignSubstitute: vi.fn(),
  },
}));

const at = (attendanceId: number, type: 'CLOCK_IN' | 'BREAK_START' | 'BREAK_END' | 'CLOCK_OUT', time: string) => ({
  attendanceId,
  storeId: 2,
  memberId: 7,
  type,
  recordedAt: `2026-08-03T${time}:00+09:00`,
  memo: null,
  createdAt: `2026-08-03T${time}:00+09:00`,
});

const shift = [
  at(1, 'CLOCK_IN', '09:00'),
  at(2, 'BREAK_START', '12:00'),
  at(3, 'BREAK_END', '13:00'),
  at(4, 'CLOCK_OUT', '17:00'),
] as const;

const pendingRequest = {
  requestId: 9,
  storeId: 2,
  memberId: 7,
  type: 'TIME_OFF' as const,
  requestedDate: '2026-08-04',
  details: '병원 진료',
  status: 'PENDING' as const,
  decidedBy: null,
  decidedAt: null,
  createdAt: '2026-08-03T09:00:00+09:00',
};

describe('WorkforceScreen', () => {
  afterEach(() => vi.useRealTimers());

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([]);
    vi.mocked(workforceApi.getWorkforceRequests).mockResolvedValue([]);
    vi.mocked(workforceApi.getMonthlyPayroll).mockResolvedValue({
      month: '2026-08', approvedMinutes: 0, estimatedPreTaxKrw: 0, approvals: [],
    });
  });

  it('enforces the payroll role boundary and honors an OWNER payroll entry route', async () => {
    const staff = render(
      <WorkforceScreen initialTab="payroll" memberId={7} role="STAFF" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    expect(await staff.findByRole('tablist')).toBeTruthy();
    const owner = render(
      <WorkforceScreen initialTab="payroll" memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    expect(staff.queryByRole('tab', {name: '시급 관리'})).toBeNull();
    expect(staff.getByRole('tab', {name: '근무 0'}).props.accessibilityState.selected).toBe(true);
    expect(await owner.findByText('승인 0분')).toBeTruthy();
    expect(owner.getByRole('tab', {name: '시급 관리'}).props.accessibilityState.selected).toBe(true);
    expect(workforceApi.getMonthlyPayroll).toHaveBeenCalledTimes(1);
    staff.unmount();
    owner.unmount();
  });

  it('completes a legal shift, approves its day and request, then updates payroll', async () => {
    vi.setSystemTime(new Date(2026, 7, 3, 9));
    shift.forEach(record => vi.mocked(attendancesApi.createAttendanceRecord).mockResolvedValueOnce(record));
    vi.mocked(workforceApi.createWorkforceRequest).mockResolvedValue(pendingRequest);
    const staff = render(
      <WorkforceScreen memberId={7} role="STAFF" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    for (const label of ['출근 기록', '휴게 시작 기록', '휴게 종료 기록', '퇴근 기록']) {
      fireEvent.press(await staff.findByRole('button', {name: label}));
    }
    expect(await staff.findByText('근무 완료 · 추가 출근 가능')).toBeTruthy();
    fireEvent.press(staff.getByRole('tab', {name: '요청 0'}));
    fireEvent.press(staff.getByRole('button', {name: '요청일 선택'}));
    fireEvent.press(staff.getByRole('button', {name: '2026년 8월 4일'}));
    fireEvent.changeText(staff.getByLabelText('요청 내용'), '병원 진료');
    fireEvent.press(staff.getByRole('button', {name: '요청 보내기'}));
    expect(await staff.findByText('대기')).toBeTruthy();
    expect(workforceApi.createWorkforceRequest).toHaveBeenCalledWith('token', 2, {
      type: 'TIME_OFF', requestedDate: '2026-08-04', details: '병원 진료',
    });
    staff.unmount();

    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([...shift]);
    vi.mocked(workforceApi.getWorkforceRequests).mockResolvedValue([pendingRequest]);
    vi.mocked(workforceApi.approveWorkday).mockResolvedValue({
      approvalId: 3, memberId: 7, workDate: '2026-08-03', approvedMinutes: 420, wageSnapshot: 12000,
    });
    vi.mocked(workforceApi.decideWorkforceRequest).mockResolvedValue({...pendingRequest, status: 'APPROVED', decidedBy: 1, decidedAt: '2026-08-03T18:00:00+09:00'});
    vi.mocked(workforceApi.getMonthlyPayroll)
      .mockResolvedValueOnce({month: '2026-08', approvedMinutes: 0, estimatedPreTaxKrw: 0, approvals: []})
      .mockResolvedValue({month: '2026-08', approvedMinutes: 420, estimatedPreTaxKrw: 84000, approvals: [{approvalId: 3, memberId: 7, workDate: '2026-08-03', approvedMinutes: 420, wageSnapshot: 12000}]});
    const owner = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    fireEvent.press(await owner.findByRole('button', {name: '직원 7 2026-08-03 근무 승인'}));
    fireEvent.press(owner.getByRole('tab', {name: '요청 1'}));
    fireEvent.press(owner.getByRole('button', {name: '요청 9 승인'}));
    expect(await owner.findByText('승인')).toBeTruthy();
    fireEvent.press(owner.getByRole('tab', {name: '시급 관리'}));
    expect(await owner.findByText('세전 예상액 ₩84,000')).toBeTruthy();
    expect(owner.getByText('승인 420분')).toBeTruthy();
    expect(owner.getByText('시급 스냅샷 ₩12,000')).toBeTruthy();
  });

  it('shows a completed zero-minute shift as recorded rather than incomplete', async () => {
    const instantShift = [
      at(1, 'CLOCK_IN', '09:00'),
      at(2, 'BREAK_START', '09:00'),
      at(3, 'BREAK_END', '09:00'),
      at(4, 'CLOCK_OUT', '09:00'),
    ];
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue(instantShift);
    const owner = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    expect(await owner.findByText('기록 0분')).toBeTruthy();
    expect(owner.queryByRole('button', {name: '직원 7 2026-08-03 근무 승인'})).toBeNull();
    owner.unmount();

    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue(shift.slice(0, 2));
    const partial = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    expect(await partial.findByText('완료되지 않은 근무')).toBeTruthy();
    partial.unmount();
  });

  it('offers only the legal next action and keeps a rejected server action recoverable', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue(shift.slice(0, 2));
    vi.mocked(attendancesApi.createAttendanceRecord).mockRejectedValue(new Error('기록 순서를 다시 확인해 주세요.'));
    const screen = render(
      <WorkforceScreen memberId={7} role="STAFF" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    const next = await screen.findByRole('button', {name: '휴게 종료 기록'});
    expect(screen.queryByRole('button', {name: '퇴근 기록'})).toBeNull();
    expect(screen.queryByRole('button', {name: '출근 기록'})).toBeNull();
    fireEvent.press(next);

    expect((await screen.findByRole('alert')).children.join('')).toContain('기록 순서를 다시 확인해 주세요.');
    expect(screen.getByRole('button', {name: '휴게 종료 기록'})).toBeTruthy();
  });

  it('hides the next action when the server timeline is not a legal prefix', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([at(1, 'BREAK_START', '09:00')]);
    const screen = render(
      <WorkforceScreen memberId={7} role="STAFF" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    expect(await screen.findByText('09:00')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('tablist')).toBeTruthy();
  });

  it('prevents STAFF correction and surfaces an OWNER other-user correction failure', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([shift[0]]);
    const staff = render(
      <WorkforceScreen memberId={7} role="STAFF" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    expect(await staff.findByText('09:00')).toBeTruthy();

    expect(staff.queryByRole('button', {name: '근태 1 수정'})).toBeNull();
    staff.unmount();
    vi.mocked(attendancesApi.updateAttendanceRecord).mockRejectedValue(new Error('다른 매장의 근태는 수정할 수 없습니다.'));
    const owner = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    fireEvent.press(await owner.findByRole('button', {name: '근태 1 수정'}));
    fireEvent.press(owner.getByRole('button', {name: '근태 수정 저장'}));

    expect((await owner.findByRole('alert')).children.join('')).toContain('다른 매장의 근태는 수정할 수 없습니다.');
  });

  it('shows the attendance timestamp at minute precision instead of the raw microsecond backend format', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([shift[0]]);
    vi.mocked(attendancesApi.updateAttendanceRecord).mockResolvedValue({...shift[0], recordedAt: '2026-08-03T09:05:00+09:00'});
    const owner = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    fireEvent.press(await owner.findByRole('button', {name: '근태 1 수정'}));

    expect(owner.getByLabelText('기록 시각').props.value).toBe('2026-08-03T09:00');

    fireEvent.changeText(owner.getByLabelText('기록 시각'), '2026-08-03T09:05');
    fireEvent.press(owner.getByRole('button', {name: '근태 수정 저장'}));

    expect(attendancesApi.updateAttendanceRecord).toHaveBeenCalledWith('token', 2, 1, {
      type: 'CLOCK_IN', recordedAt: '2026-08-03T09:05', memo: '',
    });
  });

  it('renders request rejection and an explicit empty approved month', async () => {
    vi.mocked(workforceApi.getWorkforceRequests).mockResolvedValue([pendingRequest]);
    vi.mocked(workforceApi.decideWorkforceRequest).mockResolvedValue({...pendingRequest, status: 'REJECTED', decidedBy: 1, decidedAt: '2026-08-03T18:00:00+09:00'});
    const screen = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    fireEvent.press(await screen.findByRole('tab', {name: '요청 1'}));
    fireEvent.press(screen.getByRole('button', {name: '요청 9 반려'}));
    expect(await screen.findByText('반려')).toBeTruthy();
    fireEvent.press(screen.getByRole('tab', {name: '시급 관리'}));

    expect(screen.getByText('승인된 근무 시간이 없습니다.')).toBeTruthy();
    expect(screen.getByText('승인 0분')).toBeTruthy();
    expect(screen.getByText('세전 예상액 ₩0')).toBeTruthy();
  });

  it('keeps an OWNER approval failure visible on the attendance surface', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([...shift]);
    vi.mocked(workforceApi.approveWorkday).mockRejectedValue(new Error('근무 승인을 처리하지 못했습니다.'));
    const screen = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    fireEvent.press(await screen.findByRole('button', {name: '직원 7 2026-08-03 근무 승인'}));

    expect((await screen.findByRole('alert')).children.join('')).toContain('근무 승인을 처리하지 못했습니다.');
  });

  it('lets an OWNER move to the previous month and reload that months payroll', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords).mockResolvedValue([]);
    vi.mocked(workforceApi.getWorkforceRequests).mockResolvedValue([]);
    vi.mocked(workforceApi.getMonthlyPayroll)
      .mockResolvedValueOnce({month: '2026-08', approvedMinutes: 750, estimatedPreTaxKrw: 150000, approvals: []})
      .mockResolvedValueOnce({month: '2026-07', approvedMinutes: 300, estimatedPreTaxKrw: 60000, approvals: []});
    const screen = render(
      <WorkforceScreen memberId={1} role="OWNER" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );
    await waitFor(() => expect(screen.getByLabelText('조회 월 2026-08')).toBeTruthy());

    fireEvent.press(screen.getByRole('button', {name: '이전 달'}));

    await waitFor(() => expect(screen.getByLabelText('조회 월 2026-07')).toBeTruthy());
    expect(workforceApi.getMonthlyPayroll).toHaveBeenLastCalledWith('token', 2, '2026-07');
    fireEvent.press(screen.getByRole('tab', {name: '시급 관리'}));
    expect(await screen.findByText('세전 예상액 ₩60,000')).toBeTruthy();
  });

  it('shows a page error and retries initial server failures', async () => {
    vi.mocked(attendancesApi.getAttendanceRecords)
      .mockRejectedValueOnce(new Error('근태 기록을 불러오지 못했습니다.'))
      .mockResolvedValue([]);
    const screen = render(
      <WorkforceScreen memberId={7} role="STAFF" storeId={2} token="token" today="2026-08-03" month="2026-08" />,
    );

    expect(await screen.findByText('근태 기록을 불러오지 못했습니다.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', {name: '다시 시도'}));

    await waitFor(() => expect(screen.getByRole('button', {name: '출근 기록'})).toBeTruthy());
  });
});
