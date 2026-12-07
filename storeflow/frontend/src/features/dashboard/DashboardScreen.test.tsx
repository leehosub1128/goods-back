import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {describe, expect, it, vi} from 'vitest';
import {DashboardScreen} from './DashboardScreen';
import type {Dashboard} from './model';

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

const totals = {
  unresolvedIssues: 4,
  staleIssues: 1,
  lowStockItems: 2,
  recommendedOrderQuantity: 8,
  pendingRequests: 1,
  approvedMinutes: 480,
  estimatedPreTaxKrw: 96_000,
} as const;

const analytics = {
  from: '2026-08-01', to: '2026-08-31', previousFrom: '2026-07-01', previousTo: '2026-07-31',
  totalCount: 4, previousTotalCount: 3, totalChange: 1, statusCounts: [], typeRatios: [],
  hourly: [], daily: [], items: [], stores: [], topFourHourWindow: null, repeats: [],
} as const;

const improvement = {
  inputs: {from: '2026-08-01', to: '2026-08-31'},
  aggregates: {totalIssues: 4, previousIssues: 3, lowStockItems: 2, pendingRequests: 1},
  recommendations: [{code: 'ORDER', title: '재고 보충', description: '부족 재고를 발주하세요.'}],
  generatedAt: '2026-08-31T01:00:00Z',
} as const;

const dashboard: Dashboard = {
  month: '2026-08',
  overall: {...totals, unresolvedIssues: 7, staleIssues: 1, lowStockItems: 3,
    recommendedOrderQuantity: 12, pendingRequests: 3, approvedMinutes: 840, estimatedPreTaxKrw: 168_000},
  stores: [
    {storeId: 1, storeName: '강남점', totals, analytics, improvement},
    {storeId: 2, storeName: '성수점', totals: {...totals, unresolvedIssues: 3, staleIssues: 0,
      lowStockItems: 1, recommendedOrderQuantity: 4, pendingRequests: 2,
      approvedMinutes: 360, estimatedPreTaxKrw: 72_000}, analytics: {...analytics, totalCount: 3},
    improvement: {...improvement, recommendations: []}},
  ],
};

async function render(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => { renderer = create(element); });
  if (!renderer) throw new Error('Component renderer was not created.');
  return renderer;
}

function text(root: ReactTestInstance, value: string): ReactTestInstance {
  const node = root.findAll(item => item.type === Text && item.children.join('') === value)[0];
  if (!node) throw new Error(`Text not found: ${value}`);
  return node;
}

function button(root: ReactTestInstance, label: string): ReactTestInstance {
  return root.find(item => item.props?.accessibilityRole === 'button' && item.props?.accessibilityLabel === label);
}

describe('OWNER multi-store dashboard', () => {
  it('renders reconciled owned stores and drills into one store', async () => {
    const renderer = await render(<DashboardScreen role="OWNER" ownedStoreIds={[1, 2]} dashboard={dashboard} />);

    expect(text(renderer.root, '전체 2개 매장')).toBeTruthy();
    expect(renderer.root.find(node => node.props?.accessibilityLabel === '미해결 이슈 7건')).toBeTruthy();
    const storeButton = button(renderer.root, '강남점 상세 보기');
    await act(async () => { storeButton.props.onPress(); });
    expect(button(renderer.root, '강남점 상세 보기').props.accessibilityState).toEqual({selected: true});
    expect(text(renderer.root, '선택됨')).toBeTruthy();
    expect(text(renderer.root, '강남점 운영 상세')).toBeTruthy();
    expect(text(renderer.root, '재고 보충')).toBeTruthy();
  });

  it('blocks STAFF and rejects foreign or unreconciled payloads', async () => {
    const staff = await render(<DashboardScreen role="STAFF" ownedStoreIds={[1, 2]} dashboard={dashboard} />);
    expect(text(staff.root, '사장님만 통합 대시보드를 볼 수 있습니다.')).toBeTruthy();
    expect(staff.root.findAllByType(Text).some(node => node.children.join('') === '강남점')).toBe(false);

    const foreign = await render(<DashboardScreen role="OWNER" ownedStoreIds={[1]} dashboard={dashboard} />);
    expect(text(foreign.root, '안전하지 않은 매장 데이터는 표시하지 않습니다.')).toBeTruthy();
    const mismatched: Dashboard = {...dashboard, overall: {...dashboard.overall, unresolvedIssues: 99}};
    const unreconciled = await render(<DashboardScreen role="OWNER" ownedStoreIds={[1, 2]} dashboard={mismatched} />);
    expect(text(unreconciled.root, '매장 합계가 맞지 않아 데이터를 표시하지 않습니다.')).toBeTruthy();
  });

  it('guides a zero-store owner and exposes API retry', async () => {
    const onCreateStore = vi.fn();
    const onRetry = vi.fn();
    const empty = await render(<DashboardScreen role="OWNER" ownedStoreIds={[]} dashboard={{month: '2026-08', overall: {
      unresolvedIssues: 0, staleIssues: 0, lowStockItems: 0, recommendedOrderQuantity: 0,
      pendingRequests: 0, approvedMinutes: 0, estimatedPreTaxKrw: 0,
    }, stores: []}} onCreateStore={onCreateStore} />);
    await act(async () => { button(empty.root, '첫 매장 만들기').props.onPress(); });
    expect(onCreateStore).toHaveBeenCalledTimes(1);

    const failed = await render(<DashboardScreen role="OWNER" ownedStoreIds={[1]} error="offline" onRetry={onRetry} />);
    expect(text(failed.root, '대시보드를 불러오지 못했습니다.')).toBeTruthy();
    await act(async () => { button(failed.root, '다시 시도').props.onPress(); });
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
