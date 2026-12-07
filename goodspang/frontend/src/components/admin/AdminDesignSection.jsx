import { createElement, useMemo, useState } from 'react';
import { ImageIcon, Layers, RefreshCw, Type } from 'lucide-react';

const EMPTY_VALUE = '-';
const PAGE_SIZE = 10;

const getDisplayValue = (value) => {
    if (value === null || value === undefined || value === '') return EMPTY_VALUE;
    return value;
};

const getShortId = (value) => {
    if (!value) return EMPTY_VALUE;
    const [firstPart] = String(value).split('-');
    return firstPart || String(value).slice(0, 8);
};

const getDesignTypeLabel = (item) => item.designType || item.goodsType || '유형 미지정';

const getPreviewImage = (item) => item.thumbnailUrl || item.previewImageUrl || '';

const getObjectSummary = (item) => [
    { label: '텍스트', value: item.textObjectCount ?? 0, icon: Type },
    { label: '이미지', value: item.imageObjectCount ?? 0, icon: ImageIcon },
    { label: '도형', value: item.pathObjectCount ?? 0, icon: Layers },
];

const getTotalPages = (items) => Math.max(1, Math.ceil(items.length / PAGE_SIZE));

const getPageItems = (items, currentPage) => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return items.slice(startIndex, startIndex + PAGE_SIZE);
};

const AdminPagination = ({ currentPage, totalPages, totalCount, onPageChange }) => {
    if (totalCount <= PAGE_SIZE) return null;

    return (
        <div className="admin-pagination">
            <span>
                {currentPage} / {totalPages} 페이지 · 총 {totalCount.toLocaleString()}개
            </span>
            <div>
                <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>
                    이전
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                    <button
                        key={page}
                        type="button"
                        className={currentPage === page ? 'active' : ''}
                        onClick={() => onPageChange(page)}
                    >
                        {page}
                    </button>
                ))}
                <button
                    type="button"
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                >
                    다음
                </button>
            </div>
        </div>
    );
};

