import {attendancesApi} from './attendancesApi';
import {API_BASE_URL} from './core';
import {dashboardApi} from './dashboardApi';
import {insightsApi} from './insightsApi';
import {inventoryApi} from './inventoryApi';
import {issuesApi} from './issuesApi';
import {memberApi} from './memberApi';
import {noticesApi} from './noticesApi';
import {notificationPreferencesApi} from './notificationPreferencesApi';
import {notificationsApi} from './notificationsApi';
import {storesApi} from './storesApi';
import {webPushApi} from './webPushApi';
import {workforceApi} from './workforceApi';

export {API_BASE_URL};
export type {LoginResult} from './schemas';
export {createNotificationClient, createSyncedNotificationClient} from './notificationsApi';
export {shareLocalCsv} from './insightsApi';
export type {IssueResponse, IssueStatus, IssueType} from '../features/issues/model';
export type {Notification} from '../features/notifications/model';
export type {Dashboard} from '../features/dashboard/model';

export const api = {
  ...memberApi,
  ...storesApi,
  ...issuesApi,
  ...noticesApi,
  ...attendancesApi,
  ...workforceApi,
  ...inventoryApi,
  ...notificationsApi,
  ...notificationPreferencesApi,
  ...webPushApi,
  ...insightsApi,
  ...dashboardApi,
} as const;
