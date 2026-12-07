import VersionBrowser from '../design-custom/VersionBrowser';
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('ko-KR') : '-');

const DEFAULT_TEXT = {
    title: '커스텀 디자인 내역',
    actionLabel: '새 디자인 만들기',
    loadingTitle: '디자인 내역을 불러오는 중입니다',
    loadingDesc: '저장된 시안을 정리하고 있어요.',
    errorTitle: '디자인 내역을 불러오지 못했습니다',
    errorDesc: '잠시 후 다시 시도해주세요.',
    emptyIcon: '시안',
    emptyTitle: '저장된 디자인이 아직 없습니다',
    emptyDesc: '원하는 문구와 이미지를 조합해 나만의 굿즈 시안을 만들어보세요.',
    emptyButtonLabel: '디자인 만들기',
    versionLabel: '버전',
    moodLabel: '분위기',
    editLabel: '이어서 수정하기',
    deleteLabel: '삭제',
    deletingLabel: '삭제 중',
};

const DesignHistorySection = ({
    title = DEFAULT_TEXT.title,
    actionLabel = DEFAULT_TEXT.actionLabel,
    loadingTitle = DEFAULT_TEXT.loadingTitle,
    loadingDesc = DEFAULT_TEXT.loadingDesc,
    errorTitle = DEFAULT_TEXT.errorTitle,
    emptyIcon = DEFAULT_TEXT.emptyIcon,
    emptyTitle = DEFAULT_TEXT.emptyTitle,
    emptyDesc = DEFAULT_TEXT.emptyDesc,
    emptyButtonLabel = DEFAULT_TEXT.emptyButtonLabel,
    isLoading,
    isError,
    errorMessage,
    isEmpty,
    designItems,
    onGoCustom,
    onOpenDesign,
    onDeleteDesign,
    itemActionLabel,
    onItemAction,
    onSubmittedAction,
    deletingDesignId,
}) => {
    return (
        <section className="mypage-section">
            <div className="section-head">
                <h2>{title}</h2>
                <button type="button" onClick={onGoCustom}>
                    {actionLabel}
                </button>
            </div>

            {isLoading ? (
                <div className="mypage-empty-card">
                    <h3>{loadingTitle}</h3>
                    <p>{loadingDesc}</p>
                </div>
            ) : isError ? (
                <div className="mypage-empty-card">
                    <h3>{errorTitle}</h3>
                    <p>{errorMessage || DEFAULT_TEXT.errorDesc}</p>
                </div>
            ) : isEmpty ? (
                <div className="mypage-empty-card">
                    <div className="mypage-empty-icon">{emptyIcon}</div>
                    <h3>{emptyTitle}</h3>
                    <p>{emptyDesc}</p>
                    <button type="button" className="mypage-empty-button" onClick={onGoCustom}>
                        {emptyButtonLabel}
                    </button>
                </div>
            ) : (
                <div className="design-history-grid">
                    {(designItems || []).map((item) => (
                        <article key={item.aiDesignId} className="design-history-card">
                            <button
                                type="button"
                                className="design-history-button"
                                onClick={() => item.editPath ? onOpenDesign(item.editPath) : onSubmittedAction(item)}
                            >
                                {onDeleteDesign && item.deletable !== false && (
                                    <span
                                        role="button"
                                        tabIndex={0}
                                        className="design-history-delete-button"
                                        onClick={(event) => {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            onDeleteDesign(item);
                                        }}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter' || event.key === ' ') {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                onDeleteDesign(item);
                                            }
                                        }}
                                        aria-label={`${item.title} ${DEFAULT_TEXT.deleteLabel}`}
                                    >
                                        {deletingDesignId === item.aiDesignId
                                            ? DEFAULT_TEXT.deletingLabel
                                            : DEFAULT_TEXT.deleteLabel}
                                    </span>
                                )}
                                <div className="design-history-thumb">
                                    {item.thumbnailUrl ? (
                                        <img src={item.thumbnailUrl} alt={item.title} className="mypage-design-image" />
                                    ) : (
                                        <span>{item.modeLabel}</span>
                                    )}
                                </div>

                                <div className="design-history-body">
                                    <span className="design-type">{item.modeLabel}</span>
                                    <h3>{item.title}</h3>
                                    <p className="design-status">{item.productName}</p>
                                    <p className="design-status">
                                        {DEFAULT_TEXT.versionLabel}{' '}
                                        {item.latestVersionNo || item.latestVersion?.versionNo || 1}
                                        {' · '}
                                        {formatDate(item.updatedAt)}
                                    </p>
                                    {item.toneAndMood && (
                                        <p className="design-status">
                                            {DEFAULT_TEXT.moodLabel} {item.toneAndMood}
                                        </p>
                                    )}
                                    {item.requestMessage && <p className="design-status">{item.requestMessage}</p>}
                                    <p className="design-link-text">{item.editPath ? DEFAULT_TEXT.editLabel : '심사·제작 현황 보기'}</p>
                                </div>
                            </button>

                            <VersionBrowser versions={item.versions}
                                onSelect={(version) => onOpenDesign(`/mypage/designs/${encodeURIComponent(item.aiDesignId)}?version=${version}`)} />
                            {onItemAction &&
                                (item.submitted ? (
                                    item.customProductId && onSubmittedAction ? (
                                        <button type="button" className="design-history-register-button" onClick={() => onSubmittedAction(item)}>
                                            심사·제작 현황
                                        </button>
                                    ) : (
                                        <span className="design-history-submitted-label">{item.submittedLabel || '신청중'}</span>
                                    )
                                ) : (
                                    <button
                                        type="button"
                                        className="design-history-register-button"
                                        onClick={() => onItemAction(item)}
                                    >
                                        {itemActionLabel || '등록 신청하기'}
                                    </button>
                                ))}
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
};

export default DesignHistorySection;
