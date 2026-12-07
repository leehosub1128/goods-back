import type {Notification} from './model';

export type NotificationErrorSource = 'stomp' | 'websocket' | 'rest' | 'payload' | 'token';

export function mergeNotifications(
  current: readonly Notification[],
  incoming: readonly Notification[],
): readonly Notification[] {
  const byId = new Map(current.map(item => [item.notificationId, item]));
  for (const item of incoming) byId.set(item.notificationId, item);
  return [...byId.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export function unreadNotificationCount(notifications: readonly Notification[]): number {
  return notifications.reduce((count, item) => count + Number(!item.read), 0);
}

export function notificationErrorMessage(source: NotificationErrorSource): string {
  switch (source) {
    case 'token':
      return '로그인이 만료되었어요. 다시 로그인해 주세요.';
    case 'rest':
      return '알림을 다시 가져오지 못했어요.';
    case 'payload':
      return '받은 알림을 확인하지 못했어요.';
    case 'stomp':
    case 'websocket':
      return '실시간 알림 연결이 끊겼어요. 자동으로 다시 연결할게요.';
  }
}

export function readNotificationLocally(
  notifications: readonly Notification[],
  notificationId: number,
): readonly Notification[] {
  return notifications.map(item =>
    item.notificationId === notificationId ? {...item, read: true} : item,
  );
}

export function requiresNoticeRefresh(notifications: readonly Notification[]): boolean {
  return notifications.some(item => item.type === 'NOTICE_CREATED');
}
