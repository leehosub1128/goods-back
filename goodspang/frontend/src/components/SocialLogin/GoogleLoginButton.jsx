import { API_BASE_URL } from '../../api/client';
import { saveLoginRedirect } from '../../utils/auth';

const GoogleLoginButton = () => {
    const handleGoogleLogin = () => {
        saveLoginRedirect(`${window.location.pathname}${window.location.search}`);
        window.location.href = `${API_BASE_URL}/oauth2/authorization/google`;
    };

    return (
        <button type="button" className="social-button google" onClick={handleGoogleLogin}>
            <span className="social-button__icon" aria-hidden="true">
                G
            </span>
            <span className="social-button__text">
                <strong>Google</strong>
                <span>구글 계정으로 빠르게 시작하기</span>
            </span>
        </button>
    );
};

export default GoogleLoginButton;
