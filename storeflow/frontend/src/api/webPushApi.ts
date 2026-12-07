import {z} from 'zod';
import {authenticatedRequest} from './core';

export type WebPushSubscriptionPayload = {
  readonly endpoint: string;
  readonly p256dhKey: string;
  readonly authKey: string;
  readonly userAgent: string;
};

const vapidPublicKeySchema = z.object({publicKey: z.string()}).readonly();

export const webPushApi = {
  getVapidPublicKey(token: string) {
    return authenticatedRequest('push-subscriptions/vapid-public-key', vapidPublicKeySchema, {token});
  },
  registerWebPushSubscription(token: string, subscription: WebPushSubscriptionPayload) {
    return authenticatedRequest('push-subscriptions', z.null(), {
      token, options: {method: 'post', json: subscription},
    });
  },
  unregisterWebPushSubscription(token: string, endpoint: string) {
    return authenticatedRequest('push-subscriptions', z.null(), {
      token, options: {method: 'delete', searchParams: {endpoint}},
    });
  },
} as const;
