import {Client, type IMessage} from '@stomp/stompjs';
import {z} from 'zod';
import {
  notificationSchema,
  unreadCountSchema,
  storeRealtimeUpdateSchema,
  type Notification,
  type StoreRealtimeUpdate,
} from '../features/notifications/model';
import {API_BASE_URL, MissingAuthTokenError, authenticatedRequest} from './core';

export const NOTIFICATION_RECONNECT_DELAY_MS = 5_000;
const DESTINATION = '/user/queue/notifications';
const STORE_UPDATES_DESTINATION = '/user/queue/store-updates';

type NotificationErrorSource = 'stomp' | 'websocket' | 'rest' | 'payload' | 'token';

export class NotificationConnectionError extends Error {
  readonly name = 'NotificationConnectionError';
  constructor(readonly source: NotificationErrorSource, readonly detail: unknown) {
    super(`Notification ${source} connection failed.`);
  }
}

export class ExpiredAuthTokenError extends Error {
  readonly name = 'ExpiredAuthTokenError';
  constructor() {
    super('인증 토큰이 만료되었습니다.');
  }
}

type NotificationClientOptions = {
  readonly token: string;
  readonly onError: (error: NotificationConnectionError) => void;
};

type SyncedNotificationClientOptions = {
  readonly getToken: () => string;
  readonly onResync: (notifications: readonly Notification[]) => void;
  readonly onNotification: (notification: Notification) => void;
  readonly onStoreUpdate?: (update: StoreRealtimeUpdate) => void;
  readonly onReconnect?: () => void;
  readonly onError: (error: NotificationConnectionError) => void;
  readonly now?: () => number;
};

export const notificationsApi = {
  getNotifications(token: string) {
    return authenticatedRequest('notifications', z.array(notificationSchema), {token});
  },
  getUnreadNotificationCount(token: string) {
    return authenticatedRequest('notifications/unread-count', unreadCountSchema, {token});
  },
  markNotificationRead(token: string, notificationId: number) {
    return authenticatedRequest(`notifications/${notificationId}/read`, notificationSchema, {
      token, options: {method: 'patch'},
    });
  },
  markAllNotificationsRead(token: string) {
    return authenticatedRequest('notifications/read-all', z.null(), {
      token, options: {method: 'patch'},
    });
  },
} as const;

function tokenExpirySeconds(token: string): number | undefined {
  const payload = token.split('.')[1];
  if (!payload) return undefined;
  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const parsed = z.object({exp: z.number()}).safeParse(JSON.parse(atob(padded)));
    return parsed.success ? parsed.data.exp : undefined;
  } catch (error) {
    if (error instanceof Error) return undefined;
    throw error;
  }
}

function validToken(token: string, now: number): string {
  if (!token.trim()) throw new MissingAuthTokenError();
  const expiry = tokenExpirySeconds(token);
  if (expiry !== undefined && expiry <= Math.floor(now / 1_000)) {
    throw new ExpiredAuthTokenError();
  }
  return token;
}

function parseLiveNotification(message: IMessage): Notification {
  return notificationSchema.parse(JSON.parse(message.body));
}

function parseStoreRealtimeUpdate(message: IMessage): StoreRealtimeUpdate {
  return storeRealtimeUpdateSchema.parse(JSON.parse(message.body));
}

export function createSyncedNotificationClient(options: SyncedNotificationClientOptions): Client {
  const now = options.now ?? Date.now;
  const client = new Client({
    brokerURL: `${API_BASE_URL.replace(/^http/, 'ws')}/ws`,
    reconnectDelay: NOTIFICATION_RECONNECT_DELAY_MS,
    beforeConnect: async () => {
      try {
        const token = validToken(options.getToken(), now());
        client.connectHeaders = {Authorization: `Bearer ${token}`};
      } catch (error) {
        options.onError(new NotificationConnectionError('token', error));
        throw error;
      }
    },
    onConnect: async () => {
      try {
        const token = validToken(options.getToken(), now());
        client.subscribe(DESTINATION, message => {
          try {
            options.onNotification(parseLiveNotification(message));
          } catch (error) {
            options.onError(new NotificationConnectionError('payload', error));
          }
        });
        client.subscribe(STORE_UPDATES_DESTINATION, message => {
          try {
            options.onStoreUpdate?.(parseStoreRealtimeUpdate(message));
          } catch (error) {
            options.onError(new NotificationConnectionError('payload', error));
          }
        });
        const missed = await notificationsApi.getNotifications(token);
        options.onResync(missed);
        options.onReconnect?.();
      } catch (error) {
        options.onError(new NotificationConnectionError('rest', error));
      }
    },
    onStompError: frame => options.onError(new NotificationConnectionError('stomp', frame)),
    onWebSocketError: event => options.onError(new NotificationConnectionError('websocket', event)),
  });
  return client;
}

export function createNotificationClient(options: NotificationClientOptions): Client {
  const token = validToken(options.token, Date.now());
  return new Client({
    brokerURL: `${API_BASE_URL.replace(/^http/, 'ws')}/ws`,
    connectHeaders: {Authorization: `Bearer ${token}`},
    reconnectDelay: NOTIFICATION_RECONNECT_DELAY_MS,
    onStompError: frame => options.onError(new NotificationConnectionError('stomp', frame)),
    onWebSocketError: event => options.onError(new NotificationConnectionError('websocket', event)),
  });
}
