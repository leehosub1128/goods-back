import { useEffect, useRef, useState } from 'react';
import { sendSignupEmailCode, verifySignupEmailCode } from '../../api/memberApi';

export default function SignupEmailVerification({ email, onVerified, proof }) {
    const [code, setCode] = useState('');
    const [verified, setVerified] = useState(() => Boolean(proof && proof.expiresAt > Date.now()));
    const [sent, setSent] = useState(verified);
    const [busy, setBusy] = useState(false);
    const [remaining, setRemaining] = useState(0);
    const [message, setMessage] = useState(verified ? '이메일 인증 완료! 10분 이내에 회원가입을 마쳐주세요.' : '이메일 인증을 완료해야 가입할 수 있습니다.');
    const active = useRef(true);
    const inFlight = useRef(false);
    useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
    useEffect(() => {
        if (!remaining) return;
        const timer = setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
        return () => clearTimeout(timer);
    }, [remaining]);

    const perform = async (verify) => {
        if (inFlight.current) return;
        inFlight.current = true;
        setBusy(true);
        try {
            if (verify) {
                const result = await verifySignupEmailCode(email, code);
                if (!active.current) return;
                onVerified({ token: result.data.signupToken, expiresAt: Date.now() + result.data.expiresInSeconds * 1000 });
                setVerified(true);
                setMessage('이메일 인증 완료! 10분 이내에 회원가입을 마쳐주세요.');
            } else {
                onVerified(null);
                setVerified(false);
                await sendSignupEmailCode(email);
                if (!active.current) return;
                setSent(true);
                setCode('');
                setRemaining(60);
                setMessage('인증번호를 발송했습니다. 10분 이내에 입력해주세요. 스팸함도 확인해주세요.');
            }
        } catch (error) {
            if (active.current) setMessage(error?.response?.data?.message || error?.customMessage || '이메일 인증 요청에 실패했습니다.');
        } finally {
            inFlight.current = false;
            if (active.current) setBusy(false);
        }
    };

    return <div>
        <button type="button" className="auth-button" disabled={busy || remaining > 0 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)} onClick={() => perform(false)}>
            {remaining > 0 ? `${remaining}초 후 재발송` : sent ? '인증번호 재발송' : '인증번호 발송'}
        </button>
        {sent && !verified && <>
            <label className="signup-label" htmlFor="signup-email-code">이메일 인증번호</label>
            <input id="signup-email-code" className="auth-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} disabled={busy}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6자리 인증번호" />
            <button type="button" className="auth-button" disabled={busy || code.length !== 6} onClick={() => perform(true)}>인증번호 확인</button>
        </>}
        <p role="status" className={`signup-helper-text ${verified ? 'is-success' : ''}`}>{busy ? '처리 중입니다...' : message}</p>
    </div>;
}
