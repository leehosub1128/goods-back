import { createPortal } from 'react-dom';

const SaveNameDialog = ({
    isOpen,
    saveDialogMode,
    designIdFromQuery,
    saveNameInput,
    isSaving,
    onCancel,
    onChangeName,
    onKeyDown,
    onConfirm,
    feedback,
}) => {
    if (!isOpen) {
        return null;
    }

    return createPortal(
        <div className="save-name-dialog-backdrop" onMouseDown={(event) => {
            if (!isSaving && event.target === event.currentTarget) onCancel();
        }}>
            <div className="save-name-dialog" role="dialog" aria-modal="true" aria-label="디자인 저장">
                <h3>
                    {saveDialogMode === 'variant'
                        ? '새 변형으로 저장'
                        : saveDialogMode === 'saveAs'
                        ? '다른 이름으로 저장'
                        : designIdFromQuery
                          ? '디자인 수정'
                          : '디자인 저장'}
                </h3>
                <p>
                    {saveDialogMode === 'variant'
                        ? '같은 디자인 아래에 추가할 변형 이름을 입력해주세요.'
                        : saveDialogMode === 'saveAs'
                        ? '새로 저장할 디자인 이름을 입력해주세요.'
                        : '저장할 커스텀 디자인 이름을 입력해주세요.'}
                </p>
                <input
                    type="text"
                    aria-label="디자인 이름"
                    disabled={isSaving}
                    className="custom-input"
                    value={saveNameInput}
                    onChange={onChangeName}
                    onKeyDown={onKeyDown}
                    placeholder="디자인 이름"
                    autoFocus
                />
                {feedback}
                <div className="save-name-dialog-actions">
                    <button type="button" className="secondary-action" onClick={onCancel} disabled={isSaving}>
                        취소
                    </button>
                    <button type="button" className="primary" onClick={onConfirm} disabled={isSaving}>
                        {isSaving
                            ? '저장 중...'
                            : saveDialogMode === 'variant'
                              ? '변형 저장'
                              : saveDialogMode === 'saveAs'
                              ? '다른 이름으로 저장'
                              : designIdFromQuery
                                ? '수정'
                                : '저장'}
                    </button>
                </div>
            </div>
        </div>, document.body
    );
};

export default SaveNameDialog;
