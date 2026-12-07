import React from 'react';
import {Text} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiEnvelopeError} from '../api/core';
import {NotificationConnectionError} from '../api/notificationsApi';
import type {Notification} from '../features/notifications/model';
import type {NoticeResponse} from '../features/notices/model';
import {NoticeScreen} from './NoticeScreen';

vi.mock('react-native', async () => ({
  ActivityIndicator: 'ActivityIndicator',
  Alert: {alert: vi.fn()},
  Modal: 'Modal',
  Platform: {OS: 'web'},
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

type NotificationCallbacks = {
  readonly onResync: (notifications: readonly Notification[]) => void;
  readonly onNotification: (notification: Notification) => void;
  readonly onError: (error: Error & {readonly source: 'token' | 'rest' | 'payload' | 'stomp' | 'websocket'}) => void;
};

const {clients, noticeRead, noticeReceipts, noticeRecords, notificationRead, notificationRecords} = vi.hoisted(() => ({
  clients: [] as NotificationCallbacks[],
  noticeRead: vi.fn<(token: string, storeId: number, noticeId: number) => Promise<{readonly noticeId: number; readonly readAt: string}>>(),
  noticeReceipts: vi.fn<(token: string, storeId: number, noticeId: number) => Promise<readonly {readonly memberId: number; readonly memberName: string; readonly readAt: string | null}[]>>(),
  noticeRecords: vi.fn<(token: string, storeId: number) => Promise<readonly NoticeResponse[]>>(),
  notificationRead: vi.fn<(token: string, notificationId: number) => Promise<Notification>>(),
  notificationRecords: vi.fn<(token: string) => Promise<readonly Notification[]>>(),
}));

vi.mock('../api/noticesApi', () => ({
  noticesApi: {
    getNoticeRecords: noticeRecords,
    markNoticeRead: noticeRead,
    getNoticeReceipts: noticeReceipts,
  },
}));

vi.mock('../api/notificationsApi', () => {
  class NotificationConnectionError extends Error {
    constructor(readonly source: 'token' | 'rest' | 'payload' | 'stomp' | 'websocket') {
      super('connection failed');
    }
  }
  return {
    NotificationConnectionError,
    createSyncedNotificationClient: (callbacks: NotificationCallbacks) => {
      clients.push(callbacks);
      return {activate: vi.fn(), deactivate: vi.fn()};
    },
    notificationsApi: {
      getNotifications: notificationRecords,
      markNotificationRead: notificationRead,
    },
  };
});

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

const timestamp = '2026-08-03T10:00:00+09:00';
const notice = (overrides: Partial<NoticeResponse> = {}): NoticeResponse => ({
  noticeId: 1,
  storeId: 1,
  writerId: 2,
  title: 'Initial notice',
  content: 'Initial content',
  pinned: false,
  hasPhoto: false,
  createdAt: timestamp,
  updatedAt: timestamp,
  readAt: null,
  readCount: 0,
  targetCount: 2,
  ...overrides,
});
const notification = (overrides: Partial<Notification> = {}): Notification => ({
  notificationId: 1,
  type: 'NOTICE_CREATED',
  title: 'Live notice',
  body: 'Open this notice',
  read: false,
  createdAt: timestamp,
  readAt: null,
  ...overrides,
});

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
}

function button(root: ReactTestInstance, label: string): ReactTestInstance {
  const found = root.findAll(node => node.props?.accessibilityRole === 'button' && String(node.props?.accessibilityLabel).endsWith(label)).at(-1);
  if (!found) throw new Error(`Control not found: ${label}`);
  return found;
}

function visibleText(root: ReactTestInstance, text: string): ReactTestInstance[] {
  return root.findAll(node => node.type === Text && node.children.join('') === text);
}

async function render(role: 'OWNER' | 'STAFF' = 'OWNER'): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(
      <NoticeScreen
        memberId={7}
        memberRole={role}
        notices={[]}
        onDelete={() => undefined}
        onSave={() => undefined}
        storeId={1}
        token="token-one"
      />,
    );
  });
  await flush();
  if (!renderer) throw new Error('Renderer was not created.');
  return renderer;
}

