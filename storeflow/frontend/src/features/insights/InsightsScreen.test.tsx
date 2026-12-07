import React from 'react';
import * as Sharing from 'expo-sharing';
import {Platform} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {LocalShareUnavailableError, shareLocalCsv} from '../../api/insightsApi';
import {InsightsScreen} from './InsightsScreen';
import {periodRange} from './periodRange';

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Platform: {OS: 'web'},
  Modal: 'Modal',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

const analytics = {
  from: '2026-07-27', to: '2026-08-02', previousFrom: '2026-07-20', previousTo: '2026-07-26',
  totalCount: 12, previousTotalCount: 9, totalChange: 3,
  statusCounts: [
    {status: 'OPEN', count: 3}, {status: 'IN_PROGRESS', count: 4},
    {status: 'RESOLVED', count: 3}, {status: 'CLOSED', count: 2},
  ],
  typeRatios: [
    {type: 'FAILURE', count: 7, ratio: 7 / 12},
    {type: 'INSPECTION', count: 5, ratio: 5 / 12},
  ],
  hourly: [{hour: 9, count: 4}, {hour: 15, count: 8}],
  daily: [{date: '2026-08-01', count: 5}, {date: '2026-08-02', count: 7}],
  items: [], stores: [], topFourHourWindow: {startHour: 12, endHour: 16, count: 8},
  repeats: [{type: 'FAILURE', dimension: 'LOCATION', key: '주방', count: 3}],
} as const;

const report = {
  inputs: {from: analytics.from, to: analytics.to},
  aggregates: {totalIssues: 12, previousIssues: 9, lowStockItems: 1, pendingRequests: 2},
  recommendations: [
    {code: 'REPEAT_ISSUE', title: '반복 이슈 점검', description: '주방 고장을 점검하세요.'},
    {code: 'CONCENTRATED_TIME', title: '집중 시간대 점검', description: '12시~16시 현장 운영을 점검하세요.'},
    {code: 'LOW_STOCK', title: '재고 보충 점검', description: '재주문 기준 이하 품목을 보충하세요.'},
    {code: 'UNMAPPED', title: '기타 점검', description: '일반 점검 항목을 확인하세요.'},
  ],
  generatedAt: '2026-08-03T01:00:00Z',
} as const;

const assignment = {
  assignmentId: 8, templateId: 4, templateTitle: '반복 이슈 점검', assigneeMemberId: 3,
  assignedByMemberId: 3, assignedAt: '2026-08-03T01:00:00Z', repeat: 'ONCE', completions: [],
  tasks: [{taskId: 7, title: '주방 고장을 점검하세요.', position: 0, completedByMemberId: null, completedAt: null}],
} as const;

function api() {
  return {
    getIssueAnalytics: vi.fn().mockResolvedValue(analytics),
    getImprovementRecommendations: vi.fn().mockResolvedValue(report),
    createChecklistTemplate: vi.fn().mockResolvedValue({
      templateId: 4, title: '반복 이슈 점검', createdByMemberId: 3,
      createdAt: '2026-08-03T01:00:00Z', tasks: [{taskId: 7, title: '주방 고장을 점검하세요.', position: 0}],
    }),
    assignChecklist: vi.fn().mockResolvedValue(assignment),
    completeChecklistTask: vi.fn().mockResolvedValue({
      ...assignment,
      tasks: [{...assignment.tasks[0], completedByMemberId: 3, completedAt: '2026-08-03T01:01:00Z'}],
    }),
    downloadImprovementCsv: vi.fn().mockResolvedValue({kind: 'downloaded', filename: 'report.csv'}),
  };
}

async function renderScreen(
  client = api(),
  view: 'analytics' | 'improvement' = 'analytics',
): Promise<{readonly renderer: ReactTestRenderer; readonly client: ReturnType<typeof api>}> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(<InsightsScreen api={client} token="token" storeId={2} memberId={3} today="2026-08-02" view={view} />);
  });
  if (!renderer) throw new Error('Renderer was not created.');
  return {renderer, client};
}

