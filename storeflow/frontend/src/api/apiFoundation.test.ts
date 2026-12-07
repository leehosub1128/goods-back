import {z} from 'zod';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {attendancesApi} from './attendancesApi';
import {
  ApiEnvelopeError,
  authenticatedRequest,
  MalformedApiResponseError,
  MissingAuthTokenError,
  request,
} from './core';
import {issuesApi} from './issuesApi';
import {memberApi} from './memberApi';
import {
  createNotificationClient,
  NotificationConnectionError,
  NOTIFICATION_RECONNECT_DELAY_MS,
} from './notificationsApi';
import {noticesApi} from './noticesApi';
import {api} from './storeFlowApi';
import {storesApi} from './storesApi';

describe('API module foundation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('reports a malformed response through the independently importable request core', async () => {
    // Given: a success envelope whose data violates the feature schema
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({success: true, message: 'ok', data: {id: 'invalid'}})),
      ),
    );

    // When: the independently imported request core parses the envelope
    const result = request('test', z.object({id: z.number()}));

    // Then: callers receive the typed boundary error
    await expect(result).rejects.toBeInstanceOf(MalformedApiResponseError);
  });

  it('rejects a missing authentication token before transport', async () => {
    // Given: an authenticated feature request with an empty token
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    // When: the authenticated core receives the request
    const result = authenticatedRequest('secure', z.null(), {token: ''});

    // Then: the trust boundary rejects it without network access
    await expect(result).rejects.toBeInstanceOf(MissingAuthTokenError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('preserves a 401 failure envelope as a typed API error', async () => {
    // Given: an authenticated endpoint returns the standard failure envelope
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({success: false, message: '로그인이 필요합니다.', data: null}),
          {status: 401},
        ),
      ),
    );

    // When: the authenticated core parses the response
    const result = authenticatedRequest('secure', z.null(), {token: 'token'});

    // Then: status and server message remain observable
    await expect(result).rejects.toMatchObject({
      name: ApiEnvelopeError.name,
      status: 401,
      message: '로그인이 필요합니다.',
    });
  });

  it('lets the runtime set a multipart boundary for uploads', async () => {
    // Given: a feature module sends FormData through the authenticated core
    let sentRequest: Request | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((request: Request) => {
        sentRequest = request.clone();
        return Promise.resolve(
          new Response(JSON.stringify({success: true, message: 'ok', data: null})),
        );
      }),
    );
    const body = new FormData();
    body.append('file', 'photo');

    // When: the multipart request is sent
    await authenticatedRequest('upload', z.null(), {
      token: 'token',
      options: {method: 'post', body},
    });

    // Then: the request carries FormData without a hand-written content type
    expect(sentRequest).toBeInstanceOf(Request);
    if (!sentRequest) {
      throw new Error('Multipart request was not captured.');
    }
    expect(sentRequest.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/);
  });

  it('propagates a simulated multipart transport failure', async () => {
    // Given: an upload transport rejects while sending FormData
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('upload failed')));
    const body = new FormData();
    body.append('file', 'photo');

    // When: the upload crosses the authenticated request seam
    const result = authenticatedRequest('upload', z.null(), {
      token: 'token',
      options: {method: 'post', body},
    });

    // Then: callers receive the original network failure
    await expect(result).rejects.toThrow('upload failed');
  });

  it('exposes only current issue calls while feature modules import independently', () => {
    // Given: independently importable feature modules and the app facade
    const exportsByModule = {
      member: Object.keys(memberApi),
      stores: Object.keys(storesApi),
      issues: Object.keys(issuesApi),
      notices: Object.keys(noticesApi),
      attendances: Object.keys(attendancesApi),
      compatibility: Object.keys(api),
    };

    // When: callers inspect the app's supported methods
    // Then: current calls remain present and removed legacy calls are absent
    const currentCalls = [
      'signup', 'login', 'getMe', 'updateMe', 'deleteMe',
      'getStores', 'saveStore', 'joinStore', 'deleteStore',
      'deleteIssue',
      'getNotices', 'saveNotice', 'deleteNotice',
      'getAttendances', 'saveAttendance', 'deleteAttendance',
    ];
    const legacyIssueCalls = ['getIssues', 'saveIssue'];
    expect(exportsByModule.compatibility).toEqual(expect.arrayContaining(currentCalls));
    expect(exportsByModule.member).toEqual(expect.arrayContaining(currentCalls.slice(0, 5)));
    expect(exportsByModule.stores).toEqual(expect.arrayContaining(currentCalls.slice(5, 9)));
    expect(exportsByModule.issues).toEqual(expect.arrayContaining(currentCalls.slice(9, 10)));
    expect(exportsByModule.notices).toEqual(expect.arrayContaining(currentCalls.slice(10, 13)));
    expect(exportsByModule.attendances).toEqual(expect.arrayContaining(currentCalls.slice(13)));
    expect(exportsByModule.compatibility).not.toEqual(expect.arrayContaining(legacyIssueCalls));
    expect(exportsByModule.issues).not.toEqual(expect.arrayContaining(legacyIssueCalls));
  });

  it('surfaces WebSocket failures and retains a reconnect delay', () => {
    // Given: an authenticated STOMP client with an observable error seam
    const onError = vi.fn();
    const client = createNotificationClient({token: 'token', onError});

    // When: the WebSocket reports a connection error
    client.onWebSocketError(new Event('error'));

    // Then: the caller receives a typed failure and reconnect stays enabled
    expect(onError).toHaveBeenCalledWith(expect.any(NotificationConnectionError));
    expect(client.reconnectDelay).toBe(NOTIFICATION_RECONNECT_DELAY_MS);
  });
});
