import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {storesApi} from '../../api/storesApi';
import {workforceApi} from '../../api/workforceApi';
import {StaffDirectory} from './StaffDirectory';

vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator',
  Modal: 'Modal',
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

vi.mock('../../api/storesApi', () => ({storesApi: {getStaff: vi.fn(), getPendingJoinRequests: vi.fn()}}));
vi.mock('../../api/workforceApi', () => ({workforceApi: {getWorkforceProfiles: vi.fn(), setHourlyWage: vi.fn()}}));

function byText(root: ReactTestInstance, value: string): ReactTestInstance[] {
  return root.findAll(node => node.type === Text && node.children.join('') === value);
}

async function render(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => { renderer = create(element); });
  if (!renderer) throw new Error('Renderer was not created.');
  return renderer;
}

describe('StaffDirectory', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(storesApi.getPendingJoinRequests).mockResolvedValue([]);
  });

  it('shows the hourly wage already set on the server, not just wages set from this screen', async () => {
    vi.mocked(storesApi.getStaff).mockResolvedValue([{memberId: 7, name: '김직원'}]);
    vi.mocked(workforceApi.getWorkforceProfiles).mockResolvedValue([
      {storeId: 2, memberId: 7, hourlyWage: 12000},
    ]);

    const renderer = await render(<StaffDirectory storeId={2} token="token" onBack={() => undefined} />);

    expect(byText(renderer.root, '시급 12,000원')).toHaveLength(1);
    expect(byText(renderer.root, '시급 미설정')).toHaveLength(0);
  });

  it('shows unset when no server profile exists for a staff member', async () => {
    vi.mocked(storesApi.getStaff).mockResolvedValue([{memberId: 7, name: '김직원'}]);
    vi.mocked(workforceApi.getWorkforceProfiles).mockResolvedValue([]);

    const renderer = await render(<StaffDirectory storeId={2} token="token" onBack={() => undefined} />);

    expect(byText(renderer.root, '시급 미설정')).toHaveLength(1);
  });
});
