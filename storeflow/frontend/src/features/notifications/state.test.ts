import {describe, expect, it} from 'vitest';
import type {Notification} from './model';
import {mergeNotifications, notificationErrorMessage, requiresNoticeRefresh, unreadNotificationCount} from './state';

const liveNotice: Notification = {
  notificationId: 2,
  type: 'NOTICE_CREATED',
  title: '새 공지',
  body: '확인해 주세요.',
  read: false,
  createdAt: '2026-08-03T10:00:00+09:00',
  readAt: null,
};

describe('notification state', () => {
  it('keeps one live notice and restores one missed notice on reconnect', () => {
    // Given: a live notice already shown and a REST recovery containing it plus a missed event
    const missed = {...liveNotice, notificationId: 1, title: '놓친 공지'};

    // When: reconnect recovery enters the same merge seam as STOMP
    const recovered = mergeNotifications([liveNotice], [liveNotice, missed]);

    // Then: both events remain, newest first, without duplicating the live notice
    expect(recovered.map(item => item.notificationId)).toEqual([2, 1]);
    expect(unreadNotificationCount(recovered)).toBe(2);
  });

  it('ignores a duplicate STOMP delivery', () => {
    // Given: an event already delivered by STOMP
    // When: the broker redelivers the same notification id
    const notifications = mergeNotifications([liveNotice], [liveNotice]);

    // Then: the inbox and badge still contain one item
    expect(notifications).toHaveLength(1);
    expect(unreadNotificationCount(notifications)).toBe(1);
  });

  it('turns an expired-token connection failure into a sign-in recovery message', () => {
    // Given: the notification connection rejected an expired token
    // When: the error source is token
    const message = notificationErrorMessage('token');

    // Then: the UI asks for authentication instead of retrying blindly
    expect(message).toBe('로그인이 만료되었어요. 다시 로그인해 주세요.');
  });

  it('invalidates the notice list for recovered and live notice events', () => {
    // Given: a persisted notification announces a created notice
    // When: it enters through live delivery or reconnect recovery
    // Then: the visible notice records need one refresh
    expect(requiresNoticeRefresh([liveNotice])).toBe(true);
    expect(requiresNoticeRefresh([{...liveNotice, type: 'ISSUE_ASSIGNED'}])).toBe(false);
  });
});
