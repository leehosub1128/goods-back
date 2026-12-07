import { signupAgreements } from '../../content/signupAgreements';
import './SignupAgreementSection.css';

const SignupAgreementSection = ({ form, onChange }) => {
    const allAgreed = signupAgreements.every(({ key }) => form[key]);
    return (
        <div className="signup-section signup-agreement-box">
            <div className="signup-section-title-wrap">
                <h2 className="signup-section-title">약관 동의</h2>
                <p className="signup-section-desc">필수 약관 동의 후 회원가입을 진행할 수 있어요.</p>
            </div>

            <div className="signup-checks signup-checks-card">
                <label className="auth-check signup-check-item signup-agree-all">
                    <input type="checkbox" checked={allAgreed} onChange={(event) => {
                        signupAgreements.forEach(({ key }) => onChange({ target: { name: key, type: 'checkbox', checked: event.target.checked } }));
                    }} />
                    <span>전체 동의 (선택 포함)</span>
                </label>
                {signupAgreements.map(({ key, title, required, sections }) => <div className="signup-agreement-item" key={key}>
                    <label className="auth-check signup-check-item">
                        <input type="checkbox" name={key} checked={Boolean(form[key])} onChange={onChange} />
                        <span>{title}에 동의합니다. ({required ? '필수' : '선택'})</span>
                    </label>
                    <details>
                        <summary>{title} 내용 보기</summary>
                        <div className="signup-agreement-content">{sections.map(([heading, body]) => <section key={heading}><h3>{heading}</h3><p>{body}</p></section>)}</div>
                    </details>
                </div>)}
                <p className="signup-agreement-note">필수 항목만 동의해도 가입할 수 있습니다.</p>
            </div>
        </div>
    );
};

export default SignupAgreementSection;
