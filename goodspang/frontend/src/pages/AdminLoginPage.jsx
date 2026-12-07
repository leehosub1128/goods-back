import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, logout } from '../api/authApi';
import { getMyInfo } from '../api/memberApi';
import { clearAuthSession, saveAuthSession } from '../utils/auth';
import { useModal } from '../hooks/useModal.jsx';
import { sanitizePassword, sanitizeProviderId } from '../utils/inputFilters';
import './LoginPage.css';

const AdminLoginPage = () => {
    const navigate = useNavigate();
    const { alert } = useModal();
    const [form, setForm] = useState({
        providerId: '',
        password: '',
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;
        const nextValue = name === 'password' ? sanitizePassword(value) : sanitizeProviderId(value);
        setForm((prev) => ({
            ...prev,
            [name]: nextValue,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (isSubmitting) {
            return;
        }

        if (!form.providerId.trim()) {
            await alert('관리자 아이디를 입력해주세요.');
            return;
        }

        if (!form.password.trim()) {
            await alert('비밀번호를 입력해주세요.');
            return;
        }

        setIsSubmitting(true);
        try {
            await login({
                providerId: form.providerId.trim(),
                password: form.password,
            });

            const meResult = await getMyInfo();
            const member = meResult?.data;
            const isAdmin = Boolean(member?.admin) ||
                (Array.isArray(member?.roles) &&
                    member.roles.some((role) => String(role).toUpperCase() === 'ADMIN'));

            if (!member?.memberId || !isAdmin) {
                clearAuthSession();
                await logout();
                await alert('관리자 계정만 로그인할 수 있습니다.');
                return;
            }

            saveAuthSession({ member });
            navigate('/admin', { replace: true, viewTransition: true });
        } catch (error) {
            await alert(error?.customMessage || '관리자 로그인에 실패했습니다.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card auth-card-wide">
                <div className="auth-header">
                    <span className="auth-label">ADMIN ACCESS</span>
                    <h1>관리자 로그인</h1>
                    <p>관리자 페이지 접근을 위해 관리자 계정으로 로그인하세요.</p>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                    <input
                        type="text"
                        name="providerId"
                        value={form.providerId}
                        onChange={handleChange}
                        placeholder="관리자 아이디"
                        className="auth-input"
                    />

                    <input
                        type="password"
                        name="password"
                        value={form.password}
                        onChange={handleChange}
                        placeholder="비밀번호"
                        className="auth-input"
                    />

                    <button type="submit" className="primary auth-button" disabled={isSubmitting}>
                        {isSubmitting ? '확인 중...' : '관리자 로그인'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default AdminLoginPage;
