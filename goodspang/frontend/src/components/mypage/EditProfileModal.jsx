const EditProfileModal = ({
    isOpen,
    onClose,
    editForm,
    onChange,
    onCheckNickname,
    nicknameCheckMessage,
    nicknameMessageClass,
    onSubmit,
    isSubmitting,
}) => {
    if (!isOpen) {
        return null;
    }

    return (
        <div className="mypage-modal-overlay" onMouseDown={(event) => !isSubmitting && event.target === event.currentTarget && onClose()}>
            <div className="mypage-modal" onClick={(event) => event.stopPropagation()}>
                <div className="mypage-modal-header">
                    <h2>회원 정보 수정</h2>
                    <button type="button" onClick={onClose}>×</button>
                </div>

                <div className="mypage-modal-body">
                    <div className="mypage-form-group">
                        <label htmlFor="nickname">닉네임</label>
                        <div className="nickname-input-wrap">
                            <input
                                id="nickname"
                                type="text"
                                name="nickname"
                                value={editForm.nickname}
                                onChange={onChange}
                                placeholder="변경할 닉네임을 입력해주세요"
                                className="nickname-input-with-button"
                            />
                            <button type="button" className="nickname-inline-button" onClick={onCheckNickname}>
                                중복 확인
                            </button>
                        </div>
                        {nicknameCheckMessage && <p className={nicknameMessageClass}>{nicknameCheckMessage}</p>}
                    </div>

                    <div className="mypage-password-section">
                        <div className="mypage-form-group">
                            <label htmlFor="currentPassword">현재 비밀번호</label>
                            <input
                                id="currentPassword"
                                type="password"
                                name="currentPassword"
                                value={editForm.currentPassword}
                                onChange={onChange}
                                placeholder="현재 비밀번호"
                            />
                        </div>

                        <div className="mypage-form-group">
                            <label htmlFor="newPassword">새 비밀번호</label>
                            <input
                                id="newPassword"
                                type="password"
                                name="newPassword"
                                value={editForm.newPassword}
                                onChange={onChange}
                                placeholder="새 비밀번호"
                            />
                        </div>

                        <div className="mypage-form-group">
                            <label htmlFor="confirmNewPassword">새 비밀번호 확인</label>
                            <input
                                id="confirmNewPassword"
                                type="password"
                                name="confirmNewPassword"
                                value={editForm.confirmNewPassword}
                                onChange={onChange}
                                placeholder="새 비밀번호를 다시 입력해주세요"
                            />
                        </div>
                    </div>
                </div>

                <div className="mypage-modal-footer">
                    <button type="button" className="modal-cancel-button" onClick={onClose}>취소</button>
                    <button type="button" className="modal-save-button" onClick={onSubmit} disabled={isSubmitting}>
                        {isSubmitting ? '저장 중...' : '저장'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default EditProfileModal;
