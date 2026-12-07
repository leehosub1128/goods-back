import {ApiEnvelopeError, NetworkUnavailableError} from '../../api/core';
import type {AppIconName} from '../../components/AppIcon';
import type {IssueStatus, IssueType} from './model';
import type {PickedImage} from './workspaceTypes';

export const issueTypes = [
  {key: 'FAILURE', label: '기기 고장', accessibilityLabel: '고장', icon: 'construct-outline'},
  {key: 'OUT_OF_STOCK', label: '재고 부족', accessibilityLabel: '재고 부족', icon: 'cube-outline'},
  {key: 'DAMAGE', label: '시설 파손', accessibilityLabel: '파손', icon: 'storefront-outline'},
  {key: 'QUALITY', label: '품질·위생', accessibilityLabel: '품질', icon: 'water-outline'},
  {key: 'INSPECTION', label: '점검 요청', accessibilityLabel: '점검', icon: 'shield-checkmark-outline'},
  {key: 'OTHER', label: '기타', accessibilityLabel: '기타', icon: 'ellipsis-horizontal'},
] as const satisfies readonly {readonly key: IssueType; readonly label: string; readonly accessibilityLabel: string; readonly icon: AppIconName}[];

export function issueTypeTone(type: IssueType): 'open' | 'pending' | 'done' | 'review' | 'error' {
  switch (type) {
    case 'FAILURE':
    case 'DAMAGE': return 'error';
    case 'OUT_OF_STOCK': return 'open';
    case 'QUALITY': return 'done';
    case 'INSPECTION': return 'review';
    case 'OTHER': return 'pending';
  }
}

export function transitionNoticeText(status: IssueStatus): string {
  switch (status) {
    case 'OPEN': return '이슈를 다시 열었습니다.';
    case 'IN_PROGRESS': return '처리를 시작했습니다.';
    case 'RESOLVED': return '처리를 완료하고 사장님에게 검토를 요청했습니다.';
    case 'CLOSED': return '이슈를 해결완료로 처리했습니다.';
  }
}

export function issueStatus(status: IssueStatus): {readonly label: string; readonly tone: 'open' | 'done' | 'review' | 'error'} {
  switch (status) {
    case 'OPEN': return {label: '대기', tone: 'error'};
    case 'IN_PROGRESS': return {label: '처리 중', tone: 'open'};
    case 'RESOLVED': return {label: '검토 요청', tone: 'review'};
    case 'CLOSED': return {label: '완료', tone: 'done'};
  }
}

export function timelineTone(status: IssueStatus | null, detail?: string | null): 'open' | 'pending' | 'done' | 'review' | 'error' {
  if (detail?.includes('긴급')) return 'error';
  switch (status) {
    case 'OPEN': return 'pending';
    case 'IN_PROGRESS': return 'open';
    case 'RESOLVED': return 'review';
    case 'CLOSED': return 'done';
    case null: return 'open';
  }
}

export function issueError(error: unknown): string {
  if (error instanceof NetworkUnavailableError) return '네트워크에 연결할 수 없습니다. 다시 시도해 주세요.';
  if (error instanceof ApiEnvelopeError && error.status === 413) return '사진 용량이 너무 큽니다. 5MB 이하 사진으로 다시 시도해 주세요.';
  if (error instanceof ApiEnvelopeError && error.status === 403) return '이 작업을 수행할 권한이 없습니다.';
  return error instanceof Error ? error.message : '요청을 처리하지 못했습니다.';
}

export function validatePickedImages(current: number, images: readonly PickedImage[]): string | null {
  if (current + images.length > 5) return '사진은 최대 5장까지 첨부할 수 있습니다.';
  if (images.some(image => image.size > 5 * 1024 * 1024)) return '사진 한 장은 5MB 이하여야 합니다.';
  if (images.some(image => image.mimeType !== 'image/png' && image.mimeType !== 'image/jpeg')) return 'JPG, PNG 사진만 첨부할 수 있습니다.';
  return null;
}

export function shortDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? value : `${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')} 등록`;
}

export function fullDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return value;
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${parsed.getFullYear()}.${pad(parsed.getMonth() + 1)}.${pad(parsed.getDate())} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export async function responseDataUri(response: Response): Promise<string> {
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new TypeError('첨부 사진을 표시할 수 없습니다.'));
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new TypeError('첨부 사진을 표시할 수 없습니다.'));
    reader.readAsDataURL(blob);
  });
}

export function issueTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return value;
  const now = new Date();
  const minutes = Math.floor((now.valueOf() - parsed.valueOf()) / 60000);
  if (minutes >= 0 && minutes < 60) return minutes < 1 ? '방금 전' : `${minutes}분 전`;
  const time = `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
  const sameDay = (left: Date, right: Date) => left.toDateString() === right.toDateString();
  if (sameDay(parsed, now)) return `오늘 ${time}`;
  if (sameDay(parsed, new Date(now.valueOf() - 86_400_000))) return `어제 ${time}`;
  return `${parsed.getMonth() + 1}월 ${parsed.getDate()}일 ${time}`;
}

export function shortTime(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf()) ? value : `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
}
