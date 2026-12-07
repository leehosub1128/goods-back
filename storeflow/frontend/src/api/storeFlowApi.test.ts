import {beforeEach, describe, expect, it, vi} from 'vitest';

const {fetchMock} = vi.hoisted(() => ({
  fetchMock: vi.fn(),
}));

vi.mock('react-native', () => ({
  Platform: {OS: 'web'},
}));

import {api, API_BASE_URL} from './storeFlowApi';

describe('StoreFlow API', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('로그인 응답을 앱 회원 모델로 변환한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
        success: true,
        message: '로그인되었습니다.',
        data: {
          memberId: 42,
          loginId: 'storeflow',
          email: 'user@example.com',
          name: '사용자',
          role: 'OWNER',
          accessToken: 'access-token',
        },
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      ),
    );

    await expect(api.login('storeflow', 'password123')).resolves.toEqual({
      member: {
        memberId: 42,
        loginId: 'storeflow',
        email: 'user@example.com',
        name: '사용자',
        role: 'OWNER',
      },
      accessToken: 'access-token',
    });
  });

  it('합류 코드를 정규화하고 인증 토큰을 전달한다', async () => {
    let sentBody: unknown;
    fetchMock.mockImplementation(async request => {
      if (request instanceof Request) {
        sentBody = await request.clone().json();
      }
      return new Response(
        JSON.stringify({
        success: true,
        message: '매장 합류 요청을 보냈습니다.',
        data: {
          requestId: 3,
          storeId: 7,
          storeName: '테스트 매장',
          memberName: '테스트 직원',
          status: 'PENDING',
          requestedAt: '2026-10-29T10:00:00',
          reviewedAt: null,
        },
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      );
    });

    await expect(api.joinStore('token-value', ' ab12cd ')).resolves.toMatchObject({requestId: 3, status: 'PENDING'});

    const request = fetchMock.mock.calls[0]?.[0];
    expect(request).toBeInstanceOf(Request);
    if (!(request instanceof Request)) {
      throw new Error('Request가 전달되지 않았습니다.');
    }
    expect(request.url).toBe('http://localhost:8080/stores/join');
    expect(request.method).toBe('POST');
    expect(request.headers.get('Authorization')).toBe('Bearer token-value');
    expect(sentBody).toEqual({joinCode: 'AB12CD'});
  });

  it('서버 오류 메시지를 호출자에게 전달한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: '로그인 정보가 올바르지 않습니다.',
          data: null,
        }),
        {status: 400, headers: {'Content-Type': 'application/json'}},
      ),
    );

    await expect(api.login('storeflow', 'wrong-password')).rejects.toThrow(
      '로그인 정보가 올바르지 않습니다.',
    );
  });

  it('잘못된 서버 응답은 경계에서 거부한다', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({success: true, message: '로그인되었습니다.', data: {memberId: '42'}}),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      ),
    );

    await expect(api.login('storeflow', 'password123')).rejects.toThrow(
      '서버 응답 형식이 올바르지 않습니다.',
    );
  });

  it('웹에서는 로컬 백엔드 주소를 사용한다', () => {
    expect(API_BASE_URL).toBe('http://localhost:8080');
  });
});
