import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import SignupEmailVerification from './SignupEmailVerification';
import { sendSignupEmailCode, verifySignupEmailCode } from '../../api/memberApi';
vi.mock('../../api/memberApi', () => ({ sendSignupEmailCode: vi.fn(), verifySignupEmailCode: vi.fn() }));
beforeEach(() => {
    vi.resetAllMocks();
    sendSignupEmailCode.mockResolvedValue({});
    verifySignupEmailCode.mockResolvedValue({ data: { signupToken: 'proof', expiresInSeconds: 600 } });
});
test('sends, verifies, prevents immediate resend and resets on email change', async () => {
    const user = userEvent.setup();
    const onVerified = vi.fn();
    const { rerender } = render(<SignupEmailVerification key="one" email="one@example.com" onVerified={onVerified} />);
    await user.click(screen.getByRole('button', { name: '인증번호 발송' }));
    expect(sendSignupEmailCode).toHaveBeenCalledWith('one@example.com');
    expect(screen.getByRole('button', { name: /초 후 재발송/ })).toBeDisabled();
    await user.type(screen.getByLabelText('이메일 인증번호'), 'abc123456');
    await user.click(screen.getByRole('button', { name: '인증번호 확인' }));
    await screen.findByText(/이메일 인증 완료/);
    expect(verifySignupEmailCode).toHaveBeenCalledWith('one@example.com', '123456');
    expect(onVerified).toHaveBeenLastCalledWith(expect.objectContaining({ token: 'proof' }));
    rerender(<SignupEmailVerification key="two" email="two@example.com" onVerified={onVerified} />);
    expect(screen.queryByText(/이메일 인증 완료/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '인증번호 발송' })).toBeEnabled();
});
test('failed delivery shows an error without a verification input', async () => {
    const user = userEvent.setup();
    sendSignupEmailCode.mockRejectedValue({ response: { data: { message: '메일 전송 실패' } } });
    render(<SignupEmailVerification email="one@example.com" onVerified={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: '인증번호 발송' }));
    expect(await screen.findByText('메일 전송 실패')).toBeVisible();
    expect(screen.queryByLabelText('이메일 인증번호')).not.toBeInTheDocument();
});
test('keeps the verified status when returning from the agreement step', () => {
    render(<SignupEmailVerification email="one@example.com" onVerified={vi.fn()}
        proof={{ token: 'proof', expiresAt: Date.now() + 600000 }} />);
    expect(screen.getByText(/이메일 인증 완료/)).toBeVisible();
    expect(screen.queryByLabelText('이메일 인증번호')).not.toBeInTheDocument();
});
