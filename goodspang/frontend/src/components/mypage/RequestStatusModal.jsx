import { useQuery } from '@tanstack/react-query';
import {
    getMyCustomProductInspections,
    getMyCustomProductPricings,
    getMyCustomProductProgresses,
} from '../../api/designApi';
import { readCustomization } from '../../utils/customization';
import { Link } from 'react-router-dom';
import DesignSnapshotSummary from '../DesignSnapshotSummary.jsx';

const dateLabel = (value) => value ? new Date(value).toLocaleString('ko-KR') : '';

export default function RequestStatusModal({ target, onClose, onResubmit, isResubmitting }) {
    const customProductId = target?.customProductId;
    const inspections = useQuery({
        queryKey: ['custom-product-inspections', customProductId],
        queryFn: () => getMyCustomProductInspections(customProductId),
        enabled: Boolean(customProductId),
    });
    const pricings = useQuery({
        queryKey: ['custom-product-pricings', customProductId],
        queryFn: () => getMyCustomProductPricings(customProductId),
        enabled: Boolean(customProductId),
    });
    const progresses = useQuery({
        queryKey: ['custom-product-progresses', customProductId],
        queryFn: () => getMyCustomProductProgresses(customProductId),
        enabled: Boolean(customProductId),
    });

    if (!target) return null;
    const rejected = String(target.status || '').toUpperCase() === 'REJECTED';
    const specification = readCustomization(target.customizationJson);
    const queries = [inspections, pricings, progresses];

    return (
        <div className="mypage-modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <section className="mypage-modal request-status-modal" role="dialog" aria-modal="true" aria-labelledby="request-status-title">
                <header className="mypage-modal-header">
                    <h2 id="request-status-title">{target.title} 현황</h2>
                    <button type="button" onClick={onClose} aria-label="닫기">×</button>
                </header>
                <div className="mypage-modal-body">
                    <p>현재 상태: {target.status || '확인 중'}</p>
                    {specification && <section aria-label="저장된 제작 설정"><h3>저장된 제작 설정</h3>
                        <p>{specification.catalogId} · {Object.values(specification.options).join(' · ')}</p>
                        <ol>{specification.layers.map((layer, index) => <li key={index}>{layer.aiDesignId} v{layer.versionNo} · 위치 {layer.transform.x}, {layer.transform.y} · 크기 {layer.transform.scale} · 회전 {layer.transform.rotation}°</li>)}</ol>
                        <Link to={`/custom/product?customProductId=${customProductId}`}>이 설정으로 새 상품 만들기</Link>
                    </section>}
                    <DesignSnapshotSummary designSnapshotJson={target.designSnapshotJson} designVersionNo={target.designVersionNo} />
                    {queries.some((query) => query.isLoading) ? <p>신청 기록을 불러오는 중입니다.</p> : null}
                    {queries.every((query) => query.isError) ? (
                        <p role="alert">{inspections.error?.customMessage || '신청 기록을 불러오지 못했습니다.'}</p>
                    ) : (
                        <>
                            <h3>검수 기록</h3>
                            {(inspections.data?.data || []).map((item) => <p key={item.inspectionId}>{item.inspectionStatus} · {item.comment || '-'} <small>{dateLabel(item.createdAt)}</small></p>)}
                            {!inspections.isLoading && !inspections.isError && !inspections.data?.data?.length && <p>검수 기록이 없습니다.</p>}
                            <h3>가격 산정</h3>
                            {(pricings.data?.data || []).map((item) => <p key={item.pricingId}>{Number(item.finalPrice || 0).toLocaleString()}원 · {item.comment || '-'} <small>{dateLabel(item.createdAt)}</small></p>)}
                            {!pricings.isLoading && !pricings.isError && !pricings.data?.data?.length && <p>가격 산정 기록이 없습니다.</p>}
                            <h3>제작 진행</h3>
                            {(progresses.data?.data || []).map((item) => <p key={item.customProgressId}>{item.stepName} · {item.stepStatus}{item.memo ? ` — ${item.memo}` : ''} <small>{dateLabel(item.changedAt)}</small></p>)}
                            {!progresses.isLoading && !progresses.isError && !progresses.data?.data?.length && <p>제작 진행 기록이 없습니다.</p>}
                        </>
                    )}
                </div>
                <footer className="mypage-modal-footer">
                    {rejected && <button type="button" className="modal-save-button" disabled={isResubmitting} onClick={() => onResubmit(customProductId)}>{isResubmitting ? '재신청 중…' : '수정 후 재신청'}</button>}
                    <button type="button" className="modal-cancel-button" onClick={onClose}>닫기</button>
                </footer>
            </section>
        </div>
    );
}
