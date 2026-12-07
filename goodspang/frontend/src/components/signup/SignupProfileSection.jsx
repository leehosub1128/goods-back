import { CalendarDays } from 'lucide-react';

const SignupProfileSection = ({
    form,
    onChange,
    onBirthDateTextChange,
    onBirthDatePickerChange,
    onOpenDatePicker,
    hiddenDateInputRef,
    onNicknameCheck,
    nicknameLoading,
    nicknameMessage,
    nicknameMessageType,
}) => {
    return (
        <div className="signup-section">
            <div className="signup-section-title-wrap">
                <h2 className="signup-section-title">프로필 정보</h2>
                <p className="signup-section-desc">회원 정보를 등록하면 이후 주문/마이페이지 관리가 편해져요.</p>
            </div>

            <div className="signup-grid">
                <div className="signup-field">
                    <label className="signup-label">닉네임</label>
                    <div className="signup-inline-field">
                        <input type="text" name="nickname" value={form.nickname} onChange={onChange} placeholder="서비스에서 사용할 닉네임" className="auth-input" />
                        <button type="button" className="nickname-check-button" onClick={onNicknameCheck} disabled={!form.nickname.trim() || nicknameLoading}>
                            {nicknameLoading ? '확인중..' : '중복확인'}
                        </button>
                    </div>
                    <p className={`signup-helper-text ${nicknameMessageType}`}>{nicknameMessage}</p>
                </div>

                <div className="signup-field">
                    <label className="signup-label">이름</label>
                    <input type="text" name="name" value={form.name} onChange={onChange} placeholder="실명을 입력해주세요" className="auth-input" />
                </div>

                <div className="signup-field">
                    <label className="signup-label">전화번호</label>
                    <input type="text" name="phone" value={form.phone} onChange={onChange} placeholder="010-1234-5678" maxLength={13} className="auth-input" />
                </div>

                <div className="signup-field">
                    <label className="signup-label">생년월일</label>
                    <div className="signup-inline-field">
                        <input type="text" name="birthDate" value={form.birthDate} onChange={onBirthDateTextChange} placeholder="YYYY-MM-DD" maxLength={10} className="auth-input" />
                        <button type="button" className="nickname-check-button" onClick={onOpenDatePicker} aria-label="생년월일 달력 열기" title="달력 열기" style={{ minWidth: '52px', width: '52px', padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <CalendarDays size={20} />
                        </button>
                        <input ref={hiddenDateInputRef} type="date" value={form.birthDate} onChange={onBirthDatePickerChange} style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }} tabIndex={-1} aria-hidden="true" />
                    </div>
                    <p className="signup-helper-text">직접 입력하거나 달력 아이콘으로 선택할 수 있어요.</p>
                </div>
            </div>
        </div>
    );
};

export default SignupProfileSection;
