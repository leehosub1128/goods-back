import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { checkSession } from '../../api/sessionInfo';
import { queryClient } from '../../lib/queryClient';
import { clearAuthSession, saveAuthSession, saveLoginRedirect } from '../../utils/auth';
import './ProtectedRoute.css';

const ProtectedRoute = ({ children, requireAdmin = false }) => {
    const navigate = useNavigate();
    const { pathname, search, hash } = useLocation();
    const suffixRef = useRef(search + hash);
    useEffect(() => { suffixRef.current = search + hash; }, [search, hash]);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);
    const status = result?.pathname === pathname && result?.attempt === attempt ? result.status : 'loading';

    useEffect(() => {
        let active = true;
        const verify = async () => {
            try {
                const response = await checkSession();
                if (!active) return;
                const member = response?.data;
                if (!member?.memberId) throw { response: { status: 401 } };
                saveAuthSession({ member, restoring: true });
                queryClient.setQueryData(['my-info'], response);
                const isAdmin = member.admin || member.roles?.some((role) => String(role).toUpperCase() === 'ADMIN');
                setResult({ pathname, attempt, status: requireAdmin && !isAdmin ? 'forbidden' : 'allowed' });
            } catch (error) {
                if (!active) return;
                if (error?.response?.status === 401) {
                    clearAuthSession({ onlyIfSignedIn: true });
                    saveLoginRedirect(pathname + suffixRef.current);
                    navigate(requireAdmin ? '/admin/login' : '/login', { replace: true });
                } else if (error?.response?.status === 429) {
                    setResult({ pathname, attempt, status: 'limited' });
                } else {
                    setResult({ pathname, attempt, status: 'error' });
                }
            }
        };
        void verify();
        return () => { active = false; };
    }, [attempt, navigate, pathname, requireAdmin]);

    // Query changes within an authorized page must not remount an unsaved editor.
    if (status === 'allowed') return children;
    return <section className="page session-status" aria-live="polite">
        {status === 'loading' && <p role="status">로그인 상태를 확인하고 있습니다.</p>}
        {status === 'error' && <>
            <h1>서버에 연결하지 못했습니다</h1>
            <p role="alert">연결을 확인한 후 다시 시도해 주세요.</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>다시 시도</button>
        </>}
        {status === 'limited' && <>
            <h1>로그인 확인 요청이 잠시 많습니다</h1>
            <p role="alert">잠시 뒤 다시 확인해 주세요. 로그아웃되거나 저장한 내용이 삭제된 것은 아닙니다.</p>
            <button type="button" onClick={() => setAttempt(value => value + 1)}>다시 확인</button>
        </>}
        {status === 'forbidden' && <><h1>관리자만 접근할 수 있습니다</h1><Link to="/">홈으로 돌아가기</Link></>}
    </section>;
};

export default ProtectedRoute;
