import {z} from 'zod';

export const notificationTypeSchema = z.enum([
  'ISSUE_CREATED',
  'ISSUE_ASSIGNED',
  'ISSUE_COMMENTED',
  'ISSUE_STATUS_CHANGED',
  'ISSUE_URGENT_SET',
  'NOTICE_CREATED',
  'WORKFORCE_REQUESTED',
  'WORKFORCE_DECIDED',
  'SUBSTITUTE_REQUESTED',
  'SUBSTITUTE_ASSIGNED',
  'CHECKLIST_ASSIGNED',
  'INVENTORY_UPDATED',
  'INVENTORY_LOW_STOCK',
  'ANALYTICS_UPDATED',
  'STORE_JOIN_REQUESTED',
  'STORE_JOIN_APPROVED',
  'STORE_JOIN_REJECTED',
  'STORE_ACCESS_REVOKED',
  'STORE_MEMBER_LEFT',
]);

export const notificationSchema = z.object({
  notificationId: z.number().int().positive(),
  type: notificationTypeSchema,
  title: z.string(),
  body: z.string(),
  read: z.boolean(),
  createdAt: z.iso.datetime({offset: true}),
  readAt: z.iso.datetime({offset: true}).nullable(),
  storeId: z.number().int().positive().nullable().optional(),
  issueId: z.number().int().positive().nullable().optional(),
}).readonly();

export const unreadCountSchema = z.object({
  unreadCount: z.number().int().nonnegative(),
}).readonly();

export type Notification = z.output<typeof notificationSchema>;

export const storeRealtimeUpdateSchema = z.object({
  type: z.union([notificationTypeSchema, z.literal('STORE_REFRESH'), z.literal('STORE_MEMBERSHIP_REFRESH')]),
  storeId: z.number().int().positive().nullable(),
}).readonly();

export type StoreRealtimeUpdate = z.output<typeof storeRealtimeUpdateSchema>;

// Subset of notificationTypeSchema that members can individually toggle. Excludes
// INVENTORY_UPDATED/ANALYTICS_UPDATED, which the backend never actually emits.
export const notificationPreferenceTypeSchema = z.enum([
  'ISSUE_CREATED',
  'ISSUE_ASSIGNED',
  'ISSUE_COMMENTED',
  'ISSUE_STATUS_CHANGED',
  'ISSUE_URGENT_SET',
  'NOTICE_CREATED',
  'WORKFORCE_REQUESTED',
  'WORKFORCE_DECIDED',
  'SUBSTITUTE_REQUESTED',
  'SUBSTITUTE_ASSIGNED',
  'CHECKLIST_ASSIGNED',
  'INVENTORY_LOW_STOCK',
]);

export const notificationPreferenceSchema = z.object({
  type: notificationPreferenceTypeSchema,
  enabled: z.boolean(),
  thresholdPercent: z.number().int().min(1).max(100).nullable(),
}).readonly();

export type NotificationPreferenceType = z.output<typeof notificationPreferenceTypeSchema>;
export type NotificationPreference = z.output<typeof notificationPreferenceSchema>;
