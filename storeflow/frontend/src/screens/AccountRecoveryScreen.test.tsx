import React from 'react';
import {Pressable, Text, TextInput} from 'react-native';
import {act, create} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {memberApi} from '../api/memberApi';
import {ApiEnvelopeError} from '../api/core';
import {AccountRecoveryScreen} from './AccountRecoveryScreen';

vi.mock('react-native', () => ({
  KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: {OS: 'web'},
  Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', TextInput: 'TextInput', View: 'View',
  StyleSheet: {create: (styles: Readonly<Record<string, unknown>>) => styles},
}));
vi.mock('react-native-safe-area-context', () => ({SafeAreaView: 'SafeAreaView'}));
vi.mock('../api/memberApi', () => ({memberApi: {findLoginId: vi.fn(), sendPasswordResetCode: vi.fn(), resetPassword: vi.fn()}}));
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {configurable: true, value: true});

let screen: ReactTestRenderer;
const onBack = vi.fn();
const onUseLoginId = vi.fn();
const verification = {verificationId: 'c10cc253-cf9d-44c5-a44b-89aac393d64f', expiresInSeconds: 600};

async function render(mode: 'findId' | 'resetPassword' = 'findId') {
  await act(async () => { screen = create(<AccountRecoveryScreen mode={mode} initialLoginId="known-id" onBack={onBack} onUseLoginId={onUseLoginId} />); });
}
async function fill(placeholder: string, value: string) {
  await act(async () => { screen.root.findAllByType(TextInput).find(node => node.props.placeholder === placeholder)?.props.onChangeText(value); });
}
function button(label: string) {
  const result = screen.root.findAllByType(Pressable).find(node => node.findAllByType(Text).some(text => text.children.join('') === label));
  if (!result) throw new Error(`Missing button: ${label}`);
  return result;
}
async function press(label: string) { await act(async () => { await button(label).props.onPress(); }); }
function visible(text: string) { return screen.root.findAllByType(Text).some(node => node.children.join('') === text); }
async function details() { await fill('가입한 이름', ' 사용자 '); await fill('가입한 이메일', ' user@example.com '); }

beforeEach(() => { vi.resetAllMocks(); });
afterEach(async () => { if (screen) await act(async () => screen.unmount()); vi.useRealTimers(); });

describe('account recovery screens', () => {
  it('renders the empty ID form and validates before calling the API', async () => {
    await render();
    await press('아이디 확인');
    expect(visible('이름과 이메일을 모두 입력해 주세요.')).toBe(true);
    expect(memberApi.findLoginId).not.toHaveBeenCalled();
    await fill('가입한 이름', '사용자'); await fill('가입한 이메일', 'invalid');
    await press('아이디 확인');
    expect(visible('올바른 이메일 주소를 입력해 주세요.')).toBe(true);
  });
  it('shows the recovered ID and prefills it on return to login', async () => {
    vi.mocked(memberApi.findLoginId).mockResolvedValue({loginId: 'owner-id'});
    await render(); await details(); await press('아이디 확인');
    expect(memberApi.findLoginId).toHaveBeenCalledWith({name: '사용자', email: 'user@example.com'});
    expect(visible('owner-id')).toBe(true);
    await press('로그인하기');
    expect(onUseLoginId).toHaveBeenCalledWith('owner-id');
  });
  it('keeps the form available after a server error', async () => {
    vi.mocked(memberApi.findLoginId).mockRejectedValue(new Error('일치하는 계정이 없습니다.'));
    await render(); await details(); await press('아이디 확인');
    expect(visible('일치하는 계정이 없습니다.')).toBe(true);
    expect(button('아이디 확인').props.disabled).toBe(false);
  });
  it('explains when the recovery backend is not deployed yet', async () => {
    vi.mocked(memberApi.findLoginId).mockRejectedValue(new ApiEnvelopeError(404, 'Not found'));
    await render(); await details(); await press('아이디 확인');
    expect(visible('계정 찾기 서비스를 아직 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.')).toBe(true);
  });
  it('requires a six digit code and matching new passwords before reset', async () => {
    vi.mocked(memberApi.sendPasswordResetCode).mockResolvedValue(verification);
    vi.mocked(memberApi.resetPassword).mockResolvedValue();
    await render('resetPassword'); await details(); await press('인증번호 받기');
    expect(memberApi.sendPasswordResetCode).toHaveBeenCalledWith({loginId: 'known-id', name: '사용자', email: 'user@example.com'});
    await press('비밀번호 변경');
    expect(memberApi.resetPassword).not.toHaveBeenCalled();
    await fill('숫자 6자리', '123456'); await fill('8자 이상', 'new-password'); await fill('새 비밀번호 다시 입력', 'different');
    await press('비밀번호 변경');
    expect(visible('새 비밀번호가 서로 일치하지 않습니다.')).toBe(true);
    await fill('새 비밀번호 다시 입력', 'new-password'); await press('비밀번호 변경');
    expect(memberApi.resetPassword).toHaveBeenCalledWith({verificationId: verification.verificationId, code: '123456', newPassword: 'new-password'});
    expect(screen.root.findAllByType(TextInput)).toHaveLength(0);
    await press('로그인하기'); expect(onUseLoginId).toHaveBeenCalledWith('known-id');
  });
  it('enforces resend delay and expiry and accepts a new verification ID', async () => {
    vi.useFakeTimers();
    vi.mocked(memberApi.sendPasswordResetCode).mockResolvedValueOnce(verification).mockResolvedValueOnce({...verification, verificationId: 'a10cc253-cf9d-44c5-a44b-89aac393d64f'});
    await render('resetPassword'); await details(); await press('인증번호 받기');
    expect(button('인증번호 재전송 (60초 후)').props.disabled).toBe(true);
    await act(async () => { vi.advanceTimersByTime(600_000); });
    await fill('숫자 6자리', '123456'); await fill('8자 이상', 'new-password'); await fill('새 비밀번호 다시 입력', 'new-password');
    await press('비밀번호 변경'); expect(memberApi.resetPassword).not.toHaveBeenCalled();
    expect(visible('인증번호가 만료되었습니다. 다시 요청해 주세요.')).toBe(true);
    await press('인증번호 재전송');
    expect(memberApi.sendPasswordResetCode).toHaveBeenCalledTimes(2);
    expect(screen.root.findAllByType(TextInput).find(node => node.props.placeholder === '숫자 6자리')?.props.value).toBe('');
  });
  it('prevents duplicate requests while waiting', async () => {
    vi.mocked(memberApi.findLoginId).mockImplementation(() => new Promise(() => {}));
    await render(); await details();
    await act(async () => { button('아이디 확인').props.onPress(); button('아이디 확인').props.onPress(); });
    expect(memberApi.findLoginId).toHaveBeenCalledTimes(1);
    expect(button('처리 중...').props.disabled).toBe(true);
  });
  it('returns to login without making a recovery request', async () => {
    await render(); await press('← 로그인으로 돌아가기');
    expect(onBack).toHaveBeenCalledOnce(); expect(memberApi.findLoginId).not.toHaveBeenCalled();
  });
});
