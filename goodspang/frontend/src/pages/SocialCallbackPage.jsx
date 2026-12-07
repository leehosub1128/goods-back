import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyInfo } from '../api/memberApi';
import './SocialCallbackPage.css';
import { clearAuthSession, consumeLoginRedirect, saveAuthSession } from '../utils/auth';

const SocialCallbackPage = () => {
    const navigate = useNavigate();
    const hasProcessedRef = useRef(false);

    useEffect(() => {
        if (hasProcessedRef.current) {
            return;
        }

        hasProcessedRef.current = true;

        const processSocialLogin = async () => {
            const params = new URLSearchParams(window.location.search);
            const errorMessage = params.get('error');

            if (errorMessage) {
                alert(decodeURIComponent(errorMessage));
                navigate('/login', { replace: true });
                return;
            }

            try {
                const result = await getMyInfo();
                const member = result?.data;

                if (!member?.memberId) {
                    throw new Error('회원 정보를 불러오지 못했습니다.');
                }

                saveAuthSession({ member });
                const redirectPath = consumeLoginRedirect() || '/';
                navigate(redirectPath, { replace: true });
            } catch (error) {
                clearAuthSession();
                alert(error?.customMessage || error?.response?.data?.message || error?.message || '로그인 처리 중 오류가 발생했습니다.');
                navigate('/login', { replace: true });
            }
        };

        processSocialLogin();
    }, [navigate]);

    return (
        <div className="social-callback-page">
            <div className="social-callback-card">
                <div className="social-callback-spinner" aria-hidden="true" />
                <span className="social-callback-label">AUTHENTICATING</span>
                <h1>소셜 로그인 처리 중입니다</h1>
                <p>계정 정보를 확인하고 있어요. 잠시만 기다려주세요.</p>
            </div>
        </div>
    );
};

export default SocialCallbackPage;
