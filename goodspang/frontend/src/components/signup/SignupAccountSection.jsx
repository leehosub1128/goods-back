const SignupAccountSection = ({
    form,
    onChange,
    passwordStrength,
    passwordMatchMessage,
    emailVerification,
}) => {
    return (
        <div className="signup-section">
            <div className="signup-section-title-wrap">
                <h2 className="signup-section-title">계정 정보</h2>
                <p className="signup-section-desc">로그인과 계정 보안에 필요한 정보를 입력해주세요.</p>
            </div>

            <div className="signup-grid">
                <div className="signup-field">
                    <label className="signup-label">아이디</label>
                    <input type="text" name="providerId" value={form.providerId} onChange={onChange} placeholder="영문/숫자 아이디를 입력해주세요" className="auth-input" />
                </div>
                <div className="signup-field">
                    <label className="signup-label">이메일</label>
                    <input type="email" name="email" value={form.email} onChange={onChange} placeholder="example@email.com" className="auth-input" />
                    {emailVerification}
                </div>
                <div className="signup-field">
                    <label className="signup-label">비밀번호</label>
                    <input type="password" name="password" value={form.password} onChange={onChange} placeholder="비밀번호를 입력해주세요" minLength={8} className="auth-input" />
                    <p className="signup-helper-text">{passwordStrength}</p>
                </div>
                <div className="signup-field">
                    <label className="signup-label">비밀번호 확인</label>
                    <input type="password" name="passwordConfirm" value={form.passwordConfirm} onChange={onChange} placeholder="비밀번호를 다시 입력해주세요" className="auth-input" />
                    {passwordMatchMessage && (
                        <p className={`signup-helper-text ${form.password === form.passwordConfirm ? 'is-success' : 'is-error'}`}>{passwordMatchMessage}</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SignupAccountSection;
