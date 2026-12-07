import {z} from 'zod';
import {notificationPreferenceSchema, type NotificationPreferenceType} from '../features/notifications/model';
import {authenticatedRequest} from './core';

const path = (storeId: number, suffix = '') => `stores/${storeId}/notification-preferences${suffix}`;

export const notificationPreferencesApi = {
  getNotificationPreferences(token: string, storeId: number) {
    return authenticatedRequest(path(storeId), z.array(notificationPreferenceSchema), {token});
  },
  updateNotificationPreference(token: string, storeId: number, type: NotificationPreferenceType, input: {readonly enabled: boolean; readonly thresholdPercent: number | null}) {
    return authenticatedRequest(path(storeId, `/${type}`), notificationPreferenceSchema, {
      token, options: {method: 'put', json: input},
    });
  },
} as const;
