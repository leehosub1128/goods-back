import {Client, type IFrame, type IMessage} from '@stomp/stompjs';
import {File} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {Platform} from 'react-native';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {attendancesApi} from './attendancesApi';
import {insightsApi, LocalShareUnavailableError, shareLocalCsv} from './insightsApi';
import {inventoryApi} from './inventoryApi';
import {issuesApi} from './issuesApi';
import {noticesApi} from './noticesApi';
import {
  createNotificationClient,
  createSyncedNotificationClient,
  ExpiredAuthTokenError,
  NotificationConnectionError,
} from './notificationsApi';
import {mergeNotifications} from '../features/notifications/state';
import type {Notification} from '../features/notifications/model';

const localTime = '2026-08-03T10:00:00';
const issue = {
  issueId: 1, storeId: 2, reporterId: 3, assigneeId: null, assigneeName: null,
  inventoryItemId: null, inventoryItemName: null, categoryId: null, categoryName: null, title: 'Leak', content: 'Pipe leak',
  issueType: 'FAILURE', location: null, status: 'OPEN', priority: 'HIGH',
  processingResult: null, resolvedAt: null, closedAt: null, version: 0,
  attachments: [], createdAt: localTime, updatedAt: localTime,
};
const notice = {
  noticeId: 1, storeId: 2, writerId: 3, title: 'Title', content: 'Body', pinned: false,
  createdAt: localTime, updatedAt: localTime, readAt: null, readCount: 0, targetCount: 2,
};
const inventory = {
  inventoryItemId: 1, storeId: 2, name: 'Cup', currentQuantity: 2, targetQuantity: 10,
  reorderPoint: 3, recommendedOrderQuantity: 8, hasPhoto: false, version: 0, createdAt: localTime, updatedAt: localTime,
  categoryId: null, categoryName: null,
};

function envelope(data: unknown): Response {
  return new Response(JSON.stringify({success: true, message: 'ok', data}));
}

function frame(): IFrame {
  return {command: 'CONNECTED', headers: {}, isBinaryBody: false, body: '', binaryBody: new Uint8Array()};
}

const liveNotification = {
  notificationId: 7,
  type: 'NOTICE_CREATED',
  title: 'Shift update',
  body: 'Check the notice board.',
  read: false,
  createdAt: '2026-08-03T10:00:00+09:00',
  readAt: null,
};

function notificationMessage(notification: unknown): IMessage {
  return {
    command: 'MESSAGE', headers: {}, isBinaryBody: false, body: JSON.stringify(notification),
    binaryBody: new Uint8Array(), ack: () => undefined, nack: () => undefined,
  };
}

