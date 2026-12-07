import {IssueStatus} from '../types/models';

const STATUS_TEXT: Record<IssueStatus, string> = {
  OPEN: '대기',
  IN_PROGRESS: '진행',
  RESOLVED: '완료',
  CLOSED: '종료',
};

export function statusText(status: IssueStatus) {
  return STATUS_TEXT[status];
}
