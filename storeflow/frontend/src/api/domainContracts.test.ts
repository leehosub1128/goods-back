import {beforeEach, describe, expect, it, vi} from 'vitest';
import {formatAnalyticsChange} from '../features/insights/model';
import {formatReorder, inventoryItemSchema} from '../features/inventory/model';
import {formatIssueStatus, issueResponseSchema} from '../features/issues/model';
import {formatAttendanceType, formatDate, formatKrw, formatPayroll} from '../features/workforce/model';
import {attendancesApi} from './attendancesApi';
import {ApiEnvelopeError, MalformedApiResponseError, NetworkUnavailableError, request, resolveApiBaseUrl} from './core';
import {dashboardApi} from './dashboardApi';
import {insightsApi} from './insightsApi';
import {inventoryApi} from './inventoryApi';
import {issuesApi} from './issuesApi';
import {noticesApi} from './noticesApi';
import {notificationsApi} from './notificationsApi';
import {workforceApi} from './workforceApi';
import {z} from 'zod';

const localTime = '2026-08-03T10:00:00';
const instant = '2026-08-03T01:00:00Z';
const issue = {
  issueId: 1, storeId: 2, reporterId: 3, assigneeId: null, assigneeName: null,
  inventoryItemId: null, inventoryItemName: null, categoryId: null, categoryName: null, title: 'Leak', content: 'Pipe leak',
  issueType: 'FAILURE', location: 'Kitchen', status: 'OPEN', priority: 'HIGH',
  processingResult: null, resolvedAt: null, closedAt: null, version: 0,
  attachments: [], createdAt: localTime, updatedAt: localTime,
};
const notice = {
  noticeId: 1, storeId: 2, writerId: 3, title: 'Title', content: 'Body', pinned: false, hasPhoto: false,
  createdAt: localTime, updatedAt: localTime, readAt: null, readCount: 0, targetCount: 2,
};
const attendance = {
  attendanceId: 1, storeId: 2, memberId: 3, type: 'CLOCK_IN', recordedAt: localTime,
  memo: null, createdAt: localTime,
};
const workforceRequest = {
  requestId: 1, storeId: 2, memberId: 3, type: 'TIME_OFF', requestedDate: '2026-08-04',
  details: 'Appointment', status: 'PENDING', decidedBy: null, decidedAt: null, createdAt: localTime,
};
const inventory = {
  inventoryItemId: 1, storeId: 2, name: 'Cup', currentQuantity: 2, targetQuantity: 10,
  reorderPoint: 3, recommendedOrderQuantity: 8, hasPhoto: false, version: 0, createdAt: localTime, updatedAt: localTime,
  categoryId: null, categoryName: null,
};
const analytics = {
  from: '2026-08-01', to: '2026-08-03', previousFrom: '2026-07-29', previousTo: '2026-07-31',
  totalCount: 0, previousTotalCount: 0, totalChange: 0, statusCounts: [], typeRatios: [],
  hourly: [], daily: [], items: [], stores: [], topFourHourWindow: null, repeats: [],
};
const improvement = {
  inputs: {from: '2026-08-01', to: '2026-08-03'},
  aggregates: {totalIssues: 0, previousIssues: 0, lowStockItems: 0, pendingRequests: 0},
  recommendations: [], generatedAt: instant,
};
const assignment = {
  assignmentId: 1, templateId: 1, templateTitle: 'Close', assigneeMemberId: 3,
  assignedByMemberId: 4, assignedAt: instant, tasks: [],
};

function envelope(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({success: status < 400, message: 'result', data}), {status});
}