function role(root: ReactTestInstance, value: string, name: string): ReactTestInstance {
  return root.find(node => node.props?.accessibilityRole === value && node.props?.accessibilityLabel === name);
}

function text(root: ReactTestInstance, value: string): ReactTestInstance {
  const found = root.findAll(node => String(node.type) === 'Text' && node.children.join('') === value)[0];
  if (!found) throw new Error(`Text not found: ${value}`);
  return found;
}

describe('analytics and improvement report', () => {
  beforeEach(() => vi.clearAllMocks());

  it('maps weekly and custom periods to inclusive API dates', async () => {
    expect(periodRange('week', '2026-08-02')).toEqual({from: '2026-07-27', to: '2026-08-02'});
    const {renderer, client} = await renderScreen();
    expect(client.getIssueAnalytics).toHaveBeenCalledWith('token', 2, {from: '2026-07-27', to: '2026-08-02'});

    await act(async () => role(renderer.root, 'tab', '기간 선택').props.onPress());
    const fields = renderer.root.findAll(node => String(node.type) === 'TextInput');
    await act(async () => fields[0]?.props.onChangeText('2026-08-01'));
    await act(async () => fields[1]?.props.onChangeText('2026-08-03'));
    await act(async () => role(renderer.root, 'button', '기간 적용').props.onPress());
    expect(client.getIssueAnalytics).toHaveBeenLastCalledWith('token', 2, {from: '2026-08-01', to: '2026-08-03'});
  });

  it('reconciles KPI, type, time, recent and repeat values', async () => {
    const {renderer} = await renderScreen();
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '전체 이슈 12건')).toBeTruthy();
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '기기 고장 7건 (58%)')).toBeTruthy();
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '시간대별 이슈, 9시 4, 15시 8')).toBeTruthy();
    await act(async () => role(renderer.root, 'button', '일별').props.onPress());
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '일별 이슈, 08/01 5, 08/02 7')).toBeTruthy();
    await act(async () => role(renderer.root, 'tab', '반복 이슈').props.onPress());
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '기기 고장 · 위치 · 주방 · 3회')).toBeTruthy();
  });

  it.each([
    ['hourly chart', {hourly: [{hour: 9, count: 4}, {hour: 15, count: 9}]}],
    ['daily chart', {daily: [{date: '2026-08-01', count: 5}, {date: '2026-08-02', count: 8}]}],
    ['type ratios', {typeRatios: [{type: 'FAILURE', count: 7, ratio: 0.5}, {type: 'INSPECTION', count: 5, ratio: 0.5}]}],
  ])('renders a recoverable error when the %s does not reconcile', async (_name, inconsistent) => {
    const client = api();
    client.getIssueAnalytics.mockResolvedValue({...analytics, ...inconsistent});

    const {renderer} = await renderScreen(client);

    expect(role(renderer.root, 'alert', '통계와 운영 개선을 불러오지 못했습니다.')).toBeTruthy();
  });

  it('persists and completes a recommendation, then downloads the report', async () => {
    const {renderer, client} = await renderScreen(api(), 'improvement');
    await act(async () => role(renderer.root, 'checkbox', '반복 이슈 점검 실행').props.onPress());
    expect(client.createChecklistTemplate).toHaveBeenCalledWith('token', 2, {
      title: '반복 이슈 점검', tasks: ['주방 고장을 점검하세요.'],
    });
    expect(client.assignChecklist).toHaveBeenCalledWith('token', 2, 4, 3);
    expect(client.completeChecklistTask).toHaveBeenCalledWith('token', 2, 8, 7);
    expect(role(renderer.root, 'checkbox', '반복 이슈 점검 완료').props.accessibilityState).toEqual({checked: true});

    await act(async () => role(renderer.root, 'button', '리포트 다운로드').props.onPress());
    expect(client.downloadImprovementCsv).toHaveBeenCalledWith('token', 2, {from: '2026-07-27', to: '2026-08-02'});
    expect(text(renderer.root, '리포트를 저장했습니다.')).toBeTruthy();
  });

  it('renders semantic icon variants and each proposal description only once', async () => {
    // Given: the improvement report has known and unknown recommendation codes.
    const {renderer} = await renderScreen(api(), 'improvement');

    // When: the report is rendered at the mobile surface.
    const icon = (code: string) => renderer.root.find(node => node.props?.testID === `improvement-icon-${code}`);

    // Then: each code has a semantic icon and proposal rows do not duplicate descriptions.
    expect(icon('REPEAT_ISSUE').find(node => node.props?.testID === 'improvement-icon-wrench')).toBeTruthy();
    expect(icon('CONCENTRATED_TIME').find(node => node.props?.testID === 'improvement-icon-calendar')).toBeTruthy();
    expect(icon('LOW_STOCK').find(node => node.props?.testID === 'improvement-icon-location')).toBeTruthy();
    expect(icon('UNMAPPED').find(node => node.props?.testID === 'improvement-icon-generic')).toBeTruthy();
    expect(renderer.root.findAll(node => String(node.type) === 'Text' && node.children.join('') === report.recommendations[0].description)).toHaveLength(1);
  });

  it('blocks a reversed custom range', async () => {
    const {renderer, client} = await renderScreen();
    await act(async () => role(renderer.root, 'tab', '기간 선택').props.onPress());
    const fields = renderer.root.findAll(node => String(node.type) === 'TextInput');
    await act(async () => fields[0]?.props.onChangeText('2026-08-04'));
    await act(async () => fields[1]?.props.onChangeText('2026-08-03'));
    await act(async () => role(renderer.root, 'button', '기간 적용').props.onPress());
    expect(text(renderer.root, '시작일은 종료일보다 늦을 수 없습니다.')).toBeTruthy();
    expect(client.getIssueAnalytics).toHaveBeenCalledTimes(1);
  });

  it('renders DATA_INSUFFICIENT for empty analytics', async () => {
    const client = api();
    client.getIssueAnalytics.mockResolvedValue({...analytics, totalCount: 0, statusCounts: [], typeRatios: [], hourly: [], daily: [], repeats: []});
    client.getImprovementRecommendations.mockResolvedValue({
      ...report, aggregates: {...report.aggregates, totalIssues: 0},
      recommendations: [{code: 'DATA_INSUFFICIENT', title: '데이터 부족', description: '선택한 기간에 분석할 데이터가 부족합니다.'}],
    });
    const {renderer} = await renderScreen(client);
    expect(text(renderer.root, '데이터 부족')).toBeTruthy();
  });

  it('renders a user-visible API error with retry', async () => {
    const failedLoad = api();
    failedLoad.getIssueAnalytics.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(analytics);
    const {renderer, client} = await renderScreen(failedLoad);
    expect(role(renderer.root, 'alert', '통계와 운영 개선을 불러오지 못했습니다.')).toBeTruthy();
    await act(async () => role(renderer.root, 'button', '다시 시도').props.onPress());
    expect(client.getIssueAnalytics).toHaveBeenCalledTimes(2);
  });

  it('renders a user-visible error when Android sharing is unavailable', async () => {
    const failedShare = api();
    failedShare.downloadImprovementCsv.mockRejectedValue(new LocalShareUnavailableError('android'));
    const second = await renderScreen(failedShare, 'improvement');
    await act(async () => role(second.renderer.root, 'button', '리포트 다운로드').props.onPress());
    expect(text(second.renderer.root, '이 기기에서는 리포트를 공유할 수 없습니다.')).toBeTruthy();
  });

  it('rejects Android sharing when the native share sheet is unavailable', async () => {
    Object.defineProperty(Platform, 'OS', {configurable: true, value: 'android'});
    vi.mocked(Sharing.isAvailableAsync).mockResolvedValue(false);
    try {
      await expect(shareLocalCsv('file:///report.csv')).rejects.toMatchObject({
        name: 'LocalShareUnavailableError', platform: 'android',
      });
      expect(Sharing.shareAsync).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', {configurable: true, value: 'web'});
    }
  });
});
