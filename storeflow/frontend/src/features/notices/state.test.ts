import {describe, expect, it} from 'vitest';
import type {NoticeResponse} from './model';
import {receiptFailureMessage, shouldMarkNoticeRead} from './state';

const notice: NoticeResponse = {
  noticeId: 7,
  storeId: 2,
  writerId: 3,
  title: '새 공지',
  content: '내용',
  pinned: false,
  hasPhoto: false,
  createdAt: '2026-08-03T10:00:00+09:00',
  updatedAt: '2026-08-03T10:00:00+09:00',
  readAt: null,
  readCount: 1,
  targetCount: 2,
};

describe('notice read state', () => {
  it('treats the writer as read without posting another receipt', () => {
    // Given: the writer opens a notice whose response omits readAt
    // When: the read gate evaluates writer identity
    // Then: no duplicate read request is needed
    expect(shouldMarkNoticeRead(notice, notice.writerId, false)).toBe(false);
  });

  it('posts once for an unread member and remains idempotent while pending', () => {
    // Given: another member opens an unread notice
    expect(shouldMarkNoticeRead(notice, 9, false)).toBe(true);

    // When: its request is already in flight
    // Then: a second open cannot post another receipt
    expect(shouldMarkNoticeRead(notice, 9, true)).toBe(false);
  });

  it('explains a STAFF 403 receipt-detail response without exposing member data', () => {
    // Given: the server denies receipt detail to STAFF
    // When: the feature maps the authorization status
    const message = receiptFailureMessage(403);

    // Then: the role boundary is explained without rendering receipt rows
    expect(message).toBe('읽음 현황은 매장 OWNER만 확인할 수 있어요.');
  });
});
