import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { login } from '../api/authApi';
import { checkSession } from '../api/sessionInfo';
import './LoginPage.css';
import KakaoLoginButton from '../components/SocialLogin/KakaoLoginButton.jsx';
import GoogleLoginButton from '../components/SocialLogin/GoogleLoginButton.jsx';
import { consumeLoginRedirect, saveAuthSession } from '../utils/auth';
import { useModal } from '../hooks/useModal.jsx';
import { sanitizePassword, sanitizeProviderId } from '../utils/inputFilters';

const LoginPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { alert } = useModal();

    const [form, setForm] = useState({
        providerId: '',
        password: '',
        rememberMe: false,
    });

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const error = params.get('error');

        if (error) {
            void alert(decodeURIComponent(error));
        }
    }, [alert, location.search]);

    useEffect(() => {
        let mounted = true;

        const restoreIfLoggedIn = async () => {
            try {
                const result = await checkSession();
                const member = result?.data;

                if (!member?.memberId) {
                    return;
                }

                if (mounted) {
                    saveAuthSession({ member, restoring: true });
                    navigate('/', { replace: true, viewTransition: true });
                }
            } catch {
                // not logged in
            }
        };

        void restoreIfLoggedIn();
        return () => {
            mounted = false;
        };
    }, [navigate]);

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;
        let nextValue = value;

        if (type !== 'checkbox') {
            nextValue = name === 'password' ? sanitizePassword(value) : sanitizeProviderId(value);
        }

        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : nextValue,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!form.providerId.trim()) {
            await alert('아이디를 입력해주세요.');
            return;
        }

        if (!form.password.trim()) {
            await alert('비밀번호를 입력해주세요.');
            return;
        }

        try {
            const result = await login({
                providerId: form.providerId.trim(),
                password: form.password,
            });

            saveAuthSession({ member: result.data });

            const redirectPath = consumeLoginRedirect();
            const nextPath = !redirectPath || redirectPath === '/login' ? '/' : redirectPath;

            navigate(nextPath, { replace: true, viewTransition: true });
        } catch (error) {
            console.error('로그인 실패:', error);
            await alert(error.customMessage || '로그인에 실패했습니다.');
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card auth-card-wide">
                <div className="auth-header">
                    <span className="auth-label">WELCOME BACK</span>
                    <h1>로그인</h1>
                    <p>GoodsPang에 로그인하고 주문 내역, 커스텀 진행 상황, 디자인 요청을 한 번에 관리해보세요.</p>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                    <input
                        type="text"
                        name="providerId"
                        value={form.providerId}
                        onChange={handleChange}
                        placeholder="아이디를 입력하세요"
                        className="auth-input"
                    />

                    <input
                        type="password"
                        name="password"
                        value={form.password}
                        onChange={handleChange}
                        placeholder="비밀번호를 입력하세요"
                        className="auth-input"
                    />

                    <div className="auth-options">
                        <label className="auth-check">
                            <input
                                type="checkbox"
                                name="rememberMe"
                                checked={form.rememberMe}
                                onChange={handleChange}
                            />
                            <span>로그인 상태 유지</span>
                        </label>

                        <div className="auth-links-inline">
                            <button type="button" onClick={() => navigate('/find-id')}>
                                아이디 찾기
                            </button>
                            <button type="button" onClick={() => navigate('/find-password')}>
                                비밀번호 찾기
                            </button>
                        </div>
                    </div>

                    <button type="submit" className="primary auth-button">
                        로그인
                    </button>
                </form>

                <div className="social-login-section">
                    <p className="social-login-title">소셜 계정으로 빠르게 시작하기</p>
                    <div className="social-login-buttons">
                        <GoogleLoginButton />
                        <KakaoLoginButton />
                    </div>
                </div>

                <div className="auth-bottom-text">
                    <span>아직 회원이 아니신가요?</span>
                    <button type="button" onClick={() => navigate('/signup')}>
                        회원가입
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;
