const DesignLibraryModal = ({
    isOpen,
    pagedSavedDesigns,
    selectedDesignIds,
    designLibraryPage,
    designLibraryPageNumbers,
    designLibraryTotalPages,
    onClose,
    onSelectDesign,
    onMovePage,
    onSetPage,
}) => {
    if (!isOpen) return null;

    return (
        <div className="design-library-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div className="design-library-modal" onClick={(event) => event.stopPropagation()}>
                <div className="design-library-modal-header">
                    <div>
                        <h2>디자인 전체 보기</h2>
                        <p>상품에 적용할 디자인을 선택해 주세요. 여러 개를 추가할 수 있습니다.</p>
                    </div>
                    <button type="button" className="design-library-close-button" onClick={onClose}>
                        닫기
                    </button>
                </div>
                <div className="design-library-grid">
                    {pagedSavedDesigns.map((design) => (
                        <button
                            key={design.aiDesignId}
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
                    ))}
                </div>

                <div className="design-library-pagination" aria-label="디자인 목록 페이지">
                    <button
                        type="button"
                        className="design-library-page-arrow"
                        onClick={() => onMovePage('prev')}
                        disabled={designLibraryPage <= 1}
                        aria-label="이전 페이지"
                    >
                        &lsaquo;
                    </button>
                    <div className="design-library-page-numbers">
                        {designLibraryPageNumbers.map((pageNumber) => (
                            <button
                                key={pageNumber}
                                type="button"
                                className={`design-library-page-number ${
                                    designLibraryPage === pageNumber ? 'active' : ''
                                }`}
                                onClick={() => onSetPage(pageNumber)}
                                aria-current={designLibraryPage === pageNumber ? 'page' : undefined}
                            >
                                {pageNumber}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="design-library-page-arrow"
                        onClick={() => onMovePage('next')}
                        disabled={designLibraryPage >= designLibraryTotalPages}
                        aria-label="다음 페이지"
                    >
                        &rsaquo;
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DesignLibraryModal;
