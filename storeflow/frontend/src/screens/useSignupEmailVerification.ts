import {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {memberApi} from '../api/memberApi';
import type {EmailVerification} from '../types/models';

export function useSignupEmailVerification(email: string) {
  const [verification, setVerification] = useState<EmailVerification | null>(null);
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState(false);
  const [expiresAt, setExpiresAt] = useState(0);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState<'send' | 'confirm' | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
  useEffect(() => {
    if (!verification) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [verification]);

  function invalidate() {
    generation.current++;
    inFlight.current = false;
    setVerification(null); setVerified(false); setCode(''); setError(''); setBusy(null);
    setExpiresAt(0); setResendAt(0);
  }

  async function run(kind: 'send' | 'confirm', action: (current: () => boolean) => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    const requestGeneration = generation.current;
    const current = () => mounted.current && generation.current === requestGeneration;
    setBusy(kind); setError('');
    try { await action(current); }
    catch (failure) { if (current()) setError(failure instanceof Error ? failure.message : '이메일 인증 요청을 처리하지 못했습니다.'); }
    finally { if (current()) { inFlight.current = false; setBusy(null); } }
  }

  async function send() {
    if (email.trim().length > 255 || !z.email().safeParse(email.trim()).success) { setError('올바른 이메일 주소를 입력해 주세요.'); return; }
    if (Date.now() < resendAt) return;
    await run('send', async current => {
      const result = await memberApi.sendSignupEmailCode(email.trim());
      if (!current()) return;
      const sentAt = Date.now();
      setVerification(result); setExpiresAt(sentAt + result.expiresInSeconds * 1000);
      setResendAt(sentAt + 60_000); setNow(sentAt); setCode(''); setVerified(false);
    });
  }

  async function confirm() {
    if (!verification || Date.now() >= expiresAt) { setError('인증번호가 만료되었습니다. 다시 요청해 주세요.'); return; }
    if (!/^\d{6}$/.test(code)) { setError('이메일로 받은 숫자 6자리 인증번호를 입력해 주세요.'); return; }
    await run('confirm', async current => {
      await memberApi.confirmSignupEmail({email: email.trim(), verificationId: verification.verificationId, code});
      if (!current()) return;
      setVerified(true); setCode('');
    });
  }

  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const isVerified = verified && remaining > 0;
  return {
    code, setCode: (value: string) => setCode(value.replace(/\D/g, '').slice(0, 6)),
    busy, error, hasCode: verification !== null, remaining, isVerified,
    verificationId: isVerified ? verification?.verificationId : undefined,
    resendRemaining: Math.max(0, Math.ceil((resendAt - now) / 1000)),
    invalidate, send, confirm,
  };
}