describe('multipart and remaining mutation contracts', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('uploads issue JSON and every selected image as multipart parts (web)', async () => {
    Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    let sent: Request | undefined;
    vi.stubGlobal('fetch', vi.fn((request: Request | string) => {
      if (typeof request === 'string') return Promise.resolve(new Response('photo'));
      sent = request.clone();
      return Promise.resolve(envelope(issue));
    }));
    await issuesApi.createIssue('t', 2, {
      title: 'Leak', content: 'Pipe leak', issueType: 'FAILURE',
      images: [{uri: 'file:///one.jpg', name: 'one.jpg', mimeType: 'image/jpeg'}],
    });
    const body = await sent?.text();
    expect(body).toContain('name="issue"');
    expect(body).toContain('name="files"; filename="one.jpg"');
    expect(body).toContain('Content-Type: image/jpeg');
    expect(sent?.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
  });

  it('uploads issue JSON and every selected image as multipart parts (native)', async () => {
    Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
    const write = vi.fn();
    const copy = vi.fn();
    Object.defineProperties(File.prototype, {
      uri: {value: 'file:///cache/one.jpg', configurable: true},
      write: {value: write, configurable: true},
      copy: {value: copy, configurable: true},
    });
    let sent: Request | undefined;
    vi.stubGlobal('fetch', vi.fn((request: Request) => {
      sent = request.clone();
      return Promise.resolve(envelope(issue));
    }));
    try {
      await issuesApi.createIssue('t', 2, {
        title: 'Leak', content: 'Pipe leak', issueType: 'FAILURE',
        images: [{uri: 'content://media/one.jpg', name: 'one.jpg', mimeType: 'image/jpeg'}],
      });
    } finally {
      Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    }
    // The picker's content:// URI can't be read directly, so the native path must copy it
    // into app-local storage before uploading (see issuesApi.ts for why).
    expect(write).toHaveBeenCalledOnce();
    expect(copy).toHaveBeenCalledOnce();
    expect(sent?.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
  });

  const mutations: readonly [string, () => Promise<unknown>, unknown, string, string][] = [
    ['preset update', () => issuesApi.updateIssuePreset('t', 2, 1, {name: 'Leak', title: 'Leak', content: 'Check', issueType: 'FAILURE', location: null}), {presetId: 1, name: 'Leak', title: 'Leak', content: 'Check', issueType: 'FAILURE', location: null}, '/stores/2/issues/presets/1', 'PUT'],
    ['preset delete', () => issuesApi.deleteIssuePreset('t', 2, 1), null, '/stores/2/issues/presets/1', 'DELETE'],
    ['attachment delete', () => issuesApi.deleteIssueAttachment('t', 2, 1, 4), null, '/stores/2/issues/1/attachments/4', 'DELETE'],
    ['issue delete', () => issuesApi.deleteIssue('t', 2, 1), null, '/stores/2/issues/1', 'DELETE'],
    ['notice create', () => noticesApi.saveNotice('t', 2, {id: 0, storeId: 2, title: 'Title', content: 'Body', pinned: false}), notice, '/stores/2/notices', 'POST'],
    ['notice update', () => noticesApi.saveNotice('t', 2, {id: 1, storeId: 2, title: 'Title', content: 'Body', pinned: false}), notice, '/stores/2/notices/1', 'PUT'],
    ['notice delete', () => noticesApi.deleteNotice('t', 2, 1), null, '/stores/2/notices/1', 'DELETE'],
    ['attendance update', () => attendancesApi.updateAttendanceRecord('t', 2, 1, {type: 'CLOCK_OUT'}), {attendanceId: 1, storeId: 2, memberId: 3, type: 'CLOCK_OUT', recordedAt: localTime, memo: null, createdAt: localTime}, '/stores/2/attendances/1', 'PUT'],
    ['attendance delete', () => attendancesApi.deleteAttendance('t', 2, 1), null, '/stores/2/attendances/1', 'DELETE'],
    ['inventory create', () => inventoryApi.createInventoryItem('t', 2, {name: 'Cup', currentQuantity: 2, targetQuantity: 10, reorderPoint: 3, categoryId: null}), inventory, '/stores/2/inventory', 'POST'],
    ['inventory update', () => inventoryApi.updateInventoryItem('t', 2, 1, {name: 'Cup', targetQuantity: 10, reorderPoint: 3, version: 0, categoryId: null}), inventory, '/stores/2/inventory/1', 'PUT'],
    ['inventory adjust', () => inventoryApi.adjustInventoryItem('t', 2, 1, {quantityDelta: -1, reason: 'Used', version: 0}), inventory, '/stores/2/inventory/1/adjustments', 'POST'],
    ['template create', () => insightsApi.createChecklistTemplate('t', 2, {title: 'Close', tasks: ['Lock']}), {templateId: 1, title: 'Close', createdByMemberId: 3, createdAt: '2026-08-03T01:00:00Z', tasks: []}, '/stores/2/improvements/checklists/templates', 'POST'],
  ];

  it.each(mutations)('validates %s', async (_name, invoke, data, path, method) => {
    let sent: Request | undefined;
    vi.stubGlobal('fetch', vi.fn((request: Request) => {
      sent = request;
      return Promise.resolve(envelope(data));
    }));
    await invoke();
    expect(sent?.url).toBe(`http://localhost:8080${path}`);
    expect(sent?.method).toBe(method);
  });

  it('downloads an authenticated attachment as a raw response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('bytes')));
    await expect(issuesApi.downloadIssueAttachment('t', 2, 1, 4).then(response => response.text()))
      .resolves.toBe('bytes');
  });
});

