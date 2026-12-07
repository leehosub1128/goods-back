import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {notificationPreferencesApi} from '../../api/notificationPreferencesApi';
import {webPushApi} from '../../api/webPushApi';
import {currentWebPushSubscription, isWebPushSupported, subscribeToWebPush, unsubscribeFromWebPush} from './webPush';
import {NotificationPreferencesScreen} from './NotificationPreferencesScreen';
import type {NotificationPreference} from './model';

vi.mock('../../api/notificationPreferencesApi', () => ({
  notificationPreferencesApi: {
    getNotificationPreferences: vi.fn(),
    updateNotificationPreference: vi.fn(),
  },
}));
vi.mock('../../api/webPushApi', () => ({
  webPushApi: {
    getVapidPublicKey: vi.fn(),
    registerWebPushSubscription: vi.fn(),
    unregisterWebPushSubscription: vi.fn(),
  },
}));
vi.mock('./webPush', () => ({
  isWebPushSupported: vi.fn(() => true),
  currentWebPushSubscription: vi.fn().mockResolvedValue(null),
  subscribeToWebPush: vi.fn(),
  unsubscribeFromWebPush: vi.fn(),
}));
vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator', Pressable: 'Pressable', Platform: {OS: 'web'},
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text', TextInput: 'TextInput', View: 'View',
}));

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

async function renderScreen(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => { renderer = create(element); });
  if (!renderer) throw new Error('Component renderer was not created.');
  return renderer;
}

function getByRole(root: ReactTestInstance, role: string, name: string): ReactTestInstance {
  return root.find(node => node.props?.accessibilityRole === role && node.props?.accessibilityLabel === name);
}
function queryByLabel(root: ReactTestInstance, label: string): ReactTestInstance | undefined {
  return root.findAll(node => node.props?.accessibilityLabel === label)[0];
}
function getByLabel(root: ReactTestInstance, label: string): ReactTestInstance {
  const found = queryByLabel(root, label);
  if (!found) throw new Error(`Not found: ${label}`);
  return found;
}
function byText(root: ReactTestInstance, value: string): ReactTestInstance[] {
  return root.findAll(node => node.type === Text && node.children.join('') === value);
}
async function press(node: ReactTestInstance): Promise<void> {
  await act(async () => node.props.onPress());
}
async function changeText(node: ReactTestInstance, value: string): Promise<void> {
  await act(async () => node.props.onChangeText(value));
}

const defaults: NotificationPreference[] = [
  {type: 'ISSUE_ASSIGNED', enabled: true, thresholdPercent: null},
  {type: 'ISSUE_COMMENTED', enabled: true, thresholdPercent: null},
  {type: 'ISSUE_STATUS_CHANGED', enabled: true, thresholdPercent: null},
  {type: 'NOTICE_CREATED', enabled: true, thresholdPercent: null},
  {type: 'WORKFORCE_REQUESTED', enabled: true, thresholdPercent: null},
  {type: 'WORKFORCE_DECIDED', enabled: true, thresholdPercent: null},
  {type: 'CHECKLIST_ASSIGNED', enabled: true, thresholdPercent: null},
  {type: 'INVENTORY_LOW_STOCK', enabled: false, thresholdPercent: null},
];