const AdminDesignSection = ({
    isDesignsLoading,
    isCustomProductsLoading,
    designs,
    customProducts,
    formatDate,
    onReloadDesigns,
    onReloadCustomProducts,
    onReviewDesign,
}) => {
    const [requestedPage, setCurrentPage] = useState(1);
    const [reviewingDesignIds, setReviewingDesignIds] = useState({});
    const [reviewFilter, setReviewFilter] = useState('PENDING');
    const filteredDesigns = useMemo(() => designs.filter((item) => {
        const status = item.reviewStatus || 'APPROVED';
        return reviewFilter === 'ALL' || status === reviewFilter;
    }), [designs, reviewFilter]);
    const totalPages = getTotalPages(filteredDesigns);
    const currentPage = Math.min(requestedPage, totalPages);
    const pagedDesigns = useMemo(() => getPageItems(filteredDesigns, currentPage), [filteredDesigns, currentPage]);

    const handlePageChange = (page) => {
        setCurrentPage(Math.min(Math.max(page, 1), totalPages));
    };

    const handleReview = async (aiDesignId, reviewStatus) => {
        setReviewingDesignIds((current) => ({ ...current, [aiDesignId]: true }));
        try {
            await onReviewDesign(aiDesignId, reviewStatus);
        } catch {
            // The page-level handler displays the request error.
        } finally {
            setReviewingDesignIds((current) => ({ ...current, [aiDesignId]: false }));
        }
    };

    return (
        <section className="admin-panel admin-design-panel">
            <div className="admin-panel-head admin-design-head">
                <div>
                    <p className="admin-section-kicker">Design Workspace</p>
                    <h1>디자인 관리</h1>
                    <span>저장된 디자인 {designs.length.toLocaleString()}건을 검토하고 커스텀 제작 이력을 관리합니다.</span>
                </div>
                <div className="admin-action-group">
                    <button type="button" onClick={onReloadDesigns} disabled={isDesignsLoading}>
                        <RefreshCw size={16} />
                        {isDesignsLoading ? '디자인 로딩 중' : '디자인 새로고침'}
                    </button>
                    <button type="button" onClick={onReloadCustomProducts} disabled={isCustomProductsLoading}>
                        <RefreshCw size={16} />
                        커스텀 새로고침
                    </button>
                </div>
            </div>

            <div className="admin-design-summary">
                <article>
                    <strong>{designs.length.toLocaleString()}</strong>
                    <span>전체 디자인</span>
                </article>
                <article>
                    <strong>{designs.filter((item) => item.thumbnailUrl || item.previewImageUrl).length.toLocaleString()}</strong>
                    <span>미리보기 포함</span>
                </article>
                <article>
                    <strong>{customProducts.length.toLocaleString()}</strong>
                    <span>커스텀 신청</span>
                </article>
            </div>

            <div className="admin-design-review-filters" role="group" aria-label="디자인 심사 상태 필터">
                {[
                    ['PENDING', '심사 대기'],
                    ['APPROVED', '승인됨'],
                    ['REJECTED', '반려됨'],
                    ['ALL', '전체'],
                ].map(([status, label]) => (
                    <button
                        key={status}
                        type="button"
                        className={reviewFilter === status ? 'active' : ''}
                        aria-pressed={reviewFilter === status}
                        onClick={() => { setReviewFilter(status); setCurrentPage(1); }}
                    >
                        {label} ({status === 'ALL' ? designs.length : designs.filter((item) => (item.reviewStatus || 'APPROVED') === status).length})
                    </button>
                ))}
            </div>

            <div className="admin-design-list">
                {filteredDesigns.length === 0 ? (
                    <div className="admin-empty-state">{reviewFilter === 'PENDING' ? '심사 대기 중인 디자인이 없습니다.' : '해당 상태의 디자인이 없습니다.'}</div>
                ) : (
                    pagedDesigns.map((item) => {
                        const previewImage = getPreviewImage(item);
                        const reviewStatus = item.reviewStatus || 'APPROVED';
                        const reviewLabel = { PENDING: '심사 대기', APPROVED: '승인됨', REJECTED: '반려됨' }[reviewStatus] || reviewStatus;
                        const isReviewing = Boolean(reviewingDesignIds[item.aiDesignId]);

                        return (
                            <article className="admin-design-card" key={item.aiDesignId}>
                                <div className="admin-design-preview">
                                    {previewImage ? (
                                        <img src={previewImage} alt={`${getDisplayValue(item.designName)} 미리보기`} />
                                    ) : (
                                        <ImageIcon size={28} />
                                    )}
                                </div>
                                <div className="admin-design-main">
                                    <div className="admin-design-title-row">
                                        <div>
                                            <strong>{getDisplayValue(item.designName)}</strong>
                                            <span>ID {getShortId(item.aiDesignId)} · v{item.latestVersionNo ?? 1}</span>
                                        </div>
                                        <span className="admin-pill">{getDesignTypeLabel(item)}</span>
                                    </div>
                                    <p>{item.requestMessage || item.toneAndMood || '요청 메모가 없습니다.'}</p>
                                    <div className="admin-design-meta">
                                        <span>회원 #{getDisplayValue(item.memberId)}</span>
                                        <span>상품 #{getDisplayValue(item.productId)}</span>
                                        <span>수정 {formatDate(item.updatedAt)}</span>
                                    </div>
                                </div>
                                <div className="admin-design-side">
                                    <span className={`admin-design-review-status is-${reviewStatus.toLowerCase()}`}>{reviewLabel}</span>
                                    <div className="admin-color-row">
                                        <span
                                            className="admin-color-chip"
                                            style={{ backgroundColor: item.primaryColor || '#e5e7eb' }}
                                        />
                                        <span>{item.primaryColor || '색상 없음'}</span>
                                    </div>
                                    <div className="admin-object-list">
                                        {getObjectSummary(item).map(({ label, value, icon }) => (
                                            <span key={label}>
                                                {createElement(icon, { size: 14 })}
                                                {label} {value}
                                            </span>
                                        ))}
                                    </div>
                                    {reviewStatus === 'PENDING' && <div className="admin-design-review-actions">
                                        <button type="button" className="admin-request-approve" disabled={isReviewing} onClick={() => void handleReview(item.aiDesignId, 'APPROVED')}>
                                            {isReviewing ? '처리 중…' : '승인'}
                                        </button>
                                        <button type="button" className="admin-request-reject" disabled={isReviewing} onClick={() => void handleReview(item.aiDesignId, 'REJECTED')}>
                                            반려
                                        </button>
                                    </div>}
                                </div>
                            </article>
                        );
                    })
                )}
            </div>

            <AdminPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={filteredDesigns.length}
                onPageChange={handlePageChange}
            />
        </section>
    );
};

export default AdminDesignSection;