describe('notification reconnect and report platform branches', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('delivers live callbacks while the notification state merge deduplicates replay', async () => {
    let inbox: readonly Notification[] = [];
    let receive: ((message: IMessage) => void) | undefined;
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(envelope([]))));
    const client = createSyncedNotificationClient({
      getToken: () => 'token',
      onResync: notifications => { inbox = mergeNotifications(inbox, notifications); },
      onNotification: notification => { inbox = mergeNotifications(inbox, [notification]); },
      onError: vi.fn(),
    });
    vi.spyOn(client, 'subscribe').mockImplementation((destination, callback) => {
      if (destination === '/user/queue/notifications') receive = callback;
      return {id: 'notifications', unsubscribe: vi.fn()};
    });

    // Given: an empty recovery and a duplicate STOMP delivery
    // When: both broker frames arrive through the installed callback
    await client.onConnect(frame());
    if (!receive) throw new Error('Expected notification subscription callback.');
    receive(notificationMessage(liveNotification));
    receive(notificationMessage(liveNotification));

    // Then: the visible inbox has the live notification exactly once
    expect(inbox.map(notification => notification.notificationId)).toEqual([liveNotification.notificationId]);
  });

  it('establishes the STOMP subscription before REST catch-up starts', async () => {
    let resolveRecovery: ((response: Response) => void) | undefined;
    const recovery = new Promise<Response>(resolve => { resolveRecovery = resolve; });
    let markRestStarted: (() => void) | undefined;
    const restStarted = new Promise<void>(resolve => { markRestStarted = resolve; });
    const order: string[] = [];
    const recovered: number[] = [];
    vi.stubGlobal('fetch', vi.fn(() => {
      order.push('rest');
      if (!markRestStarted) throw new Error('Expected REST start signal.');
      markRestStarted();
      return recovery;
    }));
    const client = createSyncedNotificationClient({
      getToken: () => 'token',
      onResync: notifications => recovered.push(...notifications.map(notification => notification.notificationId)),
      onNotification: vi.fn(),
      onError: vi.fn(),
    });
    vi.spyOn(client, 'subscribe').mockImplementation((_destination, _callback) => {
      order.push('subscribe');
      return {id: 'notifications', unsubscribe: vi.fn()};
    });

    // Given: REST catch-up remains pending after the broker connects.
    const connected = client.onConnect(frame());
    await restStarted;

    // When: the connection begins its live subscription and catch-up request.
    expect(order).toContain('subscribe');
    expect(order).toContain('rest');
    expect(order.indexOf('subscribe')).toBeLessThan(order.indexOf('rest'));
    if (!resolveRecovery) throw new Error('Expected pending REST recovery.');
    resolveRecovery(envelope([liveNotification]));
    await connected;

    // Then: the pending catch-up is still delivered after the subscription is installed.
    expect(recovered).toEqual([liveNotification.notificationId]);
  });

  it('rejects an expired token before opening STOMP', () => {
    const payload = btoa(JSON.stringify({exp: 1}));
    expect(() => createNotificationClient({token: `x.${payload}.x`, onError: vi.fn()}))
      .toThrow(ExpiredAuthTokenError);
  });

  it('rejects an unknown live notification type at the API boundary', async () => {
    const received: number[] = [];
    const errors: string[] = [];
    let receive: ((message: IMessage) => void) | undefined;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(envelope([])));
    const client = createSyncedNotificationClient({
      getToken: () => 'token',
      onResync: vi.fn(),
      onNotification: notification => received.push(notification.notificationId),
      onError: error => errors.push(error.source),
    });
    vi.spyOn(client, 'subscribe').mockImplementation((destination, callback) => {
      if (destination === '/user/queue/notifications') receive = callback;
      return {id: 'notifications', unsubscribe: vi.fn()};
    });

    // Given: an active live-notification subscription.
    await client.onConnect(frame());
    if (!receive) throw new Error('Expected notification subscription callback.');

    // When: the broker sends an unsupported notification type.
    receive(notificationMessage({...liveNotification, type: 'UNKNOWN_EVENT'}));

    // Then: parsing rejects it before it can affect application state.
    expect(received).toEqual([]);
    expect(errors).toEqual(['payload']);
  });

  it('accepts inventory and analytics events at the live API boundary', async () => {
    const received: string[] = [];
    const errors: string[] = [];
    let receive: ((message: IMessage) => void) | undefined;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(envelope([])));
    const client = createSyncedNotificationClient({
      getToken: () => 'token',
      onResync: vi.fn(),
      onNotification: notification => received.push(notification.type),
      onError: error => errors.push(error.source),
    });
    vi.spyOn(client, 'subscribe').mockImplementation((destination, callback) => {
      if (destination === '/user/queue/notifications') receive = callback;
      return {id: 'notifications', unsubscribe: vi.fn()};
    });

    // Given: an active subscription for the typed live-notification boundary.
    await client.onConnect(frame());
    if (!receive) throw new Error('Expected notification subscription callback.');

    // When: inventory and analytics events arrive from the broker.
    receive(notificationMessage({...liveNotification, notificationId: 8, type: 'INVENTORY_UPDATED'}));
    receive(notificationMessage({...liveNotification, notificationId: 9, type: 'ANALYTICS_UPDATED'}));

    // Then: both parsed events are forwarded without a payload error.
    expect(received).toEqual(['INVENTORY_UPDATED', 'ANALYTICS_UPDATED']);
    expect(errors).toEqual([]);
  });

  it('keeps live delivery active when REST resync rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const received: number[] = [];
    const errors: string[] = [];
    let receive: ((message: IMessage) => void) | undefined;
    const client = createSyncedNotificationClient({
      getToken: () => 'token',
      onResync: vi.fn(),
      onNotification: notification => received.push(notification.notificationId),
      onError: error => errors.push(error.source),
    });
    vi.spyOn(client, 'subscribe').mockImplementation((destination, callback) => {
      if (destination === '/user/queue/notifications') receive = callback;
      return {id: 'notifications', unsubscribe: vi.fn()};
    });

    // Given: a broker connection whose REST catch-up is offline
    // When: a live event arrives after the failed catch-up
    await client.onConnect(frame());
    if (!receive) throw new Error('Expected notification subscription callback.');
    receive(notificationMessage(liveNotification));

    // Then: the live event remains observable and the failed catch-up is reported
    expect(received).toEqual([liveNotification.notificationId]);
    expect(errors).toEqual(['rest']);
  });

  it('delivers a live event that arrives before REST recovery completes', async () => {
    let resolveRecovery: ((response: Response) => void) | undefined;
    const recovery = new Promise<Response>(resolve => { resolveRecovery = resolve; });
    const received: number[] = [];
    const recovered: number[] = [];
    let receive: ((message: IMessage) => void) | undefined;
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => recovery));
    const client = createSyncedNotificationClient({
      getToken: () => 'token',
      onResync: notifications => recovered.push(...notifications.map(notification => notification.notificationId)),
      onNotification: notification => received.push(notification.notificationId),
      onError: vi.fn(),
    });
    vi.spyOn(client, 'subscribe').mockImplementation((destination, callback) => {
      if (destination === '/user/queue/notifications') receive = callback;
      return {id: 'notifications', unsubscribe: vi.fn()};
    });

    // Given: REST recovery is still pending after the broker connects
    // When: a new event arrives before that recovery resolves
    const connected = client.onConnect(frame());
    if (!receive) throw new Error('Expected notification subscription before REST recovery.');
    receive(notificationMessage(liveNotification));
    if (!resolveRecovery) throw new Error('Expected pending REST recovery.');
    resolveRecovery(envelope([]));
    await connected;

    // Then: the event is delivered rather than lost in the catch-up window
    expect(received).toEqual([liveNotification.notificationId]);
    expect(recovered).toEqual([]);
  });

  it('downloads CSV through the browser branch', async () => {
    const click = vi.fn();
    vi.stubGlobal('document', {createElement: vi.fn(() => ({href: '', download: '', click}))});
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:report');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('header\nvalue')));
    await expect(insightsApi.downloadImprovementCsv('t', 2, {from: '2026-08-01', to: '2026-08-03'}))
      .resolves.toEqual({kind: 'downloaded', filename: 'improvement-report-2026-08-01-2026-08-03.csv'});
    expect(click).toHaveBeenCalledOnce();
  });

  it('rejects unsupported web local-file sharing', async () => {
    await expect(shareLocalCsv('file:///report.csv')).rejects.toBeInstanceOf(LocalShareUnavailableError);
  });

  it('writes CSV to a native cache file before sharing it', async () => {
    const write = vi.fn();
    Object.defineProperties(File.prototype, {
      uri: {value: 'file:///cache/report.csv', configurable: true},
      write: {value: write, configurable: true},
    });
    vi.mocked(Sharing.isAvailableAsync).mockResolvedValue(true);
    vi.mocked(Sharing.shareAsync).mockResolvedValue();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('header\nvalue')));
    Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
    try {
      await expect(insightsApi.downloadImprovementCsv('t', 2, {from: '2026-08-01', to: '2026-08-03'}))
        .resolves.toEqual({kind: 'shared', uri: 'file:///cache/report.csv'});
      expect(write).toHaveBeenCalledWith('header\nvalue');
      expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/report.csv', expect.any(Object));
    } finally {
      Object.defineProperty(Platform, 'OS', {value: 'web', configurable: true});
    }
  });
});
