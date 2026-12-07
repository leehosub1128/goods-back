import {beforeEach, describe, expect, it, vi} from 'vitest';
import {memberApi} from './memberApi';

vi.mock('react-native', () => ({Platform: {OS: 'web'}}));
const fetchMock = vi.fn();
let sentRequest: Request | undefined;
beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); sentRequest = undefined; });

async function expectRequest(path: string, body: unknown) {
  const request = sentRequest;
  expect(request).toBeInstanceOf(Request);
  if (!(request instanceof Request)) throw new Error('Expected an HTTP request.');
  expect(new URL(request.url).pathname).toBe(path);
  expect(request.method).toBe('POST');
  expect(request.headers.get('Authorization')).toBeNull();
  expect(await request.json()).toEqual(body);
}
function respond(data: unknown) { fetchMock.mockImplementation((request: Request) => { sentRequest = request.clone(); return Promise.resolve(new Response(JSON.stringify({success: true, message: 'ok', data}))); }); }

describe('public recovery API contracts', () => {
  it('finds a login ID by name and email without an auth token', async () => {
    respond({loginId: 'owner'});
    const input = {name: '사용자', email: 'user@example.com'};
    await expect(memberApi.findLoginId(input)).resolves.toEqual({loginId: 'owner'});
    await expectRequest('/member/find-id', input);
  });
  it('parses the expiring verification challenge', async () => {
    const response = {verificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f', expiresInSeconds: 600};
    respond(response);
    const input = {loginId: 'owner', name: '사용자', email: 'user@example.com'};
    await expect(memberApi.sendPasswordResetCode(input)).resolves.toEqual(response);
    await expectRequest('/member/password-reset/code', input);
  });
  it('submits the verification code and new password without storing them', async () => {
    respond(null);
    const input = {verificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f', code: '123456', newPassword: 'new-password'};
    await expect(memberApi.resetPassword(input)).resolves.toBeUndefined();
    await expectRequest('/member/password-reset/confirm', input);
  });
  it('rejects malformed server verification data', async () => {
    respond({verificationId: 'invalid', expiresInSeconds: -1});
    await expect(memberApi.sendPasswordResetCode({loginId: 'owner', name: '사용자', email: 'user@example.com'})).rejects.toThrow('서버 응답 형식');
  });
});

it('sends signup email codes through the public registration endpoint', async () => {
  respond({verificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f', expiresInSeconds: 600});
  await memberApi.sendSignupEmailCode('user@example.com');
  await expectRequest('/member/signup/email/code', {email: 'user@example.com'});
});
it('verifies a signup code bound to the same email and challenge', async () => {
  respond(null);
  const input = {email: 'user@example.com', verificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f', code: '123456'};
  await expect(memberApi.confirmSignupEmail(input)).resolves.toBeUndefined();
  await expectRequest('/member/signup/email/confirm', input);
});
it('includes the verified email proof in the signup request', async () => {
  respond({memberId: 1, loginId: 'owner', name: '사용자', email: 'user@example.com', role: 'OWNER'});
  const input = {loginId: 'owner', password: 'new-password', name: '사용자', email: 'user@example.com', role: 'OWNER' as const, emailVerificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f'};
  await memberApi.signup(input);
  await expectRequest('/member/signup', input);
});
