import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './SignupPage.css';
import { checkNicknameDuplicate, signUp } from '../api/memberApi';
import SignupAccountSection from '../components/signup/SignupAccountSection.jsx';
import SignupEmailVerification from '../components/signup/SignupEmailVerification.jsx';
import SignupProfileSection from '../components/signup/SignupProfileSection.jsx';
import SignupAgreementSection from '../components/signup/SignupAgreementSection.jsx';
import SignupSteps from '../components/signup/SignupSteps.jsx';
import { AGREEMENT_VERSION } from '../content/signupAgreements';
import {
    accountValidationRules,
    sanitizeEmail,
    sanitizeNickname,
    sanitizePassword,
    sanitizePersonName,
    sanitizePhone,
    sanitizeProviderId,
} from '../utils/inputFilters';

const initialForm = {
    providerId: '',
    email: '',
    password: '',
    passwordConfirm: '',
    nickname: '',
    name: '',
    phone: '',
    birthDate: '',
    agreeTerms: false,
    agreePrivacy: false,
    agreeMarketing: false,
};

const SignupPage = () => {
    const navigate = useNavigate();
    const hiddenDateInputRef = useRef(null);

    const [form, setForm] = useState(initialForm);
    const [step, setStep] = useState('agreement');
    const [nicknameChecked, setNicknameChecked] = useState(false);
    const [nicknameMessage, setNicknameMessage] = useState('닉네임 입력 후 중복확인 버튼을 눌러주세요.');
    const [nicknameMessageType, setNicknameMessageType] = useState('');
    const [nicknameLoading, setNicknameLoading] = useState(false);
    const [submitLoading, setSubmitLoading] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [emailProof, setEmailProof] = useState(null);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        let nextValue = value;

        if (type !== 'checkbox') {
            switch (name) {
                case 'providerId':
                    nextValue = sanitizeProviderId(value);
                    break;
                case 'email':
                    nextValue = sanitizeEmail(value);
                    break;
                case 'password':
                case 'passwordConfirm':
                    nextValue = sanitizePassword(value);
                    break;
                case 'nickname':
                    nextValue = sanitizeNickname(value);
                    break;
                case 'name':
                    nextValue = sanitizePersonName(value);
                    break;
                case 'phone':
                    nextValue = sanitizePhone(value);
                    break;
                default:
                    break;
            }
        }

        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : nextValue,
        }));

        if (name === 'nickname') {
            setNicknameChecked(false);
            setNicknameMessage('닉네임 입력 후 중복확인 버튼을 눌러주세요.');
            setNicknameMessageType('');
        }

        if (name === 'email') setEmailProof(null);

        if (submitError) {
            setSubmitError('');
        }
    };

    const handleBirthDateTextChange = (e) => {
        let value = e.target.value.replace(/[^0-9-]/g, '');
        const numbersOnly = value.replace(/-/g, '').slice(0, 8);

        if (numbersOnly.length >= 5) {
            value = `${numbersOnly.slice(0, 4)}-${numbersOnly.slice(4, 6)}-${numbersOnly.slice(6, 8)}`;
        } else if (numbersOnly.length >= 3) {
            value = `${numbersOnly.slice(0, 4)}-${numbersOnly.slice(4, 6)}`;
        } else {
            value = numbersOnly;
        }

        setForm((prev) => ({ ...prev, birthDate: value }));

        if (submitError) {
            setSubmitError('');
        }
    };

    const handleBirthDatePickerChange = (e) => {
        setForm((prev) => ({ ...prev, birthDate: e.target.value }));

        if (submitError) {
            setSubmitError('');
        }
    };

    const openDatePicker = () => {
        const input = hiddenDateInputRef.current;
        if (!input) return;

        if (typeof input.showPicker === 'function') {
            input.showPicker();
        } else {
            input.click();
        }
    };

    const requiredFields = [
        form.providerId,
        form.email,
        form.password,
        form.passwordConfirm,
        form.nickname,
        form.name,
        form.phone,
        form.birthDate,
    ];

    const completedCount = requiredFields.filter((value) => String(value).trim() !== '').length;
    const progressText = `${completedCount}/${requiredFields.length} 입력 완료`;

    const passwordStrength = useMemo(() => {
        const pw = form.password;

        if (!pw) return '비밀번호를 입력해주세요.';
        if (pw.length < 8) return '8자 이상으로 설정하면 더 안전해요.';
        if (/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(pw)) return '안전한 비밀번호예요.';
        return '영문과 숫자를 함께 사용하면 더 좋아요.';
    }, [form.password]);

    const passwordMatchMessage = useMemo(() => {
        if (!form.passwordConfirm) return '';
        return form.password === form.passwordConfirm
            ? '비밀번호가 일치합니다.'
            : '비밀번호가 일치하지 않습니다.';
    }, [form.password, form.passwordConfirm]);

    const handleNicknameCheck = async () => {
        const trimmedNickname = form.nickname.trim();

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
            setNicknameMessage(
                error?.response?.data?.message || '닉네임 중복확인 중 오류가 발생했습니다.'
            );
            setNicknameMessageType('is-error');
        } finally {
            setNicknameLoading(false);
        }
    };

    const isValidBirthDate = (birthDate) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
            return false;
        }

        const date = new Date(birthDate);
        if (Number.isNaN(date.getTime())) {
            return false;
        }

        const [year, month, day] = birthDate.split('-').map(Number);

        return (
            date.getFullYear() === year &&
            date.getMonth() + 1 === month &&
            date.getDate() === day
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitError('');

        if (!form.agreeTerms || !form.agreePrivacy) return setSubmitError('필수 약관에 동의해주세요.');
        if (step === 'agreement') {
            setStep('profile');
            return;
        }

        if (!form.providerId.trim()) return setSubmitError('아이디를 입력해주세요.');
        if (form.providerId !== sanitizeProviderId(form.providerId)) return setSubmitError(accountValidationRules.providerId);

        if (!form.email.trim()) return setSubmitError('이메일을 입력해주세요.');
        if (form.email !== sanitizeEmail(form.email)) return setSubmitError(accountValidationRules.email);
        if (!emailProof || emailProof.email !== form.email.trim().toLowerCase() || emailProof.expiresAt <= Date.now()) {
            return setSubmitError('이메일 인증을 완료해주세요. 만료되었다면 인증번호를 다시 발송해주세요.');
        }

        if (!form.password.trim()) return setSubmitError('비밀번호를 입력해주세요.');
        if (form.password !== sanitizePassword(form.password) || form.passwordConfirm !== sanitizePassword(form.passwordConfirm)) {
            return setSubmitError(accountValidationRules.password);
        }
        if (form.password.length < 8) return setSubmitError('비밀번호는 8자 이상이어야 합니다.');
        if (form.password !== form.passwordConfirm) return setSubmitError('비밀번호 확인이 일치하지 않습니다.');

        if (!form.nickname.trim()) return setSubmitError('닉네임을 입력해주세요.');
        if (form.nickname !== sanitizeNickname(form.nickname)) return setSubmitError(accountValidationRules.nickname);
        if (!nicknameChecked) return setSubmitError('닉네임 중복확인을 완료해주세요.');

        if (!form.name.trim()) return setSubmitError('이름을 입력해주세요.');
        if (form.name !== sanitizePersonName(form.name)) return setSubmitError(accountValidationRules.name);

        const phoneDigits = form.phone.replace(/[^0-9]/g, '');
        if (!phoneDigits) return setSubmitError('전화번호를 입력해주세요.');
        if (phoneDigits.length > 11) return setSubmitError('전화번호는 11자리 이하로 입력해주세요.');

        if (!form.birthDate.trim()) return setSubmitError('생년월일을 입력해주세요.');
        if (!isValidBirthDate(form.birthDate.trim())) return setSubmitError('생년월일은 YYYY-MM-DD 형식으로 입력해주세요.');

        try {
            setSubmitLoading(true);

            await signUp({
                providerId: form.providerId.trim(),
                email: form.email.trim(),
                signupToken: emailProof.token,
                password: form.password,
                nickname: form.nickname.trim(),
                name: form.name.trim(),
                phone: phoneDigits,
                birthDate: form.birthDate.trim(),
                agreeTerms: form.agreeTerms,
                agreePrivacy: form.agreePrivacy,
                agreeMarketing: form.agreeMarketing,
                agreementVersion: AGREEMENT_VERSION,
            });

            alert('회원가입이 완료되었습니다.');
            navigate('/login');
        } catch (error) {
            setSubmitError(
                error?.response?.data?.message || '회원가입 중 오류가 발생했습니다.'
            );
        } finally {
            setSubmitLoading(false);
        }
    };

    return (
        <div className="auth-page signup-page-v2">
            <div className="auth-card auth-card-signup">
                <div className="auth-header">
                    <div className="signup-top-row">
                        <span className="auth-label">JOIN GOODSPANG</span>
                        <span className="signup-progress-badge">{progressText}</span>
                    </div>

                    <h1>회원가입</h1>
                    <p>나만의 굿즈 제작과 주문을 시작해보세요.</p>
                </div>

                <SignupSteps prefix="signup" step={step} onChange={setStep} canContinue={form.agreeTerms && form.agreePrivacy} panelId="signup-panel" />
                <form onSubmit={handleSubmit} id="signup-panel" role="tabpanel" aria-labelledby={`signup-${step}-tab`}>
                    {step === 'profile' ? <>
                    <SignupAccountSection
                        form={form}
                        onChange={handleChange}
                        passwordStrength={passwordStrength}
                        passwordMatchMessage={passwordMatchMessage}
                        emailVerification={<SignupEmailVerification key={form.email} email={form.email.trim().toLowerCase()} proof={emailProof}
                            onVerified={(proof) => setEmailProof(proof ? { ...proof, email: form.email.trim().toLowerCase() } : null)} />}
                    />
                    <SignupProfileSection
                        form={form}
                        onChange={handleChange}
                        onBirthDateTextChange={handleBirthDateTextChange}
                        onBirthDatePickerChange={handleBirthDatePickerChange}
                        onOpenDatePicker={openDatePicker}
                        hiddenDateInputRef={hiddenDateInputRef}
                        onNicknameCheck={handleNicknameCheck}
                        nicknameLoading={nicknameLoading}
                        nicknameMessage={nicknameMessage}
                        nicknameMessageType={nicknameMessageType}
                    />
                    </> : <SignupAgreementSection form={form} onChange={handleChange} />}

                    {submitError && (
                        <p role="alert" className="signup-helper-text is-error" style={{ marginTop: '12px' }}>
                            {submitError}
                        </p>
                    )}

                    <div className="signup-submit-wrap">
                        <button type="submit" className="primary auth-button signup-main-button" disabled={submitLoading}>
                            {step === 'agreement' ? '동의하고 다음' : submitLoading ? '회원가입 중...' : '회원가입'}
                        </button>
                        <p className="signup-submit-caption">회원가입 후 굿즈 등록, 구매, 판매 기능을 이용할 수 있어요.</p>
                    </div>
                </form>

                <div className="auth-bottom-text">
                    <span>이미 계정이 있으신가요?</span>
                    <button type="button" onClick={() => navigate('/login')}>로그인</button>
                </div>
            </div>
        </div>
    );
};

export default SignupPage;
