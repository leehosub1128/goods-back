const SaveLoadPanel = ({
    designIdFromQuery,
    savedPreview,
    showSavedDesignList,
    isSavedDesignsLoading,
    savedDesigns,
    isDeleting,
    onCreateNewDesign,
    onSaveDesign,
    onSaveAsNew,
    onSaveAsVariant,
    onLoadSavedList,
    onLoadSavedItem,
    onDeleteSavedItem,
    formatSavedDesignDate,
}) => {
    return (
        <div className="side-panel-block">
            <h3>저장 / 불러오기</h3>
            <div className="editor-action-grid">
                <button type="button" className="secondary-action icon-text-button new-design-button" onClick={onCreateNewDesign}>
                    <span>새로 만들기</span>
                </button>

                <button type="button" className="primary icon-text-button" onClick={onSaveDesign}>
                    <span>{designIdFromQuery ? '수정' : '저장'}</span>
                </button>

                <button type="button" className="secondary-action icon-text-button" onClick={onSaveAsNew}>
                    <span>다른 이름으로 저장</span>
                </button>
                {designIdFromQuery && <button type="button" className="secondary-action icon-text-button" onClick={onSaveAsVariant}>
                    <span>새 변형으로 저장</span>
                </button>}

                <button type="button" className="secondary-action icon-text-button" onClick={onLoadSavedList}>
                    <span>불러오기</span>
                </button>
            </div>

            {savedPreview && (
                <div className="saved-preview-box">
                    <img src={savedPreview} alt="저장된 디자인 미리보기" />
                </div>
            )}

            {showSavedDesignList && (
                <div className="saved-design-list">
                    {isSavedDesignsLoading ? (
                        <p className="saved-design-list-empty">저장된 디자인을 불러오는 중입니다.</p>
                    ) : savedDesigns.length > 0 ? (
                        savedDesigns.map((design) => (
                            <div key={design.aiDesignId} className="saved-design-item">
                                <span className="saved-design-item-title">{design.title}</span>
                                <span className="saved-design-item-date">{formatSavedDesignDate(design.updatedAt)}</span>
                                <div className="saved-design-item-actions">
                                    <button type="button" className="secondary-action" onClick={() => onLoadSavedItem(design.aiDesignId)}>
                                        불러오기
                                    </button>
                                    <button
                                        type="button"
                                        className="secondary-action saved-design-delete-button"
                                        onClick={(event) => onDeleteSavedItem(event, design.aiDesignId)}
                                        disabled={isDeleting}
                                    >
                                        삭제
                                    </button>
                                </div>
                            </div>
                        ))
                    ) : (
                        <p className="saved-design-list-empty">저장된 커스텀 디자인이 없습니다.</p>
                    )}
                </div>
            )}
        </div>
    );
};

export default SaveLoadPanel;
