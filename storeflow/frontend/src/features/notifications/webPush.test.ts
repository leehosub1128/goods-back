import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
  currentWebPushSubscription,
  isWebPushSupported,
  subscribeToWebPush,
  unsubscribeFromWebPush,
} from './webPush';

function mockSubscription(overrides: {endpoint?: string; p256dh?: string; auth?: string} = {}) {
  const endpoint = overrides.endpoint ?? 'https://push.example.test/endpoint';
  return {
    endpoint,
    unsubscribe: vi.fn().mockResolvedValue(true),
    toJSON: () => ({
      endpoint,
      keys: {p256dh: overrides.p256dh ?? 'p256dh-key', auth: overrides.auth ?? 'auth-key'},
    }),
  };
}

describe('webPush', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports unsupported when the browser lacks serviceWorker or PushManager', () => {
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('window', {});
    expect(isWebPushSupported()).toBe(false);
  });

  it('reports supported when both serviceWorker and PushManager are present', () => {
    vi.stubGlobal('navigator', {serviceWorker: {}});
    vi.stubGlobal('window', {PushManager: function PushManager() { /* stub */ }});
    expect(isWebPushSupported()).toBe(true);
  });

  it('returns null when there is no existing subscription', async () => {
    const getSubscription = vi.fn().mockResolvedValue(null);
    const register = vi.fn().mockResolvedValue({pushManager: {getSubscription}});
    vi.stubGlobal('navigator', {serviceWorker: {register}});

    await expect(currentWebPushSubscription()).resolves.toBeNull();
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('returns the existing subscription payload when a subscription is already registered', async () => {
    const auth = Buffer.alloc(16, 7).toString('base64url');
    const p256dh = Buffer.alloc(65, 4).toString('base64url');
    const subscription = mockSubscription({endpoint: 'https://push.example.test/existing', p256dh, auth});
    const getSubscription = vi.fn().mockResolvedValue(subscription);
    const register = vi.fn().mockResolvedValue({pushManager: {getSubscription}});
    vi.stubGlobal('navigator', {serviceWorker: {register}, userAgent: 'test-agent'});

    await expect(currentWebPushSubscription()).resolves.toEqual({
      endpoint: 'https://push.example.test/existing',
      p256dhKey: p256dh,
      authKey: auth,
      userAgent: 'test-agent',
    });
  });

  it('subscribes and returns the payload the backend expects', async () => {
    const auth = Buffer.alloc(16, 7).toString('base64url');
    const p256dh = Buffer.alloc(65, 4).toString('base64url');
    const subscription = mockSubscription({p256dh, auth});
    const subscribe = vi.fn().mockResolvedValue(subscription);
    const register = vi.fn().mockResolvedValue({pushManager: {subscribe}});
    vi.stubGlobal('navigator', {serviceWorker: {register}, userAgent: 'test-agent'});
    vi.stubGlobal('Notification', {requestPermission: vi.fn().mockResolvedValue('granted')});
    vi.stubGlobal('atob', (value: string) => Buffer.from(value, 'base64').toString('binary'));

    await expect(subscribeToWebPush('vapid-public-key')).resolves.toEqual({
      endpoint: 'https://push.example.test/endpoint',
      p256dhKey: p256dh,
      authKey: auth,
      userAgent: 'test-agent',
    });
    expect(subscribe).toHaveBeenCalledWith(expect.objectContaining({userVisibleOnly: true}));
  });

  it('throws when the user denies the notification permission', async () => {
    const register = vi.fn().mockResolvedValue({pushManager: {}});
    vi.stubGlobal('navigator', {serviceWorker: {register}});
    vi.stubGlobal('Notification', {requestPermission: vi.fn().mockResolvedValue('denied')});

    await expect(subscribeToWebPush('vapid-public-key')).rejects.toThrow('브라우저 알림 권한이 거부되었습니다.');
  });

  it('unsubscribes and returns the endpoint that was removed', async () => {
    const subscription = mockSubscription({endpoint: 'https://push.example.test/to-remove'});
    const getSubscription = vi.fn().mockResolvedValue(subscription);
    const register = vi.fn().mockResolvedValue({pushManager: {getSubscription}});
    vi.stubGlobal('navigator', {serviceWorker: {register}});

    await expect(unsubscribeFromWebPush()).resolves.toBe('https://push.example.test/to-remove');
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it('returns null when unsubscribing without an existing subscription', async () => {
    const getSubscription = vi.fn().mockResolvedValue(null);
    const register = vi.fn().mockResolvedValue({pushManager: {getSubscription}});
    vi.stubGlobal('navigator', {serviceWorker: {register}});

    await expect(unsubscribeFromWebPush()).resolves.toBeNull();
  });
});
