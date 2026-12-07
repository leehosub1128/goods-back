import React from 'react';
import {act, create, type ReactTestInstance, type ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import type {IssueResponse} from '../issues/model';
import type {Shift} from '../workforce/model';
import {CalendarScreen} from './CalendarScreen';

vi.mock('react-native', async () => ({
  ActivityIndicator: 'ActivityIndicator',
  Image: 'Image',
  Modal: 'Modal',
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: unknown) => styles, absoluteFill: {}},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

const issue = (patch: Partial<IssueResponse>) => ({
  issueId: 1, title: '제빙기 소음', issueType: 'FAILURE', status: 'CLOSED', assigneeName: '김민지', attachments: [],
  processingResult: '모터 교체', createdAt: '2026-11-03T10:00:00', resolvedAt: '2026-11-05T15:00:00', closedAt: null, ...patch,
}) as IssueResponse;

function client() {
  return {
    getIssueRecords: vi.fn(async () => [issue({})]),
    downloadIssueAttachment: vi.fn(async () => new Response()),
    getShifts: vi.fn(async (): Promise<readonly Shift[]> => [{shiftId: 1, memberName: '박지민', workDate: '2026-11-05', startTime: '15:00:00', endTime: '22:00:00'} as Shift]),
    getChecklistAssignments: vi.fn(async () => []),
  };
}

async function render(api: ReturnType<typeof client>, onOpenIssue = vi.fn()) {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(<CalendarScreen api={api} notices={[]} onBack={() => undefined} onOpenAttendance={() => undefined} onOpenChecklists={() => undefined} onOpenIssue={onOpenIssue} onOpenNotices={() => undefined} storeId={2} today="2026-11-05" token="t" />);
  });
  return renderer;
}

const byLabel = (root: ReactTestInstance, label: string) => root.find(node => typeof node.type === 'string' && node.props?.accessibilityLabel === label);
const hasText = (root: ReactTestInstance, value: string) => root.findAll(node => String(node.type) === 'Text' && node.children.join('') === value).length > 0;
const press = (root: ReactTestInstance, label: string) => act(async () => { byLabel(root, label).props.onPress(); });

describe('CalendarScreen', () => {
  it('opens on today with the issues processed that day and the shifts', async () => {
    const onOpenIssue = vi.fn();
    const {root} = await render(client(), onOpenIssue);
    expect(hasText(root, '11월 5일 (목)')).toBe(true);
    expect(hasText(root, '처리한 이슈')).toBe(true);
    expect(hasText(root, '모터 교체')).toBe(true);
    expect(hasText(root, '박지민')).toBe(true);
    expect(byLabel(root, '11월 5일 (목), 처리 1건, 등록 0건').props.accessibilityState.selected).toBe(true);
    await press(root, '제빙기 소음 상세 보기');
    expect(onOpenIssue).toHaveBeenCalledWith(1);
  });

  it('switches the detail when another day is chosen', async () => {
    const {root} = await render(client());
    await press(root, '11월 3일 (화), 처리 0건, 등록 1건');
    expect(hasText(root, '등록된 이슈')).toBe(true);
    expect(hasText(root, '처리한 이슈')).toBe(false);
    await press(root, '11월 4일 (수), 처리 0건, 등록 0건');
    expect(hasText(root, '이 날짜에 기록이 없습니다.')).toBe(true);
  });

  it('asks for that month’s shifts when the month changes', async () => {
    const api = client();
    const {root} = await render(api);
    expect(api.getShifts).toHaveBeenCalledWith('t', 2, '2026-11-01', '2026-11-30');
    await press(root, '다음 달');
    expect(api.getShifts).toHaveBeenLastCalledWith('t', 2, '2026-12-01', '2026-12-31');
    expect(hasText(root, '12월 1일 (화)')).toBe(true);
  });

  it('keeps issues visible when only shifts fail, and offers retry when issues fail', async () => {
    const partial = client();
    partial.getShifts.mockRejectedValue(new Error('down'));
    const first = await render(partial);
    expect(hasText(first.root, '처리한 이슈')).toBe(true);
    expect(hasText(first.root, '근무 또는 점검 기록 일부를 불러오지 못했습니다.')).toBe(true);

    const broken = client();
    broken.getIssueRecords.mockRejectedValueOnce(new Error('down'));
    const second = await render(broken);
    expect(hasText(second.root, '캘린더를 불러오지 못했습니다.')).toBe(true);
    await press(second.root, '다시 시도');
    expect(hasText(second.root, '처리한 이슈')).toBe(true);
  });
});
