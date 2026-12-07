import { API_BASE_URL } from '../../api/client';
import { saveLoginRedirect } from '../../utils/auth';

const KakaoLoginButton = () => {
    const handleKakaoLogin = () => {
        saveLoginRedirect(`${window.location.pathname}${window.location.search}`);
        window.location.href = `${API_BASE_URL}/oauth2/authorization/kakao`;
    };

    return (
        <button type="button" className="social-button kakao" onClick={handleKakaoLogin}>
            <span className="social-button__icon" aria-hidden="true">
                K
            </span>
            <span className="social-button__text">
                <strong>Kakao</strong>
                <span>카카오 계정으로 간편 로그인</span>
            </span>
        </button>
    );
};

export default KakaoLoginButton;
