import type {WebPushSubscriptionPayload} from '../../api/webPushApi';

export function isWebPushSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator
    && typeof window !== 'undefined' && 'PushManager' in window;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function toSubscriptionPayload(subscription: PushSubscription): WebPushSubscriptionPayload | null {
  const json = subscription.toJSON();
  if (!json.keys?.p256dh || !json.keys?.auth) return null;
  return {
    endpoint: subscription.endpoint,
    p256dhKey: json.keys.p256dh,
    authKey: json.keys.auth,
    userAgent: navigator.userAgent,
  };
}

export async function currentWebPushSubscription(): Promise<WebPushSubscriptionPayload | null> {
  const registration = await navigator.serviceWorker.register('/sw.js');
  const subscription = await registration.pushManager.getSubscription();
  return subscription ? toSubscriptionPayload(subscription) : null;
}

export async function subscribeToWebPush(vapidPublicKey: string): Promise<WebPushSubscriptionPayload> {
  const registration = await navigator.serviceWorker.register('/sw.js');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('브라우저 알림 권한이 거부되었습니다.');
  }
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
  });
  const payload = toSubscriptionPayload(subscription);
  if (!payload) {
    throw new Error('구독 키를 확인할 수 없습니다.');
  }
  return payload;
}

export async function unsubscribeFromWebPush(): Promise<string | null> {
  const registration = await navigator.serviceWorker.register('/sw.js');
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return null;
  const endpoint = subscription.endpoint;
  await subscription.unsubscribe();
  return endpoint;
}
