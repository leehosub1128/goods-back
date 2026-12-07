import {describe, expect, it} from 'vitest';
import {
  isStoreResponseCurrent,
  notificationRefreshTarget,
  notificationRoute,
  routeFor,
  routesFor,
} from './appNavigation';
import {requiresNoticeRefresh} from './features/notifications/state';
import type {Notification} from './features/notifications/model';

const notification: Notification = {
  notificationId: 1,
  type: 'ISSUE_ASSIGNED',
  title: 'Assigned',
  body: 'Issue assigned',
  read: false,
  createdAt: '2026-08-03T10:00:00+09:00',
  readAt: null,
};

describe('central application navigation', () => {
  it('keeps the four primary tabs while exposing role-scoped More routes', () => {
    // Given: authenticated OWNER and STAFF sessions
    // When: each session asks for the routes it can reach
    // Then: both keep four tabs and only OWNER receives privileged routes
    expect(routesFor('OWNER')).toEqual([
      'home', 'issues', 'notices', 'more', 'calendar', 'checklists', 'attendance', 'inventory', 'analytics',
      'improvement', 'stores', 'profile', 'notifications', 'notificationSettings', 'payroll', 'dashboard', 'staffDirectory',
    ]);
    expect(routesFor('STAFF')).toEqual([
      'home', 'issues', 'notices', 'more', 'calendar', 'checklists', 'attendance', 'inventory', 'analytics',
      'improvement', 'stores', 'profile', 'notifications', 'notificationSettings',
    ]);
  });

  it('returns a direct forbidden route to More instead of rendering it', () => {
    // Given: a STAFF session
    // When: an OWNER-only route is injected directly
    // Then: the shell resolves a safe reachable route
    expect(routeFor('STAFF', 'dashboard')).toBe('more');
    expect(routeFor('STAFF', 'payroll')).toBe('more');
  });

  it('rejects a late store response after a store switch or logout', () => {
    // Given: a request issued for store 1 in its original authenticated scope
    const request = {storeId: 1, generation: 3, token: 'owner-token'};

    // When: the selected store changes or the token is cleared
    // Then: stale payloads cannot overwrite the current surface
    expect(isStoreResponseCurrent(request, {storeId: 2, generation: 4, token: 'owner-token'})).toBe(false);
    expect(isStoreResponseCurrent(request, {storeId: null, generation: 4, token: ''})).toBe(false);
    expect(isStoreResponseCurrent(request, {storeId: 1, generation: 3, token: 'owner-token'})).toBe(true);
  });

  it('limits live invalidation to the feature that owns the notification', () => {
    // Given: live issue and notice notifications arriving through the shared socket
    const issueNotification = notification;
    const noticeNotification: Notification = {...notification, type: 'NOTICE_CREATED'};

    // When: the notice center decides whether to refresh notice records
    // Then: an issue event cannot reload unrelated notices, while a notice event can
    expect(requiresNoticeRefresh([issueNotification])).toBe(false);
    expect(requiresNoticeRefresh([noticeNotification])).toBe(true);
  });

  it('routes live feature events to one owning reload seam', () => {
    // Given: live events emitted by each feature owner
    // When: central navigation classifies their refresh owner
    // Then: no event can force a global reload
    expect(notificationRefreshTarget('ISSUE_ASSIGNED')).toBe('issues');
    expect(notificationRefreshTarget('WORKFORCE_DECIDED')).toBe('workforce');
    expect(notificationRefreshTarget('CHECKLIST_ASSIGNED')).toBe('insights');
    expect(notificationRefreshTarget('INVENTORY_UPDATED')).toBe('inventory');
    expect(notificationRefreshTarget('ANALYTICS_UPDATED')).toBe('insights');
    expect(notificationRefreshTarget('NOTICE_CREATED')).toBe(null);
  });

  it('opens a notification onto the screen that owns it, not the generic inbox', () => {
    // Given: a notification for each feature area
    // When: the user opens it from the inbox or a live toast
    // Then: navigation lands on that feature's screen, not the notification list itself
    expect(notificationRoute('ISSUE_ASSIGNED')).toBe('issues');
    expect(notificationRoute('ISSUE_STATUS_CHANGED')).toBe('issues');
    expect(notificationRoute('NOTICE_CREATED')).toBe('notices');
    expect(notificationRoute('WORKFORCE_REQUESTED')).toBe('attendance');
    expect(notificationRoute('WORKFORCE_DECIDED')).toBe('attendance');
    expect(notificationRoute('CHECKLIST_ASSIGNED')).toBe('checklists');
    expect(notificationRoute('INVENTORY_LOW_STOCK')).toBe('inventory');
    expect(notificationRoute('ANALYTICS_UPDATED')).toBe('analytics');
  });
});
