import type {NoticeResponse} from './model';

export function shouldMarkNoticeRead(
  notice: NoticeResponse,
  memberId: number,
  pending: boolean,
): boolean {
  return notice.writerId !== memberId && notice.readAt === null && !pending;
}

export function markNoticeReadLocally(notice: NoticeResponse, readAt: string): NoticeResponse {
  if (notice.readAt !== null) return notice;
  return {
    ...notice,
    readAt,
    readCount: notice.readCount === null ? null : notice.readCount + 1,
  };
}

export function receiptFailureMessage(status: number): string | null {
  return status === 403 ? '읽음 현황은 매장 OWNER만 확인할 수 있어요.' : null;
}