describe('Tasks 4-12 success contracts', () => {
  beforeEach(() => vi.restoreAllMocks());

  const cases: readonly [string, () => Promise<unknown>, unknown, string, string][] = [
    ['issue list', () => issuesApi.getIssueRecords('t', 2), [issue], '/stores/2/issues', 'GET'],
    ['issue detail', () => issuesApi.getIssue('t', 2, 1), issue, '/stores/2/issues/1', 'GET'],
    ['issue assign', () => issuesApi.assignIssue('t', 2, 1, 3, 0), issue, '/stores/2/issues/1/assignee', 'PUT'],
    ['issue status', () => issuesApi.transitionIssue('t', 2, 1, {status: 'IN_PROGRESS', version: 0}), issue, '/stores/2/issues/1/status', 'PUT'],
    ['issue archive', () => issuesApi.archiveIssue('t', 2, 1, 0), issue, '/stores/2/issues/1/archive', 'PUT'],
    ['issue urgent', () => issuesApi.setIssueUrgent('t', 2, 1, true, 0), issue, '/stores/2/issues/1/urgent', 'PUT'],
    ['issue inventory', () => issuesApi.linkInventoryItem('t', 2, 1, 4, 0), issue, '/stores/2/issues/1/inventory-item', 'PUT'],
    ['issue comment', () => issuesApi.addIssueComment('t', 2, 1, 'Done'), {commentId: 1, actorId: 3, actorName: 'Kim', content: 'Done', createdAt: localTime}, '/stores/2/issues/1/comments', 'POST'],
    ['issue timeline', () => issuesApi.getIssueTimeline('t', 2, 1), [], '/stores/2/issues/1/timeline', 'GET'],
    ['preset list', () => issuesApi.getIssuePresets('t', 2), [], '/stores/2/issues/presets', 'GET'],
    ['preset create', () => issuesApi.createIssuePreset('t', 2, {name: 'Leak', title: 'Leak', content: 'Check', issueType: 'FAILURE', location: null}), {presetId: 1, name: 'Leak', title: 'Leak', content: 'Check', issueType: 'FAILURE', location: null}, '/stores/2/issues/presets', 'POST'],
    ['notice list', () => noticesApi.getNoticeRecords('t', 2), [notice], '/stores/2/notices', 'GET'],
    ['notice detail', () => noticesApi.getNotice('t', 2, 1), notice, '/stores/2/notices/1', 'GET'],
    ['notice read', () => noticesApi.markNoticeRead('t', 2, 1), {noticeId: 1, readAt: localTime}, '/stores/2/notices/1/read', 'POST'],
    ['notice receipts', () => noticesApi.getNoticeReceipts('t', 2, 1), [], '/stores/2/notices/1/receipts', 'GET'],
    ['attendance list', () => attendancesApi.getAttendanceRecords('t', 2), [attendance], '/stores/2/attendances', 'GET'],
    ['attendance detail', () => attendancesApi.getAttendanceRecord('t', 2, 1), attendance, '/stores/2/attendances/1', 'GET'],
    ['attendance create', () => attendancesApi.createAttendanceRecord('t', 2, {type: 'CLOCK_IN'}), attendance, '/stores/2/attendances', 'POST'],
    ['wage', () => workforceApi.setHourlyWage('t', 2, 3, 12000), {storeId: 2, memberId: 3, hourlyWage: 12000}, '/stores/2/workforce/members/3/wage', 'PUT'],
    ['request create', () => workforceApi.createWorkforceRequest('t', 2, {type: 'TIME_OFF', requestedDate: '2026-08-04', details: 'Appointment'}), workforceRequest, '/stores/2/workforce/requests', 'POST'],
    ['request list', () => workforceApi.getWorkforceRequests('t', 2), [workforceRequest], '/stores/2/workforce/requests', 'GET'],
    ['request decision', () => workforceApi.decideWorkforceRequest('t', 2, 1, 'APPROVED'), {...workforceRequest, status: 'APPROVED'}, '/stores/2/workforce/requests/1/decision', 'PUT'],
    ['approval', () => workforceApi.approveWorkday('t', 2, 3, '2026-08-03'), {approvalId: 1, memberId: 3, workDate: '2026-08-03', approvedMinutes: 480, wageSnapshot: 12000}, '/stores/2/workforce/approvals/3/2026-08-03', 'POST'],
    ['payroll', () => workforceApi.getMonthlyPayroll('t', 2, '2026-08'), {month: '2026-08', approvedMinutes: 480, estimatedPreTaxKrw: 96000, approvals: []}, '/stores/2/workforce/payroll?month=2026-08', 'GET'],
    ['inventory list', () => inventoryApi.getInventoryItems('t', 2), [inventory], '/stores/2/inventory', 'GET'],
    ['inventory detail', () => inventoryApi.getInventoryItem('t', 2, 1), inventory, '/stores/2/inventory/1', 'GET'],
    ['inventory history', () => inventoryApi.getInventoryHistory('t', 2, 1), [], '/stores/2/inventory/1/history', 'GET'],
    ['notification list', () => notificationsApi.getNotifications('t'), [], '/notifications', 'GET'],
    ['notification unread', () => notificationsApi.getUnreadNotificationCount('t'), {unreadCount: 0}, '/notifications/unread-count', 'GET'],
    ['notification read', () => notificationsApi.markNotificationRead('t', 1), {notificationId: 1, type: 'NOTICE_CREATED', title: 'New', body: 'Read', read: true, createdAt: instant, readAt: instant}, '/notifications/1/read', 'PATCH'],
    ['notifications read all', () => notificationsApi.markAllNotificationsRead('t'), null, '/notifications/read-all', 'PATCH'],
    ['analytics', () => insightsApi.getIssueAnalytics('t', 2, {from: '2026-08-01', to: '2026-08-03'}), analytics, '/stores/2/analytics/issues?from=2026-08-01&to=2026-08-03', 'GET'],
    ['recommendations', () => insightsApi.getImprovementRecommendations('t', 2, {from: '2026-08-01', to: '2026-08-03'}), improvement, '/stores/2/improvements/recommendations?from=2026-08-01&to=2026-08-03', 'GET'],
    ['checklist list', () => insightsApi.getChecklistAssignments('t', 2), [assignment], '/stores/2/improvements/checklists/assignments', 'GET'],
    ['checklist assign', () => insightsApi.assignChecklist('t', 2, 1, 3), assignment, '/stores/2/improvements/checklists/templates/1/assignments', 'POST'],
    ['checklist complete', () => insightsApi.completeChecklistTask('t', 2, 1, 1), assignment, '/stores/2/improvements/checklists/assignments/1/tasks/1/complete', 'PATCH'],
    ['dashboard', () => dashboardApi.getDashboard('t', '2026-08'), {month: '2026-08', overall: {unresolvedIssues: 0, staleIssues: 0, lowStockItems: 0, recommendedOrderQuantity: 0, pendingRequests: 0, approvedMinutes: 0, estimatedPreTaxKrw: 0}, stores: []}, '/dashboard?month=2026-08', 'GET'],
  ];

  it.each(cases)('validates %s endpoint fixture', async (_name, invoke, data, path, method) => {
    let sent: Request | undefined;
    vi.stubGlobal('fetch', vi.fn((request: Request) => {
      sent = request;
      return Promise.resolve(envelope(data));
    }));
    await expect(invoke()).resolves.toBeDefined();
    expect(sent?.url).toBe(`http://localhost:8080${path}`);
    expect(sent?.method).toBe(method);
  });
});

