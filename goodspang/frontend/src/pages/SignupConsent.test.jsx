import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import SignupPage from './SignupPage';
import SocialSignupPage from './SocialSignupPage';
import { signUp, checkNicknameDuplicate, completeSocialSignup, getMyInfo, getSocialSignupPendingInfo, sendSignupEmailCode, verifySignupEmailCode } from '../api/memberApi';
vi.mock('../api/memberApi', () => ({ signUp: vi.fn(), checkNicknameDuplicate: vi.fn(), completeSocialSignup: vi.fn(), getMyInfo: vi.fn(), getSocialSignupPendingInfo: vi.fn(), sendSignupEmailCode: vi.fn(), verifySignupEmailCode: vi.fn() }));
beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    checkNicknameDuplicate.mockResolvedValue({ data: { duplicated: false } });
    sendSignupEmailCode.mockResolvedValue({});
    verifySignupEmailCode.mockResolvedValue({ data: { signupToken: 'verified-token', expiresInSeconds: 600 } });
    getSocialSignupPendingInfo.mockResolvedValue({ data: { email: 'guide@example.com', providerType: 'GOOGLE' } });
});
async function consent(user) {
    await user.click(screen.getByRole('checkbox', { name: /서비스 이용약관에 동의/ }));
    await user.click(screen.getByRole('checkbox', { name: /개인정보 수집 및 이용에 동의/ }));
    await user.click(screen.getByRole('button', { name: '동의하고 다음' }));
}
test('required consent gates the information tab and optional consent stays unchecked', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><SignupPage /></MemoryRouter>);
    expect(screen.getByRole('tab', { name: '2. 정보 입력' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '동의하고 다음' }));
    expect(screen.getByText('필수 약관에 동의해주세요.')).toBeVisible();
    await user.click(screen.getByText('서비스 이용약관 내용 보기'));
    expect(screen.getByRole('heading', { name: '디자인과 권리' })).toBeVisible();
    await user.click(screen.getByRole('checkbox', { name: '전체 동의 (선택 포함)' }));
    expect(screen.getByRole('checkbox', { name: /이벤트 및 혜택/ })).toBeChecked();
    await user.click(screen.getByRole('checkbox', { name: '전체 동의 (선택 포함)' }));
    expect(screen.getByRole('tab', { name: '2. 정보 입력' })).toBeDisabled();
    await consent(user);
    await user.type(screen.getByPlaceholderText('영문/숫자 아이디를 입력해주세요'), 'guideuser');
    await user.click(screen.getByRole('tab', { name: '1. 약관 동의' }));
    expect(screen.getByRole('checkbox', { name: /이벤트 및 혜택/ })).not.toBeChecked();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByPlaceholderText('영문/숫자 아이디를 입력해주세요')).toHaveValue('guideuser');
    expect(signUp).not.toHaveBeenCalled();
});
test('local signup sends version and required/optional consent choices', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><SignupPage /></MemoryRouter>);
    await consent(user);
    for (const [placeholder, value] of [ ['영문/숫자 아이디를 입력해주세요', 'guideuser'], ['example@email.com', 'guide@example.com'], ['비밀번호를 입력해주세요', 'Guide1234'], ['비밀번호를 다시 입력해주세요', 'Guide1234'], ['서비스에서 사용할 닉네임', '가이드'], ['실명을 입력해주세요', '홍길동'], ['010-1234-5678', '01012345678'], ['YYYY-MM-DD', '2000-01-01'] ]) {
        await user.type(screen.getByPlaceholderText(placeholder), value);
    }
    await user.click(screen.getByRole('button', { name: '중복확인' }));
    await screen.findByText('사용 가능한 닉네임입니다.');
    await user.click(screen.getByRole('button', { name: '회원가입' }));
    expect(signUp).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '인증번호 발송' }));
    await user.type(await screen.findByLabelText('이메일 인증번호'), '123456');
    await user.click(screen.getByRole('button', { name: '인증번호 확인' }));
    await screen.findByText(/이메일 인증 완료!/);
    await user.click(screen.getByRole('button', { name: '회원가입' }));
    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ signupToken: 'verified-token', agreeTerms: true, agreePrivacy: true, agreeMarketing: false, agreementVersion: '2026-10-28' }));
});
test('social signup uses the same consent step and payload', async () => {
    const user = userEvent.setup();
    getMyInfo.mockResolvedValue({ data: { memberId: 8 } });
    render(<MemoryRouter><SocialSignupPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('button', { name: '동의하고 다음' })).toBeEnabled());
    await consent(user);
    await user.type(screen.getByLabelText('닉네임'), '소셜가이드');
    await user.click(screen.getByRole('button', { name: '중복확인' }));
    await screen.findByText('사용 가능한 닉네임입니다.');
    await user.type(screen.getByLabelText('생년월일'), '2000-01-01');
    await user.click(screen.getByRole('button', { name: '가입 완료' }));
    expect(completeSocialSignup).toHaveBeenCalledWith(expect.objectContaining({ agreeTerms: true, agreePrivacy: true, agreeMarketing: false, agreementVersion: '2026-10-28' }));
});