describe('NotificationPreferencesScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notificationPreferencesApi.getNotificationPreferences).mockResolvedValue(defaults);
  });

  it('toggles a per-member notification type on and off', async () => {
    vi.mocked(notificationPreferencesApi.updateNotificationPreference).mockResolvedValue(
      {type: 'NOTICE_CREATED', enabled: false, thresholdPercent: null},
    );
    const screen = await renderScreen(<NotificationPreferencesScreen onBack={vi.fn()} storeId={2} token="token" />);

    const noticeToggle = screen.root.findAll(node =>
      typeof node.type === 'string' && node.props?.accessibilityRole === 'button' && node.props?.accessibilityLabel === '켜짐').at(5);
    if (!noticeToggle) throw new Error('Toggle button was not found.');
    await press(noticeToggle);

    expect(notificationPreferencesApi.updateNotificationPreference)
      .toHaveBeenCalledWith('token', 2, 'NOTICE_CREATED', {enabled: false, thresholdPercent: null});
  });

  it('reveals the percent field only once inventory alerts are enabled, and saves a validated percent', async () => {
    vi.mocked(notificationPreferencesApi.updateNotificationPreference).mockResolvedValueOnce(
      {type: 'INVENTORY_LOW_STOCK', enabled: true, thresholdPercent: null},
    );
    const screen = await renderScreen(<NotificationPreferencesScreen onBack={vi.fn()} storeId={2} token="token" />);

    expect(queryByLabel(screen.root, '목표 수량 대비 알림 기준(%, 비워두면 발주 기준 사용)')).toBeUndefined();

    await press(getByRole(screen.root, 'button', '꺼짐'));
    expect(notificationPreferencesApi.updateNotificationPreference)
      .toHaveBeenCalledWith('token', 2, 'INVENTORY_LOW_STOCK', {enabled: true, thresholdPercent: null});

    const percentField = getByLabel(screen.root, '목표 수량 대비 알림 기준(%, 비워두면 발주 기준 사용)');
    await changeText(percentField, '30');
    vi.mocked(notificationPreferencesApi.updateNotificationPreference).mockResolvedValueOnce(
      {type: 'INVENTORY_LOW_STOCK', enabled: true, thresholdPercent: 30},
    );
    await press(getByRole(screen.root, 'button', '저장'));

    expect(notificationPreferencesApi.updateNotificationPreference)
      .toHaveBeenCalledWith('token', 2, 'INVENTORY_LOW_STOCK', {enabled: true, thresholdPercent: 30});
    expect(byText(screen.root, '저장했습니다.')).toHaveLength(1);

    await changeText(percentField, '40');
    expect(byText(screen.root, '저장했습니다.')).toHaveLength(0);
  });
});

describe('NotificationPreferencesScreen web push section', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notificationPreferencesApi.getNotificationPreferences).mockResolvedValue(defaults);
    vi.mocked(isWebPushSupported).mockReturnValue(true);
    vi.mocked(currentWebPushSubscription).mockResolvedValue(null);
    vi.stubGlobal('Notification', {permission: 'default'});
  });

  it('subscribes to browser push and shows the turn-off button afterward', async () => {
    vi.mocked(webPushApi.getVapidPublicKey).mockResolvedValue({publicKey: 'vapid-key'});
    vi.mocked(subscribeToWebPush).mockResolvedValue({
      endpoint: 'https://push.example.test/a', p256dhKey: 'p256dh', authKey: 'auth', userAgent: 'agent',
    });
    vi.mocked(webPushApi.registerWebPushSubscription).mockResolvedValue(null);
    const screen = await renderScreen(<NotificationPreferencesScreen onBack={vi.fn()} storeId={2} token="token" />);

    await press(getByRole(screen.root, 'button', '구독하기'));

    expect(webPushApi.registerWebPushSubscription).toHaveBeenCalledWith('token', {
      endpoint: 'https://push.example.test/a', p256dhKey: 'p256dh', authKey: 'auth', userAgent: 'agent',
    });
    expect(getByRole(screen.root, 'button', '이 브라우저 푸시 끄기')).toBeTruthy();
  });

  it('unsubscribes from browser push when already subscribed', async () => {
    const existingSubscription = {
      endpoint: 'https://push.example.test/existing', p256dhKey: 'p256dh', authKey: 'auth', userAgent: 'agent',
    };
    vi.mocked(currentWebPushSubscription).mockResolvedValue(existingSubscription);
    vi.mocked(webPushApi.registerWebPushSubscription).mockResolvedValue(null);
    vi.mocked(unsubscribeFromWebPush).mockResolvedValue('https://push.example.test/existing');
    vi.mocked(webPushApi.unregisterWebPushSubscription).mockResolvedValue(null);
    const screen = await renderScreen(<NotificationPreferencesScreen onBack={vi.fn()} storeId={2} token="token" />);

    expect(webPushApi.registerWebPushSubscription).toHaveBeenCalledWith('token', existingSubscription);

    await press(getByRole(screen.root, 'button', '이 브라우저 푸시 끄기'));

    expect(webPushApi.unregisterWebPushSubscription).toHaveBeenCalledWith('token', 'https://push.example.test/existing');
  });

  it('disables the subscribe button when the browser is unsupported', async () => {
    vi.mocked(isWebPushSupported).mockReturnValue(false);
    const screen = await renderScreen(<NotificationPreferencesScreen onBack={vi.fn()} storeId={2} token="token" />);

    expect(getByRole(screen.root, 'button', '구독하기').props.disabled).toBe(true);
  });
});
