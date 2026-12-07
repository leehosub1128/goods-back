const SavedDesignPanel = ({
    memberId,
    isLoading,
    activeDesignSource,
    designSourceTabs,
    onChangeDesignSource,
    savedDesigns,
    selectedDesignIds,
    visibleRecentSavedDesigns,
    recentDesignTotalPages,
    onMoveRecentDesignPage,
    onSelectDesign,
    onOpenLibrary,
}) => {
    return (
        <div className="product-custom-preview-card">
            <div className="product-custom-panel-header">
                <div>
                    <h2>디자인 불러오기</h2>
                    <p>내가 만든 디자인과 결제가 완료된 디자인을 상품에 겹쳐 보세요.</p>
                </div>
                <button
                    type="button"
                    className="product-inline-link product-inline-button"
                    onClick={onOpenLibrary}
                    disabled={!memberId || savedDesigns.length === 0}
                >
                    전체 보기
                </button>
            </div>

            <div className="saved-design-tabs" role="tablist" aria-label="디자인 출처">
                {designSourceTabs.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={activeDesignSource === tab.key}
                        className={activeDesignSource === tab.key ? 'active' : ''}
                        onClick={() => onChangeDesignSource(tab.key)}
                    >
                        {tab.label}
                        <span>{tab.count}</span>
                    </button>
                ))}
            </div>

            <div className="saved-design-carousel-shell">
                {!memberId ? (
                    <p className="saved-design-empty">로그인 후 저장한 디자인을 불러올 수 있습니다.</p>
                ) : isLoading ? (
                    <p className="saved-design-empty">저장한 디자인을 불러오는 중입니다.</p>
                ) : savedDesigns.length > 0 ? (
                    <>
                        <button
                            type="button"
                            className="saved-design-side-btn saved-design-side-btn-left"
                            onClick={() => onMoveRecentDesignPage('prev')}
                            aria-label="이전 저장 디자인"
                            disabled={recentDesignTotalPages <= 1}
                        >
                            <span>&lt;</span>
                        </button>

                        <div className="saved-design-carousel">
                            <div className="saved-design-track">
                                {visibleRecentSavedDesigns.map((design) => (
                                    <div key={design.aiDesignId} className="saved-design-slide">
                                        <button
                                            type="button"
                                            className={`saved-design-card ${
                                                selectedDesignIds.includes(design.aiDesignId) ? 'active' : ''
                                            }`}
                                            onClick={() => onSelectDesign(design.aiDesignId)}
                                        >
                                            <div className="saved-design-thumbnail">
                                                {design.previewImageUrl ? (
                                                    <img src={design.previewImageUrl} alt={design.title} />
                                                ) : (
                                                    <div className="saved-design-fallback">NO IMAGE</div>
                                                )}
                                            </div>
                                            <div className="saved-design-meta">
                                                <strong>{design.title}</strong>
                                                <span>{design.updatedAt ? new Date(design.updatedAt).toLocaleString('ko-KR') : design.sourceLabel}</span>
                                            </div>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <button
                            type="button"
                            className="saved-design-side-btn saved-design-side-btn-right"
                            onClick={() => onMoveRecentDesignPage('next')}
                            aria-label="다음 저장 디자인"
                            disabled={recentDesignTotalPages <= 1}
                        >
                            <span>&gt;</span>
                        </button>
                    </>
                ) : (
                    <p className="saved-design-empty">
                        {activeDesignSource === 'purchased'
                            ? '구매해서 사용할 수 있는 디자인이 아직 없습니다.'
                            : '저장된 디자인이 없습니다. 먼저 디자인 커스텀에서 저장해 주세요.'}
                    </p>
                )}
            </div>
        </div>
    );
};

export default SavedDesignPanel;
