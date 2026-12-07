import React from 'react';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {memberApi} from '../api/memberApi';
import type {EmailVerification} from '../types/models';
import {useSignupEmailVerification} from './useSignupEmailVerification';

vi.mock('../api/memberApi', () => ({memberApi: {sendSignupEmailCode: vi.fn(), confirmSignupEmail: vi.fn()}}));
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});
let state: ReturnType<typeof useSignupEmailVerification> | undefined;
let screen: ReactTestRenderer;
const challenge: EmailVerification = {verificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f', expiresInSeconds: 600};
function Harness({email}: {email: string}) { state = useSignupEmailVerification(email); return null; }
function current() { if (!state) throw new Error('Verification hook was not rendered.'); return state; }
async function render(email = ' user@example.com ') { await act(async () => { screen = create(<Harness email={email} />); }); }
async function send() { await act(async () => { await current().send(); }); }
async function code(value = '123456') { await act(async () => current().setCode(value)); }
async function confirm() { await act(async () => { await current().confirm(); }); }
beforeEach(() => {
  vi.resetAllMocks(); state = undefined;
  vi.mocked(memberApi.sendSignupEmailCode).mockResolvedValue(challenge);
  vi.mocked(memberApi.confirmSignupEmail).mockResolvedValue();
});
afterEach(async () => { if (screen) await act(async () => screen.unmount()); vi.useRealTimers(); });

describe('signup email verification', () => {
  it('never accepts the email address alone as verified', async () => {
    await render();
    expect(current().isVerified).toBe(false); expect(current().verificationId).toBeUndefined();
    await send();
    expect(memberApi.sendSignupEmailCode).toHaveBeenCalledWith('user@example.com');
    expect(current().hasCode).toBe(true); expect(current().isVerified).toBe(false);
    await code(); await confirm();
    expect(memberApi.confirmSignupEmail).toHaveBeenCalledWith({email: 'user@example.com', verificationId: challenge.verificationId, code: '123456'});
    expect(current().isVerified).toBe(true); expect(current().verificationId).toBe(challenge.verificationId);
    expect(current().code).toBe('');
  });
  it('validates email format and the six digit code before a request', async () => {
    await render('invalid'); await send();
    expect(memberApi.sendSignupEmailCode).not.toHaveBeenCalled(); expect(current().error).toContain('이메일 주소');
    await act(async () => screen.update(<Harness email="user@example.com" />));
    await send(); await code('abc12'); await confirm();
    expect(memberApi.confirmSignupEmail).not.toHaveBeenCalled(); expect(current().error).toContain('6자리');
  });
  it('keeps failed or rejected verification from enabling signup', async () => {
    vi.mocked(memberApi.confirmSignupEmail).mockRejectedValue(new Error('인증번호가 일치하지 않습니다.'));
    await render(); await send(); await code(); await confirm();
    expect(current().isVerified).toBe(false); expect(current().verificationId).toBeUndefined();
    expect(current().error).toBe('인증번호가 일치하지 않습니다.');
  });
  it('invalidates successful verification when email changes', async () => {
    await render(); await send(); await code(); await confirm();
    await act(async () => { current().invalidate(); screen.update(<Harness email="other@example.com" />); });
    expect(current().isVerified).toBe(false); expect(current().verificationId).toBeUndefined(); expect(current().hasCode).toBe(false);
  });
  it('ignores an old email request after the input changes', async () => {
    let resolve: ((value: EmailVerification) => void) | undefined;
    vi.mocked(memberApi.sendSignupEmailCode).mockImplementation(() => new Promise(done => { resolve = done; }));
    await render();
    await act(async () => { void current().send(); });
    await act(async () => { current().invalidate(); screen.update(<Harness email="other@example.com" />); });
    await act(async () => { if (!resolve) throw new Error('Missing pending request.'); resolve(challenge); });
    expect(current().hasCode).toBe(false); expect(current().isVerified).toBe(false);
  });
  it('expires verified signup proof and rate limits resending', async () => {
    vi.useFakeTimers();
    await render(); await send(); await send();
    expect(memberApi.sendSignupEmailCode).toHaveBeenCalledTimes(1);
    await code(); await confirm(); expect(current().isVerified).toBe(true);
    await act(async () => { vi.advanceTimersByTime(600_000); });
    expect(current().isVerified).toBe(false); expect(current().verificationId).toBeUndefined();
    await send(); expect(memberApi.sendSignupEmailCode).toHaveBeenCalledTimes(2);
    expect(current().isVerified).toBe(false);
  });
  it('surfaces send failures without pretending that a code was delivered', async () => {
    vi.mocked(memberApi.sendSignupEmailCode).mockRejectedValue(new Error('메일 전송 실패'));
    await render(); await send();
    expect(current().hasCode).toBe(false); expect(current().error).toBe('메일 전송 실패'); expect(current().busy).toBeNull();
  });
});
