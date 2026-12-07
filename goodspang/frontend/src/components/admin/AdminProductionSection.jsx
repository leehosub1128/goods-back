import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    createInspection,
    createPricing,
    createProgress,
    getInspectionsByCustomProduct,
    getPricingsByCustomProduct,
    getProgressesByCustomProduct,
} from '../../api/adminApi';

const PRODUCTION_STATUSES = ['APPROVED', 'ORDERABLE'];
const money = (value) => `${Number(value || 0).toLocaleString()}원`;

function ProductionItem({ item }) {
    const queryClient = useQueryClient();
    const [inspection, setInspection] = useState({ inspectionStatus: 'IN_PROGRESS', comment: '' });
    const [pricing, setPricing] = useState({
        baseProductPrice: String(item.salePrice || item.basePrice || 0),
        designWorkPrice: '0',
        extraOptionPrice: '0',
        comment: '',
    });
    const [progress, setProgress] = useState({ stepName: '', stepStatus: '진행중', memo: '' });
    const [expanded, setExpanded] = useState(false);
    const historyKey = ['admin-production-records', item.customProductId];
    const inspectionsQuery = useQuery({ queryKey: [...historyKey, 'inspection'], queryFn: () => getInspectionsByCustomProduct(item.customProductId), enabled: expanded });
    const pricingQuery = useQuery({ queryKey: [...historyKey, 'pricing'], queryFn: () => getPricingsByCustomProduct(item.customProductId), enabled: expanded });
    const progressesQuery = useQuery({ queryKey: [...historyKey, 'progress'], queryFn: () => getProgressesByCustomProduct(item.customProductId), enabled: expanded });
    const saveRecord = useMutation({
        mutationFn: ({ kind, payload }) => ({
            inspection: createInspection,
            pricing: createPricing,
            progress: createProgress,
        }[kind](payload)),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: historyKey }),
    });
    const priceTotal = ['baseProductPrice', 'designWorkPrice', 'extraOptionPrice']
        .reduce((sum, key) => sum + Number(pricing[key] || 0), 0);
    const records = [inspectionsQuery, pricingQuery, progressesQuery];
    const recordError = records.find((query) => query.isError)?.error;

    return (
        <article className="admin-production-card">
            <header><strong>{item.productName || `커스텀 상품 #${item.customProductId}`}</strong><span>{item.status}</span></header>
            <p>신청 #{item.customProductId} · {item.memberNickname || `회원 #${item.memberId}`}</p>
            <details open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
                <summary>검수·가격·제작 기록</summary>
                {records.some((query) => query.isLoading) ? <p>기록을 불러오는 중입니다.</p> : null}
                {recordError && <p role="alert">{recordError?.customMessage || '기록을 불러오지 못했습니다.'}</p>}
                <div className="admin-production-history">
                    <section><h3>검수 이력</h3>{(inspectionsQuery.data?.data || []).map((record) => <p key={record.inspectionId}>{record.inspectionStatus} · {record.comment || ''}</p>)}</section>
                    <section><h3>가격 이력</h3>{(pricingQuery.data?.data || []).map((record) => <p key={record.pricingId}>{record.pricingStatus} · {money(record.finalPrice)} · {record.comment || ''}</p>)}</section>
                    <section><h3>제작 진행</h3>{(progressesQuery.data?.data || []).map((record) => <p key={record.customProgressId}>{record.stepName} · {record.stepStatus} {record.memo || ''}</p>)}</section>
                </div>
                <div className="admin-production-forms">
                    <form onSubmit={(event) => { event.preventDefault(); saveRecord.mutate({ kind: 'inspection', payload: { customProductId: item.customProductId, ...inspection } }); }}>
                        <h3>검수 기록</h3>
                        <select value={inspection.inspectionStatus} onChange={(event) => setInspection((current) => ({ ...current, inspectionStatus: event.target.value }))}>
                            {['PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED'].map((status) => <option key={status}>{status}</option>)}
                        </select>
                        <input value={inspection.comment} placeholder="검수 메모" onChange={(event) => setInspection((current) => ({ ...current, comment: event.target.value }))} />
                        <button disabled={saveRecord.isPending}>검수 기록 저장</button>
                    </form>
                    <form onSubmit={(event) => { event.preventDefault(); saveRecord.mutate({ kind: 'pricing', payload: { customProductId: item.customProductId, ...Object.fromEntries(Object.entries(pricing).filter(([key]) => key !== 'comment').map(([key, value]) => [key, Number(value || 0)])), finalPrice: priceTotal, pricingStatus: 'COMPLETED', comment: pricing.comment } }); }}>
                        <h3>제작 가격 산정 <small>합계 {money(priceTotal)}</small></h3>
                        {[
                            ['baseProductPrice', '기본 상품가'],
                            ['designWorkPrice', '디자인 작업비'],
                            ['extraOptionPrice', '추가 옵션비'],
                        ].map(([key, label]) => <label key={key}>{label}<input type="number" min="0" value={pricing[key]} onChange={(event) => setPricing((current) => ({ ...current, [key]: event.target.value }))} /></label>)}
                        <input value={pricing.comment} placeholder="가격 산정 메모" onChange={(event) => setPricing((current) => ({ ...current, comment: event.target.value }))} />
                        <button disabled={saveRecord.isPending}>가격 기록 저장</button>
                    </form>
                    <form onSubmit={(event) => { event.preventDefault(); saveRecord.mutate({ kind: 'progress', payload: { customProductId: item.customProductId, ...progress } }); }}>
                        <h3>제작 진행</h3>
                        <input required value={progress.stepName} placeholder="단계명" onChange={(event) => setProgress((current) => ({ ...current, stepName: event.target.value }))} />
                        <select value={progress.stepStatus} onChange={(event) => setProgress((current) => ({ ...current, stepStatus: event.target.value }))}><option>진행중</option><option>완료</option></select>
                        <input value={progress.memo} placeholder="메모" onChange={(event) => setProgress((current) => ({ ...current, memo: event.target.value }))} />
                        <button disabled={saveRecord.isPending}>진행 기록 저장</button>
                    </form>
                </div>
                {saveRecord.isError && <p role="alert">{saveRecord.error?.customMessage || '기록 저장에 실패했습니다.'}</p>}
            </details>
        </article>
    );
}

export default function AdminProductionSection({ isCustomProductsLoading, customProducts, onReloadCustomProducts }) {
    const items = customProducts.filter((item) => PRODUCTION_STATUSES.includes(item.status));
    return (
        <section className="admin-panel">
            <div className="admin-panel-head"><h1>제작 관리</h1><button type="button" onClick={onReloadCustomProducts} disabled={isCustomProductsLoading}>새로고침</button></div>
            {isCustomProductsLoading ? <p>제작 대상을 불러오는 중입니다.</p> : items.length === 0 ? (
                <div className="admin-empty-state">승인되어 제작 가능한 커스텀 상품이 없습니다.</div>
            ) : <div className="admin-production-list">{items.map((item) => <ProductionItem key={item.customProductId} item={item} />)}</div>}
        </section>
    );
}
