import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    findPassword,
    sendPasswordResetCode,
    verifyPasswordResetCode,
} from '../api/memberApi';
import './FindPasswordPage.css';

const initialForm = {
    providerId: '',
    email: '',
    code: '',
    newPassword: '',
    confirmPassword: '',
};

const FindPasswordPage = () => {
    const navigate = useNavigate();

    const [form, setForm] = useState(initialForm);
    const [resetToken, setResetToken] = useState('');
    const [codeSent, setCodeSent] = useState(false);
    const [codeVerified, setCodeVerified] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loadingType, setLoadingType] = useState('');

    const handleChange = (e) => {
        const { name, value } = e.target;

        setForm((prev) => ({
            ...prev,
            [name]: name === 'code' ? value.replace(/\D/g, '').slice(0, 6) : value,
        }));

        if (name === 'providerId' || name === 'email') {
            setCodeSent(false);
            setCodeVerified(false);
            setResetToken('');
        }

        if (name === 'code') {
            setCodeVerified(false);
            setResetToken('');
        }
    };

    const getApiErrorMessage = (err, fallback) =>
        err?.response?.data?.data?.join?.(', ') ||
        err?.response?.data?.message ||
        fallback;

    const validateAccountInfo = () => {
        if (!form.providerId.trim()) {
            setError('아이디를 입력해주세요.');
            return false;
        }

        if (!form.email.trim()) {
            setError('이메일을 입력해주세요.');
            return false;
        }

        return true;
    };

    const handleSendCode = async () => {
        setError('');
        setMessage('');

        if (!validateAccountInfo()) return;

        try {
            setLoadingType('send');
            await sendPasswordResetCode({
                providerId: form.providerId.trim(),
                email: form.email.trim(),
            });
            setCodeSent(true);
            setCodeVerified(false);
            setResetToken('');
            setMessage('인증번호를 이메일로 발송했습니다. 메일함을 확인해주세요.');
        } catch (err) {
            setError(getApiErrorMessage(err, '인증번호 발송에 실패했습니다.'));
        } finally {
            setLoadingType('');
        }
    };

    const handleVerifyCode = async () => {
        setError('');
        setMessage('');

        if (!validateAccountInfo()) return;

        if (form.code.length !== 6) {
            setError('6자리 인증번호를 입력해주세요.');
            return;
        }

        try {
            setLoadingType('verify');
            const response = await verifyPasswordResetCode({
                providerId: form.providerId.trim(),
                email: form.email.trim(),
                code: form.code,
            });
            setResetToken(response.data.resetToken);
            setCodeVerified(true);
            setMessage('이메일 인증이 완료되었습니다. 새 비밀번호를 입력해주세요.');
        } catch (err) {
            setCodeVerified(false);
            setResetToken('');
            setError(getApiErrorMessage(err, '인증번호 확인에 실패했습니다.'));
        } finally {
            setLoadingType('');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setMessage('');

        if (!validateAccountInfo()) return;

        if (!codeVerified || !resetToken) {
            setError('이메일 인증을 먼저 완료해주세요.');
            return;
        }

        if (!form.newPassword.trim()) {
            setError('새 비밀번호를 입력해주세요.');
            return;
        }

        if (form.newPassword.length < 8) {
            setError('비밀번호는 8자 이상이어야 합니다.');
            return;
        }

        if (!form.confirmPassword.trim()) {
            setError('비밀번호 확인을 입력해주세요.');
            return;
        }

        if (form.newPassword !== form.confirmPassword) {
            setError('비밀번호와 비밀번호 확인이 일치하지 않습니다.');
            return;
        }

        try {
            setLoadingType('reset');
            await findPassword({
                providerId: form.providerId.trim(),
                email: form.email.trim(),
                newPassword: form.newPassword,
                resetToken,
            });
            setMessage('비밀번호가 변경되었습니다. 새 비밀번호로 로그인해주세요.');
            setForm(initialForm);
            setResetToken('');
            setCodeSent(false);
            setCodeVerified(false);
        } catch (err) {
            setError(getApiErrorMessage(err, '비밀번호 변경에 실패했습니다.'));
        } finally {
            setLoadingType('');
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card auth-card-wide">
                <div className="auth-header">
                    <span className="auth-label">RESET PASSWORD</span>
                    <h1>비밀번호 찾기</h1>
                    <p>아이디와 이메일을 확인한 뒤, 이메일 인증번호로 본인 확인을 진행해주세요.</p>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                    <input
                        type="text"
                        name="providerId"
                        placeholder="아이디"
                        value={form.providerId}
                        onChange={handleChange}
                        className="auth-input"
                    />

                    <div className="auth-inline-field">
                        <input
                            type="email"
                            name="email"
                            placeholder="이메일"
                            value={form.email}
                            onChange={handleChange}
                            className="auth-input"
                        />
                        <button
                            type="button"
                            className="secondary auth-inline-button"
                            onClick={handleSendCode}
                            disabled={loadingType === 'send'}
                        >
                            {loadingType === 'send' ? '발송 중' : '인증번호 발송'}
                        </button>
                    </div>

                    {codeSent && (
                        <div className="auth-inline-field">
                            <input
                                type="text"
                                name="code"
                                placeholder="6자리 인증번호"
                                value={form.code}
                                onChange={handleChange}
                                className="auth-input"
                                inputMode="numeric"
                            />
                            <button
                                type="button"
                                className="secondary auth-inline-button"
                                onClick={handleVerifyCode}
                                disabled={loadingType === 'verify' || codeVerified}
                            >
                                {codeVerified ? '인증 완료' : loadingType === 'verify' ? '확인 중' : '인증 확인'}
                            </button>
                        </div>
                    )}

                    <input
                        type="password"
                        name="newPassword"
                        placeholder="새 비밀번호"
                        value={form.newPassword}
                        onChange={handleChange}
                        className="auth-input"
                        disabled={!codeVerified}
                    />

                    <input
                        type="password"
                        name="confirmPassword"
                        placeholder="새 비밀번호 확인"
                        value={form.confirmPassword}
                        onChange={handleChange}
                        className="auth-input"
                        disabled={!codeVerified}
                    />

                    {error && <p className="auth-message error">{error}</p>}
                    {message && <p className="auth-message success">{message}</p>}

                    <button
                        type="submit"
                        className="primary auth-button"
                        disabled={!codeVerified || loadingType === 'reset'}
                    >
                        {loadingType === 'reset' ? '변경 중' : '비밀번호 변경'}
                    </button>

                    <button
                        type="button"
                        className="secondary auth-button"
                        onClick={() => navigate('/login')}
                    >
                        로그인으로 이동
                    </button>
                </form>
            </div>
        </div>
    );
};

export default FindPasswordPage;