describe('boundary failures and pure mappings', () => {
  beforeEach(() => vi.restoreAllMocks());

  it.each([409, 413])('preserves HTTP %s failure envelopes', async status => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(envelope(null, status)));
    await expect(request('conflict', z.null())).rejects.toMatchObject({
      name: ApiEnvelopeError.name, status,
    });
  });

  it('rejects a malformed backend enum', () => {
    expect(() => issueResponseSchema.parse({...issue, status: 'UNKNOWN'})).toThrow();
  });

  it('rejects a malformed success envelope', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({success: true}))));
    await expect(request('bad', z.null())).rejects.toBeInstanceOf(MalformedApiResponseError);
  });

  it('classifies offline transport failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(request('offline', z.null())).rejects.toBeInstanceOf(NetworkUnavailableError);
  });

  it('selects env, Android emulator, and web hosts', () => {
    expect(resolveApiBaseUrl('android')).toBe('http://10.0.2.2:8080');
    expect(resolveApiBaseUrl('web')).toBe('http://localhost:8080');
    expect(resolveApiBaseUrl('android', 'https://api.test/')).toBe('https://api.test');
  });

  it('formats exhaustive enums, dates, currency, analytics, payroll, and reorder values', () => {
    const parsedInventory = inventoryItemSchema.parse(inventory);
    expect([formatIssueStatus('OPEN'), formatAttendanceType('CLOCK_IN')]).toEqual(['접수', '출근']);
    expect(formatDate('2026-08-03')).toBe('2026.08.03');
    expect(formatKrw(12000)).toContain('12,000');
    expect(formatAnalyticsChange(3)).toBe('+3');
    expect(formatPayroll({month: '2026-08', approvedMinutes: 60, estimatedPreTaxKrw: 12000, approvals: []})).toContain('12,000');
    expect(formatReorder(parsedInventory)).toBe('8개 발주 권장');
  });
});
