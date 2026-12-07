import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkNicknameDuplicate, completeSocialSignup, getMyInfo, getSocialSignupPendingInfo } from '../api/memberApi';
import './SocialSignupPage.css';
import { clearAuthSession, consumeLoginRedirect, saveAuthSession } from '../utils/auth';
import { accountValidationRules, sanitizeNickname } from '../utils/inputFilters';
import SignupAgreementSection from '../components/signup/SignupAgreementSection.jsx';
import SignupSteps from '../components/signup/SignupSteps.jsx';
import { AGREEMENT_VERSION } from '../content/signupAgreements';

const isValidBirthDate = (birthDate) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return false;

    const date = new Date(birthDate);
    if (Number.isNaN(date.getTime())) return false;

    const [year, month, day] = birthDate.split('-').map(Number);
    const today = new Date();

    return (
        date.getFullYear() === year &&
        date.getMonth() + 1 === month &&
        date.getDate() === day &&
        date <= today
    );
};

const SocialSignupPage = () => {
    const navigate = useNavigate();
    const [nickname, setNickname] = useState('');
    const [agreements, setAgreements] = useState({ agreeTerms: false, agreePrivacy: false, agreeMarketing: false });
    const [step, setStep] = useState('agreement');
    const [agreementError, setAgreementError] = useState('');
    const [socialInfo, setSocialInfo] = useState({ email: '', providerType: '' });
    const [isLoadingSocialInfo, setIsLoadingSocialInfo] = useState(true);
    const [birthDate, setBirthDate] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [nicknameChecked, setNicknameChecked] = useState(false);
    const [nicknameMessage, setNicknameMessage] = useState('닉네임을 입력하고 중복확인 버튼을 눌러주세요.');
    const [nicknameMessageType, setNicknameMessageType] = useState('');
    const [nicknameLoading, setNicknameLoading] = useState(false);

    useEffect(() => {
        let active = true;
        getSocialSignupPendingInfo()
            .then((result) => {
                if (active) {
                    setSocialInfo({
                        email: result?.data?.email || '',
                        providerType: result?.data?.providerType || '',
                    });
                }
            })
            .catch((error) => {
                if (active) {
                    window.alert(error?.customMessage || '소셜 가입 정보를 불러오지 못했습니다. 처음부터 다시 로그인해주세요.');
                    navigate('/login', { replace: true });
                }
            })
            .finally(() => {
                if (active) setIsLoadingSocialInfo(false);
            });
        return () => { active = false; };
    }, [navigate]);

    const providerClassName = socialInfo.providerType ? socialInfo.providerType.toLowerCase() : '';

    const handleNicknameChange = (event) => {
        setNickname(sanitizeNickname(event.target.value));
        setNicknameChecked(false);
        setNicknameMessage('닉네임을 입력하고 중복확인 버튼을 눌러주세요.');
        setNicknameMessageType('');
    };

    const handleBirthDateChange = (event) => {
        setBirthDate(event.target.value);
    };

    const handleNicknameCheck = async () => {
        const trimmedNickname = nickname.trim();
        if (!trimmedNickname) {
            setNicknameChecked(false);
            setNicknameMessage('닉네임을 입력해주세요.');
            setNicknameMessageType('is-error');
            return;
        }

        try {
            setNicknameLoading(true);
            const result = await checkNicknameDuplicate(trimmedNickname);
            const duplicated = result?.data?.duplicated;

            if (duplicated) {
                setNicknameChecked(false);
                setNicknameMessage('이미 사용 중인 닉네임입니다.');
                setNicknameMessageType('is-error');
            } else {
                setNicknameChecked(true);
                setNicknameMessage('사용 가능한 닉네임입니다.');
                setNicknameMessageType('is-success');
            }
        } catch (error) {
            setNicknameChecked(false);
            setNicknameMessage(error?.response?.data?.message || '닉네임 중복확인 중 오류가 발생했습니다.');
            setNicknameMessageType('is-error');
        } finally {
            setNicknameLoading(false);
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!agreements.agreeTerms || !agreements.agreePrivacy) {
            setAgreementError('필수 약관에 동의해주세요.');
            return;
        }
        if (step === 'agreement') {
            setStep('profile');
            return;
        }

        if (!socialInfo.email || !socialInfo.providerType) {
            window.alert('소셜 가입 정보가 만료되었습니다. 처음부터 다시 로그인해주세요.');
            navigate('/login', { replace: true });
            return;
        }

        if (!nickname.trim()) {
            alert('닉네임을 입력해주세요.');
            return;
        }

        if (nickname !== sanitizeNickname(nickname)) {
            alert(accountValidationRules.nickname);
            return;
        }

        if (!nicknameChecked) {
            alert('닉네임 중복확인을 완료해주세요.');
            return;
        }

        if (!birthDate.trim()) {
            alert('생년월일을 입력해주세요.');
            return;
        }

        if (!isValidBirthDate(birthDate.trim())) {
            alert('생년월일은 YYYY-MM-DD 형식의 오늘 이전 날짜로 입력해주세요.');
            return;
        }

        try {
            setIsSubmitting(true);

            await completeSocialSignup({
                nickname: nickname.trim(),
                birthDate: birthDate.trim(),
                ...agreements,
                agreementVersion: AGREEMENT_VERSION,
            });

            const myInfoResult = await getMyInfo();
            const member = myInfoResult?.data;

            if (!member?.memberId) {
                throw new Error('회원 정보를 불러오지 못했습니다.');
            }

            saveAuthSession({ member });
            const redirectPath = consumeLoginRedirect() || '/';
            alert('소셜 회원가입이 완료되었습니다.');
            navigate(redirectPath, { replace: true });
        } catch (error) {
            clearAuthSession();
            const message =
                error?.customMessage ||
                error?.response?.data?.message ||
                error?.message ||
                '소셜 회원가입 처리 중 오류가 발생했습니다.';
            alert(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="auth-page social-signup-page">
            <div className="auth-card auth-card-wide social-signup-card">
                <div className="auth-header social-signup-header">
                    <span className="auth-label social-signup-label">SOCIAL SIGNUP</span>
                    <h1>소셜 회원가입</h1>
                    <p>닉네임과 생년월일을 입력하면 GoodsPang을 바로 이용할 수 있어요.</p>
                </div>

                <div className="social-signup-provider">
                    <span className={`social-provider-chip ${providerClassName}`}>
                        {socialInfo.providerType || 'social'}
                    </span>
                    <span className="social-provider-caption">연결된 계정으로 가입을 진행 중입니다.</span>
                </div>

                <SignupSteps prefix="social" label="소셜 회원가입 단계" step={step} onChange={setStep} canContinue={agreements.agreeTerms && agreements.agreePrivacy} panelId="social-signup-panel" />
                <form className="auth-form social-signup-form" onSubmit={handleSubmit} id="social-signup-panel" role="tabpanel" aria-labelledby={`social-${step}-tab`}>
                    {step === 'agreement' ? <>
                        <SignupAgreementSection form={agreements} onChange={({ target }) => {
                            setAgreements((prev) => ({ ...prev, [target.name]: target.checked }));
                            setAgreementError('');
                        }} />
                        {agreementError && <p role="alert">{agreementError}</p>}
                    </> : <>
                    <div className="social-signup-field">
                        <label htmlFor="social-email">이메일</label>
                        <input
                            id="social-email"
                            className="auth-input social-signup-input is-disabled"
                            type="text"
                            value={socialInfo.email}
                            disabled
                        />
                    </div>

                    <div className="social-signup-field">
                        <label htmlFor="social-nickname">닉네임</label>
                        <div className="social-signup-inline-field">
                            <input
                                id="social-nickname"
                                className="auth-input social-signup-input"
                                type="text"
                                value={nickname}
                                onChange={handleNicknameChange}
                                placeholder="닉네임을 입력하세요"
                            />
                            <button
                                type="button"
                                className="social-signup-check-button"
                                onClick={handleNicknameCheck}
                                disabled={!nickname.trim() || nicknameLoading}
                            >
                                {nicknameLoading ? '확인중...' : '중복확인'}
                            </button>
                        </div>
                        <p className={`social-signup-helper ${nicknameMessageType}`}>{nicknameMessage}</p>
                    </div>

                    <div className="social-signup-field">
                        <label htmlFor="social-birth-date">생년월일</label>
                        <input
                            id="social-birth-date"
                            className="auth-input social-signup-input"
                            type="date"
                            value={birthDate}
                            onChange={handleBirthDateChange}
                        />
                    </div>

                    </>}
                    <button
                        className="primary auth-button social-signup-submit"
                        type="submit"
                        disabled={isSubmitting || nicknameLoading || isLoadingSocialInfo}
                    >
                        {step === 'agreement' ? '동의하고 다음' : isSubmitting ? '가입 처리 중...' : '가입 완료'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default SocialSignupPage;
