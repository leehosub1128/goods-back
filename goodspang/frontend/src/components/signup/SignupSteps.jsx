export default function SignupSteps({ prefix, step, onChange, canContinue, panelId, label = '회원가입 단계' }) {
    const steps = [{ key: 'agreement', label: '1. 약관 동의' }, { key: 'profile', label: '2. 정보 입력' }];
    return <div className="signup-steps" role="tablist" aria-label={label} onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const enabled = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
        const index = enabled.indexOf(event.target);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 : (index + (event.key === 'ArrowLeft' ? -1 : 1) + enabled.length) % enabled.length;
        enabled[next].focus();
        enabled[next].click();
    }}>
        {steps.map((item) => <button type="button" role="tab" key={item.key} id={`${prefix}-${item.key}-tab`} aria-controls={panelId}
            aria-selected={step === item.key} tabIndex={step === item.key ? 0 : -1} disabled={item.key === 'profile' && !canContinue}
            onClick={() => onChange(item.key)}>{item.label}</button>)}
    </div>;
}
