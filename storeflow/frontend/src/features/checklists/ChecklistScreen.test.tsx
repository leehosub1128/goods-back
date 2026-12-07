import React from 'react';
import {act, create, type ReactTestInstance, type ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import type {ChecklistAssignment} from '../insights/model';
import {ChecklistScreen} from './ChecklistScreen';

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

const assignment = (patch: Partial<ChecklistAssignment> = {}): ChecklistAssignment => ({
  assignmentId: 5, templateId: 3, templateTitle: '마감 점검', assigneeMemberId: 7, assignedByMemberId: 1, assignedAt: '2026-11-07T01:00:00Z', repeat: 'ONCE', completions: [],
  tasks: [
    {taskId: 1, title: '냉장고 온도 확인', position: 1, completedByMemberId: null, completedAt: null},
    {taskId: 2, title: '문 패킹 확인', position: 2, completedByMemberId: null, completedAt: null},
  ],
  ...patch,
});

function client(assignments: readonly ChecklistAssignment[] = [assignment()]) {
  return {
    getChecklistAssignments: vi.fn(async () => assignments),
    createChecklistTemplate: vi.fn(async () => ({templateId: 3})),
    assignChecklist: vi.fn(async () => assignment({assignmentId: 6, templateTitle: '오픈 점검'})),
    completeChecklistTask: vi.fn(async (_token: string, _store: number, _assignment: number, taskId: number) => assignment({
      tasks: assignment().tasks.map(task => task.taskId === taskId ? {...task, completedByMemberId: 7, completedAt: '2026-11-07T02:00:00Z'} : task),
    })),
  };
}

async function render(props: Partial<React.ComponentProps<typeof ChecklistScreen>> & {api: ReturnType<typeof client>}) {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(<ChecklistScreen memberId={7} onBack={() => undefined} onReportIssue={() => undefined} role="STAFF" staff={[{memberId: 7, name: '김민지'}]} storeId={2} token="t" {...props} />);
  });
  return renderer;
}

const byLabel = (root: ReactTestInstance, label: string) => root.find(node => typeof node.type === 'string' && node.props?.accessibilityLabel === label);
const hasText = (root: ReactTestInstance, value: string) => root.findAll(node => String(node.type) === 'Text' && node.children.join('') === value).length > 0;
const press = (root: ReactTestInstance, label: string) => act(async () => { byLabel(root, label).props.onPress(); });

describe('ChecklistScreen', () => {
  it('loads assignments, completes a task through the assignee, and unlocks finishing', async () => {
    const api = client();
    const {root} = await render({api});
    expect(api.getChecklistAssignments).toHaveBeenCalledWith('t', 2);
    expect(hasText(root, '점검 1개 중 0개 완료')).toBe(true);
    await press(root, '마감 점검 점검 열기');
    expect(byLabel(root, '점검 완료').props.accessibilityState.disabled).toBe(true);
    await press(root, '냉장고 온도 확인');
    expect(api.completeChecklistTask).toHaveBeenCalledWith('t', 2, 5, 1);
    expect(byLabel(root, '냉장고 온도 확인').props.accessibilityState.checked).toBe(true);
  });

  it('locks tasks for someone who is neither the assignee nor the owner', async () => {
    const {root} = await render({api: client(), memberId: 99});
    await press(root, '마감 점검 점검 열기');
    expect(byLabel(root, '냉장고 온도 확인').props.disabled).toBe(true);
  });

  it('keeps the page when a task fails, with a retryable message', async () => {
    const api = client();
    api.completeChecklistTask.mockRejectedValueOnce(new Error('nope'));
    const {root} = await render({api});
    await press(root, '마감 점검 점검 열기');
    await press(root, '냉장고 온도 확인');
    expect(hasText(root, '항목을 완료하지 못했습니다. 다시 시도해 주세요.')).toBe(true);
    expect(byLabel(root, '냉장고 온도 확인').props.accessibilityState.checked).toBe(false);
  });

  it('lets only the owner create and assign a checklist, splitting tasks per line', async () => {
    const staffView = await render({api: client()});
    expect(staffView.root.findAll(node => node.props?.accessibilityLabel === '점검 추가')).toHaveLength(0);

    const api = client();
    const {root} = await render({api, role: 'OWNER', memberId: 1});
    await act(async () => byLabel(root, '점검 이름').props.onChangeText('오픈 점검'));
    await act(async () => byLabel(root, '점검 항목 (한 줄에 하나씩)').props.onChangeText('머신 예열\n\n 포스 켜기 '));
    expect(byLabel(root, '점검 배정하기').props.accessibilityState.disabled).toBe(true);
    await press(root, '김민지 담당');
    expect(byLabel(root, '한 번만').props.accessibilityState.checked).toBe(true);
    await press(root, '매일 반복');
    await press(root, '점검 배정하기');
    expect(api.createChecklistTemplate).toHaveBeenCalledWith('t', 2, {title: '오픈 점검', tasks: ['머신 예열', '포스 켜기']});
    expect(api.assignChecklist).toHaveBeenCalledWith('t', 2, 3, 7, 'DAILY');
  });

  it('marks daily checklists and shows the last seven days of completions', async () => {
    const now = new Date();
    const key = (offset: number) => {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    };
    const label = (offset: number, done: number) => {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      return `${day.getMonth() + 1}월 ${day.getDate()}일 ${done}/2 완료`;
    };
    const daily = assignment({repeat: 'DAILY', assignedAt: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3).toISOString(), completions: [
      {taskId: 1, completedByMemberId: 7, completedAt: '2026-11-06T01:00:00Z', completedOn: key(1)},
      {taskId: 2, completedByMemberId: 7, completedAt: '2026-11-06T01:05:00Z', completedOn: key(1)},
      {taskId: 1, completedByMemberId: 7, completedAt: '2026-11-05T01:00:00Z', completedOn: key(2)},
    ]});
    const {root} = await render({api: client([daily])});
    expect(hasText(root, '매일')).toBe(true);
    expect(hasText(root, '매일 점검은 자정에 새로 시작돼요.')).toBe(true);
    await press(root, '마감 점검 점검 열기');
    expect(byLabel(root, label(1, 2))).toBeTruthy();
    expect(byLabel(root, label(2, 1))).toBeTruthy();
    expect(byLabel(root, label(0, 0))).toBeTruthy();
    const before = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 4);
    expect(byLabel(root, `${before.getMonth() + 1}월 ${before.getDate()}일 배정 전`)).toBeTruthy();
  });

  it('shows empty and error states', async () => {
    const empty = await render({api: client([])});
    expect(hasText(empty.root, '내게 배정된 점검이 없습니다.')).toBe(true);
    const api = client();
    api.getChecklistAssignments.mockRejectedValueOnce(new Error('down'));
    const failed = await render({api});
    expect(hasText(failed.root, '점검을 불러오지 못했습니다.')).toBe(true);
    await press(failed.root, '다시 시도');
    expect(hasText(failed.root, '점검 1개 중 0개 완료')).toBe(true);
  });
});