describe('NoticeScreen connected recovery', () => {
  beforeEach(() => {
    clients.length = 0;
    vi.resetAllMocks();
    noticeRead.mockResolvedValue({noticeId: 1, readAt: timestamp});
  });

  it('renders a live notice once, recovers a missed event, and discards all old-scope state before reconnecting', async () => {
    // Given: an OWNER is connected to store one with a notice, receipt data, and a live client.
    noticeRecords.mockImplementation(async (_token, storeId) => storeId === 1 ? [notice()] : [notice({noticeId: 9, storeId: 2, title: 'Store two notice'})]);
    notificationRecords.mockResolvedValue([]);
    noticeRead.mockResolvedValue({noticeId: 1, readAt: timestamp});
    noticeReceipts.mockResolvedValue([{memberId: 7, memberName: 'Owner', readAt: timestamp}]);
    const screen = await render();
    const live = notification();
    const missed = notification({notificationId: 2, title: 'Missed notice', createdAt: '2026-08-03T10:01:00+09:00'});

    // When: STOMP delivers a notice, reconnect recovery includes it plus a missed event, then identity/store changes.
    await act(async () => clients[0]?.onNotification(live));
    await flush();
    await act(async () => clients[0]?.onNotification(live));
    await flush();
    await act(async () => clients[0]?.onResync([live, missed]));
    await flush();
    await act(async () => button(screen.root, '알림 2개').props.onPress());
    expect(visibleText(screen.root, 'Live notice')).toHaveLength(1);
    expect(visibleText(screen.root, 'Missed notice')).toHaveLength(1);
    await act(async () => button(screen.root, '공지로 돌아가기').props.onPress());
    await act(async () => button(screen.root, 'Initial notice').props.onPress());
    await flush();
    expect(visibleText(screen.root, 'Owner')).toHaveLength(1);
    await act(async () => {
      screen.update(
        <NoticeScreen
          memberId={8}
          memberRole="STAFF"
          notices={[]}
          onDelete={() => undefined}
          onSave={() => undefined}
          storeId={2}
          token="token-two"
        />,
      );
    });
    await flush();
    await act(async () => clients[0]?.onNotification(notification({notificationId: 3, title: 'Stale event'})));
    await flush();

    // Then: duplicate delivery is one inbox item and no old notice, selection, receipt, toast, or notification survives the scope switch.
    await flush();
    expect(button(screen.root, '알림 0개')).toBeTruthy();
    expect(visibleText(screen.root, 'Initial notice')).toHaveLength(0);
    expect(visibleText(screen.root, 'Owner')).toHaveLength(0);
    expect(visibleText(screen.root, 'Store two notice')).toHaveLength(1);
    expect(visibleText(screen.root, 'Live notice')).toHaveLength(0);
  });

  it('shows expired-token recovery and prevents STAFF receipt-detail requests', async () => {
    // Given: a STAFF user is connected to one unread notice.
    noticeRecords.mockResolvedValue([notice()]);
    notificationRecords.mockResolvedValue([]);
    const screen = await render('STAFF');

    // When: the token expires and the user opens the notice.
    await act(async () => clients.at(-1)?.onError(new NotificationConnectionError('token', new Error('expired'))));
    await flush();
    expect(visibleText(screen.root, '로그인이 만료되었어요. 다시 로그인해 주세요.')).toHaveLength(1);
    await act(async () => button(screen.root, 'Initial notice').props.onPress());
    await flush();

    // Then: the recovery is visible and the STAFF guard keeps receipt data behind the OWNER boundary.
    expect(noticeReceipts).not.toHaveBeenCalled();
  });

  it('surfaces a receipt 403 as a recoverable OWNER-only detail error', async () => {
    // Given: an OWNER opens a notice but receipt detail is denied.
    noticeRecords.mockResolvedValue([notice()]);
    notificationRecords.mockResolvedValue([]);
    noticeRead.mockResolvedValue({noticeId: 1, readAt: timestamp});
    noticeReceipts.mockRejectedValue(new ApiEnvelopeError(403, 'forbidden'));
    const screen = await render();

    // When: the notice detail loads its receipts.
    await act(async () => button(screen.root, 'Initial notice').props.onPress());
    await flush();

    // Then: the authorization recovery is shown without receipt rows.
    expect(visibleText(screen.root, '읽음 현황은 매장 OWNER만 확인할 수 있어요.')).toHaveLength(1);
    expect(visibleText(screen.root, 'Owner')).toHaveLength(0);
  });
});
